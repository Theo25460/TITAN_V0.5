// Loads one film (?film=<folder>) into the shared stage and exposes window.renderAt(t, sub) to the renderer.
import { createStage } from "./core.mjs";

const Q = new URLSearchParams(location.search);
const FILM = Q.get("film");
const stage = createStage({ dpr: Number(Q.get("dpr") || 1) });
const mod = await import(`../films/${FILM}/film.mjs`);
const film = await mod.default(stage);
stage.attach(film);

await document.fonts.load('900 60px "Archivo"'); await document.fonts.load('500 60px "Archivo"'); await document.fonts.ready;
window.renderAt = (t, sub) => stage.renderAt(t, sub);
window.thumb = () => (film.thumb ? film.thumb() : stage.renderAt(film.thumbAt ?? 1, 3));
window.FILM = { duration: film.duration, fps: film.fps };
window.ready = true;
if (Q.has("t")) stage.renderAt(Number(Q.get("t")), Number(Q.get("sub") || 1));
