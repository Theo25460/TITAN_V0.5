// Looks for server secrets in EVERY version of EVERY file reachable from any ref, not only in the current tree.
// A secret removed from the tree is still a secret until it is rotated: this finds those. Read-only; findings carry
// the paths, the first commit that introduced the content and the kind, never the value.
// Fails closed: a shallow or partial clone, a missing object or an oversized text file throws instead of reporting OK.
import { execFileSync } from 'node:child_process';
import { findSecrets } from './release-safety.mjs';

const BINARY = /\.(?:png|jpe?g|webp|gif|ico|avif|woff2?|ttf|otf|eot|mp4|webm|mp3|wav|ogg|pdf|zip|gz|br|wasm|mov|heic|aab|apk|keystore|jks)$/i;
const MAX_BLOB = 5 * 1024 * 1024;
// The whole history no longer fits in one answer of git (more than 1 GB on 29/12/2026): it is read in batches of this size.
const BATCH_BYTES = 128 * 1024 * 1024;
// Files whose job is to quote fake secrets: reported separately, they do not fail the scan.
const ILLUSTRATIVE = /^(?:tests|docs)\//;
const ZERO = /^0+$/;

const git = (cwd, args, input, raw = false) => {
  const out = execFileSync('git', args, { cwd, input, maxBuffer: 1024 * 1024 * 1024, stdio: ['pipe', 'pipe', 'pipe'] });
  return raw ? out : out.toString('utf8');
};

// Every (content, path) pair ever recorded: each commit's diff against all its parents (-m), plus the final trees. The same reading, oldest
// commit first, says where each content appeared: one search of the whole history per finding took 129 of the 140 seconds on 31/12/2026.
function collectPaths(cwd) {
  const paths = new Map(); // sha -> Set(path)
  const firsts = new Map(); // sha -> the first commit that holds it
  const add = (sha, path) => {
    if (!sha || ZERO.test(sha) || !path) return;
    if (!paths.has(sha)) paths.set(sha, new Set());
    paths.get(sha).add(path);
  };
  let pending, commit;
  for (const field of git(cwd, ['log', '--all', '--reverse', '--raw', '-r', '-m', '--root', '--no-renames', '--no-abbrev', '--format=%x01%h', '-z']).split('\0')) {
    // With -z a record is ":oldmode newmode oldsha newsha status" then the path in the next NUL-separated field. A commit opens with \x01 and its name.
    const text = field.replace(/^\n+/, '');
    if (pending === undefined && text.startsWith('\x01')) commit = text.slice(1, 10);
    else if (text.startsWith(':')) { pending = text.split(' ')[3]; if (!firsts.has(pending)) firsts.set(pending, commit); }
    else if (pending !== undefined) { add(pending, text); pending = undefined; }
  }
  for (const line of git(cwd, ['rev-list', '--objects', '--all']).split('\n')) {
    const space = line.indexOf(' ');
    if (space > 0) add(line.slice(0, space), line.slice(space + 1));
  }
  return { paths, firsts };
}

export function scanHistory(cwd, { batchBytes = BATCH_BYTES } = {}) {
  if (git(cwd, ['rev-parse', '--is-shallow-repository']).trim() === 'true') {
    throw new Error('shallow clone: the history is incomplete (fetch with full depth)');
  }
  const { paths: all, firsts } = collectPaths(cwd);
  const candidates = [...all.entries()].filter(([, set]) => ![...set].every((p) => BINARY.test(p)));
  const shas = candidates.map(([sha]) => sha);
  const infos = git(cwd, ['cat-file', '--batch-check'], shas.join('\n') + '\n').split('\n').filter(Boolean);
  if (infos.length !== shas.length) throw new Error('unexpected git cat-file answer');
  const batches = [];
  let filled = Infinity;
  const skipped = [];
  infos.forEach((info, i) => {
    const [, type, size] = info.split(' ');
    if (type === undefined || info.endsWith('missing')) throw new Error('missing object: the repository is incomplete');
    if (type !== 'blob') return;
    const [sha, set] = candidates[i];
    if (Number(size) <= MAX_BLOB) {
      if (filled + Number(size) > batchBytes) { batches.push([]); filled = 0; }
      batches.at(-1).push(sha);
      filled += Number(size);
    }
    // A large file is opened on its own: binary by the rule of every other file (a zero byte), whatever its extension; a large text is refused.
    else if (!git(cwd, ['cat-file', 'blob', sha], undefined, true).includes(0)) skipped.push({ sha, paths: [...set], reason: 'larger than 5 MB' });
  });
  if (skipped.length) {
    const error = new Error(`${skipped.length} text file version(s) larger than 5 MB were not scanned: ${skipped.map((s) => s.paths[0]).join(', ')}`);
    error.skipped = skipped;
    throw error;
  }
  const findings = [];
  let scanned = 0;
  for (const blobs of batches) {
    const out = git(cwd, ['cat-file', '--batch'], blobs.join('\n') + '\n', true);
    let offset = 0;
    for (const sha of blobs) {
      const eol = out.indexOf(0x0a, offset);
      const header = out.subarray(offset, eol).toString('utf8').split(' ');
      const size = Number(header[2]);
      const body = out.subarray(eol + 1, eol + 1 + size);
      offset = eol + 1 + size + 1;
      if (header[0] !== sha || !Number.isFinite(size)) throw new Error('unexpected git cat-file --batch answer');
      if (body.includes(0)) continue;
      scanned += 1;
      const paths = [...all.get(sha)];
      for (const f of findSecrets(body.toString('utf8'), paths[0])) {
        findings.push({ blob: sha, line: f.line, kind: f.kind, paths, illustrative: paths.every((p) => ILLUSTRATIVE.test(p)) });
      }
    }
  }
  for (const f of findings) {
    f.commit = f.illustrative ? 'not searched' : firsts.get(f.blob) || 'unknown';
    f.blob = f.blob.slice(0, 10);
  }
  return { scannedBlobs: scanned, batches: batches.length, findings, skipped };
}
