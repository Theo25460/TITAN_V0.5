// Écrit dans js/core/atlas-aube.js les chemins calculés par tools/atlas-3d/traces.py. Usage : node tools/atlas/poser-traces.mjs traces.json
import { readFileSync, writeFileSync } from "node:fs";
const cible = new URL("../../js/core/atlas-aube.js", import.meta.url), { traces, eau } = JSON.parse(readFileSync(process.argv[2], "utf8"));
const net = (p) => p.map((q) => q.map(Math.round)).filter((q, i, t) => !i || q.join() !== t[i - 1].join());
for (const id of Object.keys(eau)) if (net(traces[id]).length !== traces[id].length) throw new Error(`${id} : deux points confondus, les rangs de la barque seraient faux`);
const bloc = `      traces: {\n${Object.entries(traces).map(([id, p]) => `      "${id}": ${JSON.stringify(net(p))},`).join("\n")}\n      },
      // La barque : du premier au dernier point sur l'eau, dans le tracé du même nom.
      eau: { ${Object.entries(eau).map(([id, r]) => `"${id}": [${r.join(", ")}]`).join(", ")} },\n`;
const avant = readFileSync(cible, "utf8"), apres = avant.replace(/ {6}traces: \{\n[\s\S]*?\n {6}\},\n(?: {6}\/\/ La barque.*\n {6}eau: .*\n)?/, () => bloc);
if (!apres.includes(bloc)) throw new Error("bloc « traces » introuvable");
writeFileSync(cible, apres);
