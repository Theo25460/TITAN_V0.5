// E3: verification of data signed by the App Store (StoreKit 2 transactions sent by the app, App Store Server API answers,
// App Store Server Notifications V2). Apple signs a compact JWS with ES256 and ships the certificate chain in the `x5c` header:
// leaf, Apple's intermediate, Apple Root CA - G3. Nothing in the JWS is trusted before this file has checked, in this order:
//   1. the root is the pinned Apple Root CA - G3 (SHA-256 fingerprint published by Apple; never taken from the request);
//   2. root → intermediate → leaf signatures, issuer/subject links, CA flag, validity dates at the signing time;
//   3. Apple's marker extensions (1.2.840.113635.100.6.2.1 on the intermediate, 1.2.840.113635.100.6.11.1 on the leaf), so another
//      certificate issued under the same root for another purpose cannot sign a purchase;
//   4. the ES256 signature of `header.payload` with the leaf key.
// No online revocation check (OCSP) is made: the access itself never rests on a client-provided JWS alone, the subscription is
// always re-read from the App Store Server API (functions/apple-api.mjs). A transaction made in Xcode's local StoreKit test
// environment is signed by a local certificate and is refused here by design.
import crypto from 'node:crypto';

/** SHA-256 fingerprint of "Apple Root CA - G3" (https://www.apple.com/certificateauthority/, Apple's trust-store lists; expires 30 April 2039). */
export const APPLE_ROOT_CA_G3_SHA256 = '63343ABFB89A6A03EBB57E9B3F5FA7BE7C4F5C756F3017B3A8C488C3653E9179';
const OID_APPLE_INTERMEDIATE = Buffer.from('060a2a864886f76364060201', 'hex'); // 1.2.840.113635.100.6.2.1
const OID_APPLE_RECEIPT_SIGNING = Buffer.from('060a2a864886f76364060b01', 'hex'); // 1.2.840.113635.100.6.11.1
const JWS = /^([A-Za-z0-9_-]{16,8192})\.([A-Za-z0-9_-]{2,131072})\.([A-Za-z0-9_-]{86})$/;
const CLOCK_SKEW_MS = 5 * 60_000;

let trustedRoots = new Set([APPLE_ROOT_CA_G3_SHA256]);
/** Tests only: a throwaway chain replaces Apple's root. No request can reach this. */
export const _setAppleRootsForTests = fingerprints => { trustedRoots = new Set(fingerprints ?? [APPLE_ROOT_CA_G3_SHA256]); };

export class AppleJwsError extends Error {
    constructor(code) { super(code); this.code = code; }
}
const fail = code => { throw new AppleJwsError(code); };
const fingerprint = certificate => certificate.fingerprint256.replace(/:/g, '').toUpperCase();
const validAt = (certificate, at) => Date.parse(certificate.validFrom) <= at && at <= Date.parse(certificate.validTo);

/** Returns the decoded payload of a JWS signed by the App Store, or throws AppleJwsError. `now` only bounds a signing date in the future. */
export function verifyAppleJws(jws, { now = Date.now() } = {}) {
    const match = typeof jws === 'string' ? JWS.exec(jws) : null;
    if (!match) fail('JWS_MALFORMED');
    const [, headerPart, payloadPart, signaturePart] = match;
    let header, payload;
    try {
        header = JSON.parse(Buffer.from(headerPart, 'base64url').toString('utf8'));
        payload = JSON.parse(Buffer.from(payloadPart, 'base64url').toString('utf8'));
    } catch (_) { fail('JWS_MALFORMED'); }
    if (!header || typeof header !== 'object' || header.alg !== 'ES256') fail('JWS_ALGORITHM');
    if (!Array.isArray(header.x5c) || header.x5c.length !== 3 || header.x5c.some(c => typeof c !== 'string' || c.length > 8192)) fail('JWS_CHAIN');
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) fail('JWS_MALFORMED');

    let leaf, intermediate, root;
    try { [leaf, intermediate, root] = header.x5c.map(c => new crypto.X509Certificate(Buffer.from(c, 'base64'))); } catch (_) { fail('JWS_CHAIN'); }
    if (!trustedRoots.has(fingerprint(root))) fail('JWS_ROOT_UNTRUSTED');
    let chained = false;
    try {
        chained = root.verify(root.publicKey) && intermediate.verify(root.publicKey) && leaf.verify(intermediate.publicKey)
            && intermediate.checkIssued(root) && leaf.checkIssued(intermediate) && intermediate.ca === true && leaf.ca !== true;
    } catch (_) { chained = false; }
    if (!chained) fail('JWS_CHAIN');
    if (!intermediate.raw.includes(OID_APPLE_INTERMEDIATE) || !leaf.raw.includes(OID_APPLE_RECEIPT_SIGNING)) fail('JWS_CHAIN_PURPOSE');

    // Every App Store payload carries its signing time (milliseconds). The certificates must have been valid then; the root must be valid now.
    const signedAt = Number(payload.signedDate);
    if (!Number.isFinite(signedAt) || signedAt <= 0 || signedAt > now + CLOCK_SKEW_MS) fail('JWS_SIGNED_DATE');
    if (!validAt(leaf, signedAt) || !validAt(intermediate, signedAt) || !validAt(root, now)) fail('JWS_CHAIN_EXPIRED');

    let signed = false;
    try {
        signed = leaf.publicKey.asymmetricKeyType === 'ec' && crypto.verify('sha256', Buffer.from(`${headerPart}.${payloadPart}`),
            { key: leaf.publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(signaturePart, 'base64url'));
    } catch (_) { signed = false; }
    if (!signed) fail('JWS_SIGNATURE');
    return payload;
}
