// Female ElevenLabs voiceover for demo v2: one mp3 per beat in src/demo2/script.ts.
// Writes public/demo2/vo/<id>.mp3 and src/demo2/vo.json ({ id: seconds }).
// PowerShell:  $env:ELEVENLABS_API_KEY = "..."; node scripts/demo2-voiceover.mjs [ids...]
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { BEATS, INTRO_LINES, OUTRO_LINE } from "../src/demo2/script.ts";

const key = process.env.ELEVENLABS_API_KEY;
if (!key) {
  console.error("Set ELEVENLABS_API_KEY first.");
  process.exit(1);
}
const voice = process.env.ELEVENLABS_VOICE_ID || "EXAVITQu4vr4xnSDxMaL"; // Sarah (premade)
const root = path.resolve(import.meta.dirname, "..");
const outDir = path.join(root, "public/demo2/vo");
fs.mkdirSync(outDir, { recursive: true });
const ffprobe = path.join(root, "node_modules/@remotion/compositor-win32-x64-msvc/ffprobe.exe");
const voFile = path.join(root, "src/demo2/vo.json");
const done = fs.existsSync(voFile) ? JSON.parse(fs.readFileSync(voFile, "utf8")) : {};
const only = process.argv.slice(2);

const lines = [...INTRO_LINES, ...BEATS, OUTRO_LINE];
for (let i = 0; i < lines.length; i++) {
  const l = lines[i];
  if (only.length && !only.includes(l.id)) continue;
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": key, "content-type": "application/json" },
    body: JSON.stringify({
      text: l.vo,
      model_id: "eleven_multilingual_v2",
      // Neighbouring lines as context keep the intonation flowing like one take.
      previous_text: lines[i - 1]?.vo,
      next_text: lines[i + 1]?.vo,
      voice_settings: { stability: 0.5, similarity_boost: 0.8, style: 0.25, use_speaker_boost: true, speed: 1.06 },
    }),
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
