// A throwaway "App Store" for the tests: a three-certificate ECDSA chain built in memory (root → intermediate → leaf, with Apple's
// marker extensions) and JWS signing with the leaf. No key or certificate is stored in the repository, nothing here is Apple's.
import crypto from 'node:crypto';

const len = n => (n < 0x80 ? Buffer.from([n]) : n < 0x100 ? Buffer.from([0x81, n]) : Buffer.from([0x82, n >> 8, n & 0xff]));
const tlv = (tag, ...parts) => { const body = Buffer.concat(parts); return Buffer.concat([Buffer.from([tag]), len(body.length), body]); };
const seq = (...parts) => tlv(0x30, ...parts);
const oid = dotted => {
    const [a, b, ...rest] = dotted.split('.').map(Number);
    const bytes = [40 * a + b];
    for (let v of rest) { const chunk = [v & 0x7f]; while ((v >>= 7) > 0) chunk.unshift((v & 0x7f) | 0x80); bytes.push(...chunk); }
    return tlv(0x06, Buffer.from(bytes));
};
const utcTime = ms => tlv(0x17, Buffer.from(new Date(ms).toISOString().replace(/[-:T]/g, '').slice(2, 14) + 'Z'));
const name = cn => seq(tlv(0x31, seq(oid('2.5.4.3'), tlv(0x0c, Buffer.from(cn)))));
const extension = (id, value, critical = false) => seq(oid(id), ...(critical ? [tlv(0x01, Buffer.from([0xff]))] : []), tlv(0x04, value));
const ECDSA_SHA256 = seq(oid('1.2.840.10045.4.3.2'));

function certificate({ subject, issuer, subjectKey, issuerKey, ca, markers = [], notBefore, notAfter }) {
    const extensions = [extension('2.5.29.19', ca ? seq(tlv(0x01, Buffer.from([0xff]))) : seq(), true), ...markers.map(m => extension(m, Buffer.from([0x05, 0x00])))];
    const tbs = seq(
        tlv(0xa0, tlv(0x02, Buffer.from([2]))),
        tlv(0x02, Buffer.concat([Buffer.from([0x01]), crypto.randomBytes(8)])),
        ECDSA_SHA256, name(issuer), seq(utcTime(notBefore), utcTime(notAfter)), name(subject),
        subjectKey.export({ type: 'spki', format: 'der' }),
        tlv(0xa3, seq(...extensions))
    );
    const signature = crypto.sign('sha256', tbs, issuerKey);
    return seq(tbs, ECDSA_SHA256, tlv(0x03, Buffer.from([0]), signature));
}

export const APPLE_LEAF_MARKER = '1.2.840.113635.100.6.11.1';
export const APPLE_INTERMEDIATE_MARKER = '1.2.840.113635.100.6.2.1';

/** Builds a chain. Options let a test break exactly one property. */
export function fakeAppleChain({ leafMarker = true, intermediateMarker = true, leafSignedBy = 'intermediate', now = Date.now(), leafNotBefore = now - 86_400_000, leafNotAfter = now + 365 * 86_400_000 } = {}) {
    const pair = () => crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const root = pair(), intermediate = pair(), leaf = pair(), stranger = pair();
    const window = { notBefore: now - 10 * 86_400_000, notAfter: now + 3650 * 86_400_000 };
    const rootDer = certificate({ subject: 'Fake Root CA - G3', issuer: 'Fake Root CA - G3', subjectKey: root.publicKey, issuerKey: root.privateKey, ca: true, ...window });
    const intermediateDer = certificate({ subject: 'Fake Worldwide Developer Relations', issuer: 'Fake Root CA - G3', subjectKey: intermediate.publicKey, issuerKey: root.privateKey, ca: true, markers: intermediateMarker ? [APPLE_INTERMEDIATE_MARKER] : [], ...window });
    const leafDer = certificate({
        subject: 'Fake Prod ECC Mac App Store and iTunes Store Receipt Signing', issuer: 'Fake Worldwide Developer Relations', subjectKey: leaf.publicKey,
        issuerKey: leafSignedBy === 'intermediate' ? intermediate.privateKey : stranger.privateKey, ca: false, markers: leafMarker ? [APPLE_LEAF_MARKER] : [], notBefore: leafNotBefore, notAfter: leafNotAfter
    });
    const x5c = [leafDer, intermediateDer, rootDer].map(d => d.toString('base64'));
    const fingerprint = new crypto.X509Certificate(rootDer).fingerprint256.replace(/:/g, '').toUpperCase();
    const b64 = value => Buffer.from(JSON.stringify(value)).toString('base64url');
    return {
        fingerprint,
        /** Signs a payload the way the App Store does. `header` overrides let a test forge the algorithm or the chain. */
        sign(payload, header = {}) {
            const unsigned = `${b64({ alg: 'ES256', x5c, ...header })}.${b64({ signedDate: Date.now(), ...payload })}`;
            const signature = crypto.sign('sha256', Buffer.from(unsigned), { key: leaf.privateKey, dsaEncoding: 'ieee-p1363' }).toString('base64url');
            return `${unsigned}.${signature}`;
        }
    };
}
