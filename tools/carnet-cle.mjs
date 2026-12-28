#!/usr/bin/env node
// Mission F21 : fabrique la paire de clés du Carnet scellé. À lancer une fois, par Théo, sur son ordinateur : docs/human-design-iii/PUBLICATION.md.
//   node tools/carnet-cle.mjs
// La clé secrète s'affiche une seule fois, à l'écran, et ne s'écrit dans aucun fichier. Une session d'agent ne lance pas cet outil : ce qu'elle
// affiche est gardé dans ses échanges. C'est pourquoi il ne parle qu'à un vrai terminal.
import { createHash, generateKeyPairSync } from 'node:crypto';
import { pathToFileURL } from 'node:url';

/** Une paire neuve : la clé secrète (32 octets, base64url) et la ligne à mettre dans js/core/carnet-cles.js. */
export function fabriquer() {
    const { publicKey, privateKey } = generateKeyPairSync('ed25519');
    const publique = publicKey.export({ format: 'der', type: 'spki' }).subarray(-32);
    return {
        secrete: privateKey.export({ format: 'der', type: 'pkcs8' }).subarray(-32).toString('base64url'),
        ligne: { id: createHash('sha256').update(publique).digest('hex').slice(0, 16), publique: publique.toString('base64url') }
    };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    if (!process.stdout.isTTY || !process.stdin.isTTY || process.env.CI || process.env.CLAUDECODE) {
        process.stderr.write('Cet outil affiche une clé secrète : lance-le toi-même, dans un terminal, sur ton ordinateur.\n');
        process.exit(1);
    }
    const { secrete, ligne } = fabriquer();
    process.stdout.write(`
1. LA CLÉ SECRÈTE. Copie-la chez Netlify, dans la variable TITAN_CARNET_KEY, puis dans ton coffre de mots de passe.
   Ne l'envoie à personne, ne la colle dans aucune conversation, ne la mets pas dans le dépôt.

${secrete}

2. LA LIGNE PUBLIQUE. Elle n'est pas secrète. Donne-la à la session qui ouvrira le carnet : elle va dans js/core/carnet-cles.js.

{ id: "${ligne.id}", publique: "${ligne.publique}" },

Quand les deux sont rangées, ferme cette fenêtre.
`);
}
