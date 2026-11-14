// ElevenLabs voiceover for the demo video: one mp3 per line in src/demo/script.ts,
// then measures each clip and writes src/demo/vo.json ({ id: seconds }).
// PowerShell:  $env:ELEVENLABS_API_KEY = "..."; node scripts/demo-voiceover.mjs
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { SEGS, INTRO_VO, OUTRO_VO } from "../src/demo/script.ts";

const key = process.env.ELEVENLABS_API_KEY;
if (!key) {
  console.error("Set ELEVENLABS_API_KEY first.");
  process.exit(1);
}
const voice = process.env.ELEVENLABS_VOICE_ID || "JBFqnCBsd6RMkjVDRZzb";
const root = path.resolve(import.meta.dirname, "..");
const outDir = path.join(root, "public/demo/vo");
fs.mkdirSync(outDir, { recursive: true });
const ffprobe = path.join(root, "node_modules/@remotion/compositor-win32-x64-msvc/ffprobe.exe");

const lines = [INTRO_VO, ...SEGS.map((s) => ({ id: "d-" + s.id, text: s.vo })), OUTRO_VO];
const only = process.argv.slice(2);
const voFile = path.join(root, "src/demo/vo.json");
const done = fs.existsSync(voFile) ? JSON.parse(fs.readFileSync(voFile, "utf8")) : {};

for (const l of lines) {
  if (only.length && !only.includes(l.id)) continue;
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": key, "content-type": "application/json" },
    body: JSON.stringify({ text: l.text, model_id: "eleven_multilingual_v2", voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.25 } }),
  });
  if (!r.ok) {
    console.error(l.id, r.status, (await r.text()).slice(0, 300));
    process.exit(1);
  }
  const file = path.join(outDir, `${l.id}.mp3`);
  fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
  const sec = Number(execFileSync(ffprobe, ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]).toString().trim());
  done[l.id] = +sec.toFixed(2);
  fs.writeFileSync(voFile, JSON.stringify(done, null, 1));
  console.log("ok", l.id, sec.toFixed(2) + "s");
}
