// Ce que le jeu retient sur le téléphone : l'étape atteinte et le choix du son. Rien ne part ailleurs ; si la mémoire est refusée, le jeu marche quand même.
const CLE = "titan-aube-1";
export const lire = () => { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch { return {}; } };
export const noter = (o) => { try { localStorage.setItem(CLE, JSON.stringify({ ...lire(), ...o })); } catch { /* navigation privée */ } };
