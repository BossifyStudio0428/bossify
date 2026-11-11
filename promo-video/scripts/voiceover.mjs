// Generates the voiceover with ElevenLabs, one mp3 per line in src/script.ts.
// PowerShell:  $env:ELEVENLABS_API_KEY = "..."; npm run voiceover; npm run render
// Optional:    $env:ELEVENLABS_VOICE_ID to pick a voice from your own account.
import fs from "node:fs";
import path from "node:path";

const key = process.env.ELEVENLABS_API_KEY;
if (!key) {
  console.error("Set ELEVENLABS_API_KEY first.");
  process.exit(1);
}
const voice = process.env.ELEVENLABS_VOICE_ID || "JBFqnCBsd6RMkjVDRZzb";
const root = path.resolve(import.meta.dirname, "..");
const src = fs.readFileSync(path.join(root, "src/script.ts"), "utf8");
const lines = [...src.matchAll(/id: "([^"]+)", at: \d+, text: "([^"]+)"/g)].map((m) => ({ id: m[1], text: m[2] }));
fs.mkdirSync(path.join(root, "public/vo"), { recursive: true });

const done = [];
for (const l of lines) {
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": key, "content-type": "application/json" },
    body: JSON.stringify({ text: l.text, model_id: "eleven_multilingual_v2", voice_settings: { stability: 0.4, similarity_boost: 0.8, style: 0.35 } }),
  });
  if (!r.ok) {
    console.error(l.id, r.status, await r.text());
    process.exit(1);
  }
  fs.writeFileSync(path.join(root, `public/vo/${l.id}.mp3`), Buffer.from(await r.arrayBuffer()));
  done.push(l.id);
  console.log("ok", l.id);
}
fs.writeFileSync(path.join(root, "src/vo.json"), JSON.stringify(done));
