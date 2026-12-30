// Mission F21 — le Carnet scellé : cette fonction écrit le carnet d'une personne et le signe. FERMÉE tant que TITAN_CARNET_KEY n'existe pas chez
// Netlify et que sa clé publique n'est pas dans js/core/carnet-cles.js : elle répond alors CLE_ABSENTE sans rien lire, et l'écran enregistre un
// carnet non scellé en le disant.
//   POST { sante: true | false }, Authorization: Bearer <jeton de la personne>  →  le fichier, prêt à enregistrer.
// Elle lit elle-même le compte (public.export_own_data) avec le jeton de la personne : aucune clé de service, et rien de ce que le navigateur
// envoie n'est signé. Ce que le sceau prouve : ce fichier vient de TITAN et n'a pas changé depuis. Il ne prouve pas que la séance a eu lieu.
// La clé secrète ne sort jamais d'ici : ni dans une réponse, ni dans une erreur, ni dans un journal. Le contenu du carnet non plus.
import { createHash, createPrivateKey, createPublicKey, sign } from 'node:crypto';
import { readBoundedBytes } from './request-body.mjs';
import '../js/core/format.js';
import '../js/core/sports-catalog.js';
import '../js/core/sports.js';
import '../js/core/sport-contracts.js';
import '../js/renaissance-catalog.js';
import '../js/core/atlas-moteur.js';
import '../js/core/atlas-aube.js';
import '../js/core/atlas-partie.js';
import ATLAS from '../js/textes/atlas.js';
import CLES from '../js/core/carnet-cles.js';
import C from '../js/core/carnet-scelle.js';

const MAX_CORPS = 256;
// Netlify laisse sortir 6 Mo d'une réponse simple et 20 Mo d'une réponse en flux.
const MAX_CARNET = 19 * 1024 * 1024, MORCEAU = 64 * 1024;
const DELAI = 40_000;
const JETON = /^Bearer [A-Za-z0-9._~+/=-]{8,8192}$/;
// L'en-tête d'une clé Ed25519 (PKCS#8, RFC 8410) : les 32 octets de la clé suivent.
const PKCS8 = Buffer.from('302e020100300506032b657004220420', 'hex');

const env = nom => String(globalThis.Netlify?.env?.get(nom) || '').trim();
const TETES = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
const refuse = (status, code) => Response.json({ ok: false, code }, { status, headers: TETES });
const phrase = (cle, v = {}) => { let o = ATLAS; for (const k of cle.split('.')) o = o?.[k]; return String(o ?? cle).replace(/\{(\w+)\}/g, (_, k) => v[k] ?? ''); };

/** La clé du serveur, seulement si elle est bien formée et si TITAN publie la clé publique qui va avec. */
function cleDuServeur(cles) {
    const secrete = env('TITAN_CARNET_KEY');
    if (!/^[A-Za-z0-9_-]{43}$/.test(secrete)) return null;
    const cle = createPrivateKey({ key: Buffer.concat([PKCS8, Buffer.from(secrete, 'base64url')]), format: 'der', type: 'pkcs8' });
    const publique = createPublicKey(cle).export({ format: 'der', type: 'spki' }).subarray(-32).toString('base64url');
    const ligne = cles.find(k => k.publique === publique);
    return ligne && !ligne.jusque && !ligne.perdue ? { id: ligne.id, signer: octets => sign(null, octets, cle).toString('base64url') } : null;
}

async function lire(url, publishable, jeton, nom) {
    const r = await fetch(`${url}/rest/v1/rpc/${nom}`, {
        method: 'POST', headers: { apikey: publishable, Authorization: jeton, 'Content-Type': 'application/json', Accept: 'application/json' },
        body: '{}', redirect: 'error', signal: AbortSignal.timeout(DELAI)
    });
    let data = null;
    try { data = await r.json(); } catch (_) { /* Ce que la base répond d'illisible ne sort jamais d'ici. */ }
    return { ok: r.ok, status: r.status, data };
}

function enFlux(octets) {
    let i = 0;
    return new ReadableStream({
        pull(sortie) {
            if (i >= octets.length) return sortie.close();
            sortie.enqueue(octets.subarray(i, i += MORCEAU));
        }
    });
}

export async function traiter(request, { cles = CLES } = {}) {
    if (request.method !== 'POST') return refuse(405, 'METHODE');
    const url = env('SUPABASE_URL').replace(/\/+$/, ''), publishable = env('SUPABASE_PUBLISHABLE_KEY');
    const cle = /^https:\/\/[^/?#@]+$/.test(url) && publishable ? cleDuServeur(cles) : null;
    if (!cle) return refuse(503, 'CLE_ABSENTE');
    if (!/^application\/json\b/i.test(request.headers.get('content-type') || '')) return refuse(415, 'DEMANDE_INVALIDE');
    const jeton = request.headers.get('authorization') || '';
    if (!JETON.test(jeton)) return refuse(401, 'COMPTE');
    let sante;
    try {
        const octets = await readBoundedBytes(request, MAX_CORPS), corps = octets && JSON.parse(octets.toString('utf8'));
        if (!corps || Array.isArray(corps) || Object.keys(corps).join() !== 'sante' || typeof corps.sante !== 'boolean') return refuse(400, 'DEMANDE_INVALIDE');
        sante = corps.sante;
    } catch (_) { return refuse(400, 'DEMANDE_INVALIDE'); }

    try {
        // La marque d'abord : un drapeau fermé répond avant toute lecture du compte.
        const m = await lire(url, publishable, jeton, 'titan_carnet_mark_v1');
        if (m.data?.message === 'FEATURE_DISABLED') return refuse(403, 'FERME');
        if (m.status === 401 || m.data?.message === 'AUTH_REQUIRED') return refuse(401, 'COMPTE');
        // 404 : la base n'a pas encore la migration v2-39. Le sceau est vrai, il ne dit pas de quel compte.
        const compte = m.ok ? C.marque(m.data) : null;
        if (!compte && m.status !== 404) return refuse(502, 'INDISPONIBLE');
        const e = await lire(url, publishable, jeton, 'export_own_data');
        if (e.status === 401 || e.data?.message === 'AUTH_REQUIRED') return refuse(401, 'COMPTE');
        if (!e.ok || typeof e.data?.userId !== 'string' || !Array.isArray(e.data.trainingLogs)) return refuse(502, 'INDISPONIBLE');
        if (e.data.trainingLogs.length > C.LIMITES.seances) return refuse(413, 'TROP_GROS');
        const contenu = C.composer(e.data, { noms: C.nomsDe({ t: phrase }), sante });
        const fichier = await C.sceller(contenu, { cle: cle.id, compte, signer: cle.signer, hacher: async texte => createHash('sha512').update(texte, 'utf8').digest('hex') });
        const octets = Buffer.from(C.ecrire(fichier), 'utf8');
        if (octets.length > MAX_CARNET) return refuse(413, 'TROP_GROS');
        return new Response(enFlux(octets), { status: 200, headers: { ...TETES, 'Content-Type': 'application/json; charset=utf-8' } });
    } catch (_) { return refuse(502, 'INDISPONIBLE'); }
}
// Netlify donne un second argument à sa fonction : il n'entre pas dans traiter.
export default request => traiter(request);
