// Les avis de la Cordée et des relations sur téléphone (N8). La base décide de tout : cinq motifs, un par jour au plus sauf réglage contraire,
// rien entre 21 h et 8 h à l'heure de la personne, rien après un refus ou un blocage (titan_notices_due_v1). Ici, on écrit la phrase et on la confie
// au service d'Expo, qui la passe à Google ou à Apple.
// La phrase ne porte aucun nom, aucun lieu, aucun message : elle se lit sur un écran verrouillé et par ceux qui la transportent.
// Éteint tant que PUSH_ENABLED ne vaut pas « true ». Un avis qui n'est pas parti attend le passage suivant ; la cloche, elle, dit déjà tout.
import { network } from './play-billing.mjs';

const EXPO = 'https://exp.host/--/api/v2/push/send';
const env = name => String(globalThis.Netlify?.env?.get(name) || '');
/** Le service accepte cent messages à la fois. */
const LOT = 100;
/** Une heure : un téléphone éteint ne sonne pas au milieu de la nuit. */
const DUREE_S = 3600;

export const PHRASES = {
    fr: { reponse: 'Quelqu’un t’a répondu.', invitation: 'Quelqu’un t’invite.', sortie: 'Une de tes sorties a changé.', coach: 'Tu as un message de coaching.', ouvrage: 'L’ouvrage de ta Cordée est fini.' },
    en: { reponse: 'Someone replied to you.', invitation: 'Someone invited you.', sortie: 'One of your outings has changed.', coach: 'You have a coaching message.', ouvrage: 'Your Crew has finished its work.' },
    de: { reponse: 'Jemand hat dir geantwortet.', invitation: 'Jemand hat dich eingeladen.', sortie: 'Eine deiner Touren hat sich geändert.', coach: 'Du hast eine Coaching-Nachricht.', ouvrage: 'Deine Seilschaft hat ihr Bauwerk fertiggestellt.' }
};
/** Où l'avis mène dans l'application (mobile/src/navigation/linking.ts). */
export const OU = { reponse: 'titan://communaute?vue=fil', invitation: 'titan://notifications', sortie: 'titan://communaute?vue=clubs', coach: 'titan://notifications', ouvrage: 'titan://communaute?vue=equipe' };

const messagesDe = avis => (Array.isArray(avis?.to) ? avis.to : []).filter(x => typeof x?.token === 'string' && PHRASES.fr[avis.kind]).map(x => ({
    avis: avis.id,
    corps: { to: x.token, title: 'TITAN', body: (PHRASES[x.lang] || PHRASES.fr)[avis.kind], data: { url: OU[avis.kind] }, channelId: 'avis', ttl: DUREE_S, priority: 'default' }
}));

export default async function handler(_request, { budgetMs = 20_000, now = () => Date.now() } = {}) {
    const reponse = (status, extra = {}) => new Response(JSON.stringify({ sent: 0, gone: 0, failed: 0, ...extra }), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
    // Éteint exprès : 200, pour ne pas remplir le journal d'erreurs. Allumé mais mal réglé : 503, c'est une vraie alerte.
    if (env('PUSH_ENABLED') !== 'true') return reponse(200, { disabled: true });
    const url = env('SUPABASE_URL').replace(/\/+$/, ''), key = env('SUPABASE_SECRET_KEY'), jeton = env('EXPO_ACCESS_TOKEN');
    let bonne = false;
    try { const u = new URL(url); bonne = u.protocol === 'https:' && !u.username && !u.password && u.pathname === '/' && !u.search && !u.hash; } catch (_) { /* Refusé plus bas. */ }
    if (!bonne || !key) return reponse(503);
    const tetes = { apikey: key, 'Content-Type': 'application/json', Accept: 'application/json', ...(key.startsWith('sb_secret_') ? {} : { Authorization: `Bearer ${key}` }) };
    const rpc = (nom, corps) => network(`${url}/rest/v1/rpc/${nom}`, { method: 'POST', headers: tetes, body: JSON.stringify(corps) });
    const debut = now(), compte = { sent: 0, gone: 0, failed: 0 };
    /** La fin d'un passage : un succès seulement si rien n'est resté derrière. Ni jeton ni compte dans le journal. */
    const fin = () => {
        if (!compte.failed) return reponse(200, compte);
        console.error(JSON.stringify({ fn: 'avis-envoi', ...compte }));
        return reponse(503, compte);
    };
    try {
        for (let tour = 0; tour < 10 && now() - debut <= budgetMs; tour++) {
            const lus = await rpc('titan_notices_due_v1', { p_limit: LOT });
            // La base ne connaît pas encore les avis (paquet v2-27 non appliqué) : il n'y a rien à envoyer, et rien d'anormal.
            if (lus.status === 404) return reponse(200, { absent: true });
            if (!lus.ok || !Array.isArray(lus.data)) { compte.failed++; break; }
            if (!lus.data.length) break;
            const messages = lus.data.flatMap(messagesDe), partis = new Set(), perdus = new Set(), rates = new Set();
            const envois = [];
            for (let i = 0; i < messages.length; i += LOT) envois.push(messages.slice(i, i + LOT));
            while (envois.length) {
                const lot = envois.pop();
                let recu = null;
                try { recu = await network(EXPO, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(jeton ? { Authorization: `Bearer ${jeton}` } : {}) }, body: JSON.stringify(lot.map(m => m.corps)) }); } catch (_) { /* Compté juste en dessous. */ }
                // 400 : un seul message illisible fait refuser tout l'envoi, et rien n'est parti. Chaque moitié repart, jusqu'au message en cause.
                if (recu?.status === 400 && lot.length > 1 && now() - debut <= budgetMs) {
                    const milieu = Math.ceil(lot.length / 2);
                    envois.push(lot.slice(milieu), lot.slice(0, milieu));
                    continue;
                }
                const billets = recu?.ok && Array.isArray(recu.data?.data) ? recu.data.data : [];
                lot.forEach((m, k) => {
                    if (billets[k]?.status === 'ok') partis.add(m.avis);
                    // L'application a été retirée de ce téléphone : son adresse s'efface.
                    else if (billets[k]?.details?.error === 'DeviceNotRegistered') perdus.add(m.corps.to);
                    else rates.add(m.avis);
                });
            }
            for (const id of rates) if (!partis.has(id)) compte.failed++;
            if (partis.size || perdus.size) {
                // Sans cette marque, le même avis repartirait : elle s'essaie deux fois.
                const marquer = () => rpc('titan_notices_sent_v1', { p_sent: [...partis], p_gone: [...perdus] }).then(r => r.ok, () => false);
                if (!(await marquer()) && !(await marquer())) { compte.failed += partis.size || 1; break; }
                compte.sent += partis.size; compte.gone += perdus.size;
            }
            if (lus.data.length < LOT || rates.size) break;
        }
        return fin();
    } catch (_) { compte.failed++; return fin(); }
}
