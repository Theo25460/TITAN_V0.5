// Mission F21 : la copie autonome de la page qui lit un carnet. Un seul fichier, qui s'ouvre d'un double appui, sans site et sans réseau.
//   node tools/build-carnet.mjs   → assets/carnet/lire-mon-carnet-titan.html
// Elle sort de lire-mon-carnet.html : les mêmes styles et les mêmes scripts, écrits dedans. Ses règles de sécurité nomment l'empreinte de chacun : rien
// d'autre ne s'exécute, et aucune adresse ne se joint. tests/carnet-lecture.test.mjs refuse une copie en retard.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const RACINE = fileURLToPath(new URL('..', import.meta.url));
export const COPIE = 'assets/carnet/lire-mon-carnet-titan.html';
const lire = adresse => readFileSync(RACINE + adresse.split('?')[0].replace(/^\//, ''), 'utf8').replace(/\r\n/g, '\n');
const empreinte = texte => `'sha256-${createHash('sha256').update(texte).digest('base64')}'`;

export function copie() {
    const page = lire('lire-mon-carnet.html');
    const styles = [...page.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(m => lire(m[1])).join('\n').replace(/@font-face \{[^}]*\}\n/g, '');
    const scripts = [...page.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => lire(m[1]).replace(/<\/script/gi, '<\\/script'));
    const regles = `default-src 'none'; script-src ${scripts.map(empreinte).join(' ')}; style-src ${empreinte(styles)}; connect-src 'none'; form-action 'none'; base-uri 'none'`;
    return page
        .replace('<html lang="fr">', '<html lang="fr" data-seule>')
        .replace(/<!--[\s\S]*?-->\s*/g, '')
        .replace(/(http-equiv="Content-Security-Policy" content=")[^"]*/, (_, debut) => debut + regles)
        .replace(/\s*<link rel="icon"[^>]*>/, '')
        .replace(/\s*<a class="maison"[^>]*>[^<]*<\/a>/, '')
        .replace(/(\s*<link rel="stylesheet"[^>]*>)+/, () => `\n    <style>${styles}</style>`)
        .replace(/(\s*<script src="[^"]+"><\/script>)+/, () => `\n    ${scripts.map(s => `<script>${s}</script>`).join('\n    ')}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
    mkdirSync(`${RACINE}assets/carnet`, { recursive: true });
    writeFileSync(RACINE + COPIE, copie());
    console.log(`${COPIE} : ${(Buffer.byteLength(copie()) / 1024).toFixed(0)} Ko`);
}
