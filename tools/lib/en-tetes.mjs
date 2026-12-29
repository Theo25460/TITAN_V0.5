// Les en-têtes que netlify.toml donne à une adresse. Chaque règle qui convient s'ajoute, la plus précise en dernier : elle remplace la même clé.
// Vérifié en ligne le 29/12/2026 : /defi reçoit « Referrer-Policy: no-referrer » de sa règle, et le reste de la règle générale « /* ».
export function regles(toml) {
  return toml.split(/^\[\[headers\]\]\s*$/m).slice(1).map((bloc) => {
    const corps = bloc.split(/^\[\[/m)[0], pour = /^\s*for\s*=\s*"([^"]+)"/m.exec(corps)?.[1];
    const valeurs = corps.split(/^\s*\[headers\.values\]\s*$/m)[1] || "";
    return { pour, valeurs: Object.fromEntries([...valeurs.matchAll(/^\s*([A-Za-z-]+)\s*=\s*"([^"]*)"/gm)].map(([, k, v]) => [k, v])) };
  });
}
const convient = (pour, chemin) => (pour.endsWith("*") ? chemin.startsWith(pour.slice(0, -1)) : pour === chemin);
/** local : l'essai est servi en http, les règles qui forcent https sont enlevées. */
export function enTetes(toml, chemin, { local = false } = {}) {
  const tout = Object.assign({}, ...regles(toml).filter((r) => convient(r.pour, chemin)).sort((a, b) => a.pour.length - b.pour.length).map((r) => r.valeurs));
  if (local) { delete tout["Strict-Transport-Security"]; if (tout["Content-Security-Policy"]) tout["Content-Security-Policy"] = tout["Content-Security-Policy"].replace(/;?\s*upgrade-insecure-requests/, ""); }
  return tout;
}
