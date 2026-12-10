// Assembles the deliverables from out/video-only.mp4 and out/audio/*.wav, then checks them.
//   node src/finish.mjs   → deliverables/
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "out"), DEL = join(ROOT, "deliverables");
mkdirSync(join(DEL, "audio"), { recursive: true });
const video = join(OUT, "video-only.mp4");
if (!existsSync(video)) throw new Error("render the film first: npm run render");

// The render master (out/video-only.mp4, crf 14 with film grain) runs near 70 Mb/s. Social platforms re-encode
// everything anyway: deliver one 20 Mb/s-capped H.264 encode, shared by both versions.
const delivery = join(OUT, "video-delivery.mp4");
if (!existsSync(delivery) || statSync(delivery).mtimeMs < statSync(video).mtimeMs)
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", video, "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-maxrate", "20M", "-bufsize", "40M",
    "-pix_fmt", "yuv420p", "-profile:v", "high", "-level", "4.2", "-tune", "film", "-g", "30", "-an", "-movflags", "+faststart", delivery]);

const mux = (audio, name) => {
  const dst = join(DEL, name);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", delivery, "-i", audio, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-ar", "48000", "-shortest", "-movflags", "+faststart",
    "-metadata", "title=TITAN — EVERY REP COUNTS", "-metadata", "comment=titan-app.fr", dst]);
  return dst;
};
const files = [
  mux(join(OUT, "audio/full.wav"), "TITAN_EVERY_REP_COUNTS.mp4"),
  mux(join(OUT, "audio/sfx_only.wav"), "TITAN_EVERY_REP_COUNTS_PISTE_AUTORISEE.mp4"),
];
for (const f of ["full.wav", "sfx_only.wav", "stem_music.wav", "stem_huss.wav", "stem_sfx.wav"]) {
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", join(OUT, "audio", f), "-c:a", "flac", join(DEL, "audio", f.replace(".wav", ".flac"))]);
}
if (existsSync(join(OUT, "thumbnail.png"))) copyFileSync(join(OUT, "thumbnail.png"), join(DEL, "TITAN_EVERY_REP_COUNTS_miniature.png"));

// checks: format, duration, loudness, black or frozen stretches
const report = [];
for (const f of files) {
  const p = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", f]).toString());
  const v = p.streams.find(s => s.codec_type === "video"), a = p.streams.find(s => s.codec_type === "audio");
  const loud = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", f, "-af", "ebur128=peak=true", "-f", "null", "-"], { encoding: "utf8" }).stderr;
  const I = (loud.match(/I:\s+(-?[\d.]+) LUFS/g) || []).pop(), peak = (loud.match(/Peak:\s+(-?[\d.]+) dBFS/g) || []).pop();
  const black = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", f, "-vf", "blackdetect=d=0.25:pix_th=0.06", "-an", "-f", "null", "-"], { encoding: "utf8" }).stderr.match(/black_start:[\d.]+ black_end:[\d.]+/g) || [];
  const frozen = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", f, "-vf", "freezedetect=n=0.0008:d=0.5", "-an", "-f", "null", "-"], { encoding: "utf8" }).stderr.match(/freeze_start: [\d.]+/g) || [];
  report.push({
    file: f.replace(ROOT + "/", ""), size_mb: +(statSync(f).size / 1048576).toFixed(1), duration_s: +(+p.format.duration).toFixed(2),
    video: `${v.codec_name} ${v.profile} ${v.width}x${v.height} ${v.r_frame_rate} fps ${v.pix_fmt} ${(v.bit_rate / 1e6).toFixed(1)} Mb/s`,
    audio: `${a.codec_name} ${a.sample_rate} Hz ${a.channels} ch`, loudness: `${I ? I.replace(/\s+/g, " ") : "?"} · ${peak ? peak.replace(/\s+/g, " ") : "?"}`,
    black_over_0_25s: black, frozen_over_0_5s: frozen,
  });
}
writeFileSync(join(DEL, "controle-technique.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
void readFileSync;
