import { appendFileSync, createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';

const root = resolve('dist');
const port = Number(process.argv[2] || 4173);
const logFile = resolve('server-preview.log');

function log(message) {
  appendFileSync(logFile, `${new Date().toISOString()} ${message}\n`);
}

process.on('uncaughtException', (error) => {
  log(`uncaught ${error.stack || error.message}`);
  process.exit(1);
});

process.on('unhandledRejection', (error) => {
  log(`unhandled ${error?.stack || error}`);
  process.exit(1);
});

const types = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml', // sans ce type, le navigateur refuse de la dessiner
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.xml': 'application/xml; charset=utf-8'
};

function publicPath(urlPath) {
  const clean = decodeURIComponent((urlPath || '/').split('?')[0]);
  if (/^\/u\/[a-z0-9]+\/?$/i.test(clean)) return join(root, 'athlete.html'); // mirrors the netlify.toml rewrite
  const normalized = normalize(clean).replace(/^(\.\.[/\\])+/, '');
  let target = resolve(root, `.${normalized}`);
  if (!target.startsWith(root)) target = join(root, '404.html');
  if (existsSync(target) && statSync(target).isDirectory()) target = join(target, 'index.html');
  if (!existsSync(target) && !extname(target)) target = join(root, `${clean.replace(/^\/+/, '')}.html`);
  if (!existsSync(target)) target = join(root, 'index.html');
  return target;
}

// Les anciennes adresses de l'application, comme netlify.toml les redirige.
const REDIRECTIONS = { '/carriere': '/stats?periode=tout', '/carriere.html': '/stats?periode=tout', '/fonctions': '/service', '/fonctions.html': '/service' };

const server = createServer((req, res) => {
  const ailleurs = REDIRECTIONS[(req.url || '/').split('?')[0]];
  if (ailleurs) { res.writeHead(301, { Location: ailleurs }); return res.end(); }
  const target = publicPath(req.url);
  const type = types[extname(target).toLowerCase()] || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': type });
  createReadStream(target).pipe(res);
});
// Node ferme une connexion inactive après 5 s ; un essai qui la réutilise à cet instant précis reçoit « socket hang up ».
server.keepAliveTimeout = 0;
// Port 0 : le système en choisit un de libre. Un essai qui lance ce serveur avec un canal (« ipc ») reçoit le port dès qu'il écoute.
server.listen(port, '127.0.0.1', () => {
  const ici = server.address().port;
  log(`listening http://127.0.0.1:${ici}/`);
  process.send?.({ port: ici });
});
