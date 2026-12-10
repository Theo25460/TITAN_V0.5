// Assembles one film's deliverables from its render and its sound, then runs the technical checks.
//   node engine/finish.mjs --film 01_DANS_MA_VILLE [--video out/preview.mp4]
// In:  films/<id>/out/video-only.mp4 (or --video), films/<id>/out/audio/*.wav, films/<id>/out/thumbnail.png, films/<id>/copy.md
// Out: deliverables/<id>/TITAN_<id>.mp4                     publishable: picture + voices + sound design (no music)
//      deliverables/<id>/TITAN_<id>_SANS_MUSIQUE_PLATEFORME.mp4  same picture, mix kept low for a track from a platform library
//      deliverables/<id>/audio/{voix,sfx,ambiance,mix,mix_plateforme}.wav, miniature.png (1080×1920), legende.md, controle.json
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, writeFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const i = process.argv.indexOf("--film"); const FILM = process.argv[i + 1];
const vi = process.argv.indexOf("--video");
const F = join(ROOT, "films", FILM), OUT = join(F, "out"), D = join(ROOT, "deliverables", FILM);
mkdirSync(join(D, "audio"), { recursive: true });
const video = vi > 0 ? join(F, process.argv[vi + 1]) : join(OUT, "video-only.mp4");
if (!existsSync(video)) { console.error("missing", video); process.exit(2); }

const enc = (audio, file) => execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", video, "-i", audio, "-map", "0:v", "-map", "1:a",
  "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-maxrate", "20M", "-bufsize", "40M", "-pix_fmt", "yuv420p", "-profile:v", "high", "-level", "4.2", "-tune", "film", "-g", "30",
  "-c:a", "aac", "-b:a", "320k", "-ar", "48000", "-shortest", "-movflags", "+faststart", "-metadata", "title=TITAN — " + FILM, file]);
const main = join(D, `TITAN_${FILM}.mp4`), plat = join(D, `TITAN_${FILM}_SANS_MUSIQUE_PLATEFORME.mp4`);
enc(join(OUT, "audio/mix.wav"), main);
enc(join(OUT, "audio/mix_plateforme.wav"), plat);
for (const s of ["voix", "sfx", "ambiance", "mix", "mix_plateforme"]) copyFileSync(join(OUT, "audio", `${s}.wav`), join(D, "audio", `${s}.wav`));
if (existsSync(join(OUT, "audio/cues.json"))) copyFileSync(join(OUT, "audio/cues.json"), join(D, "audio/reperes.json"));
if (existsSync(join(OUT, "thumbnail.png"))) copyFileSync(join(OUT, "thumbnail.png"), join(D, "miniature.png"));
if (existsSync(join(F, "copy.md"))) copyFileSync(join(F, "copy.md"), join(D, "legende.md"));
if (existsSync(join(F, "music_cue.md"))) copyFileSync(join(F, "music_cue.md"), join(D, "musique_a_ajouter.md"));

// ---- checks ----
const probe = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", main]).toString());
const v = probe.streams.find(s => s.codec_type === "video"), a = probe.streams.find(s => s.codec_type === "audio");
const loud = f => { const p = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", f, "-af", "ebur128=peak=true", "-f", "null", "-"], { encoding: "utf8" }); const m = p.stderr.slice(p.stderr.lastIndexOf("Summary:")).match(/I:\s+(-?[\d.]+) LUFS[\s\S]*?Peak:\s+(-?[\d.]+) dBFS/); return m ? { lufs: +m[1], truePeak: +m[2] } : null; };
const det = (filter, re) => { const p = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", main, "-vf", filter, "-an", "-f", "null", "-"], { encoding: "utf8" }); return (p.stderr.match(re) || []).length; };
const report = {
  film: FILM, file: main.replace(ROOT + "/", ""), sizeMB: +(statSync(main).size / 1e6).toFixed(1),
  duration: +(+probe.format.duration).toFixed(3), width: v.width, height: v.height, fps: v.r_frame_rate, codec: v.codec_name, profile: v.profile, pix: v.pix_fmt,
  bitrateMbps: +(probe.format.bit_rate / 1e6).toFixed(2), audio: `${a.codec_name} ${a.sample_rate} Hz ${a.channels} ch`,
  loudness: loud(main), loudnessPlateforme: loud(plat),
  blackSegments: det("blackdetect=d=0.25:pix_th=0.06", /black_start/g),
  frozenSegments: det("freezedetect=n=0.002:d=0.6", /freeze_start/g),
};
writeFileSync(join(D, "controle.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
