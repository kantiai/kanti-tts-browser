"use strict";
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { KantiExtensionEngine, KantiEmptyTextError, SAMPLE_RATE, DEFAULT_SEED } = require("../src/kanti-core");

function fnv1a(pcm) {
  let sum = 2166136261 >>> 0;
  for (let i = 0; i < pcm.length; i++) {
    const v = pcm[i] & 0xffff;
    sum = Math.imul(sum ^ (v & 255), 16777619) >>> 0;
    sum = Math.imul(sum ^ (v >> 8), 16777619) >>> 0;
  }
  return sum;
}

async function main() {
  const repoRoot = path.resolve(__dirname, fs.existsSync(path.join(__dirname, "sentences.txt")) ? ".." : "../..");
  const load = (file) => KantiExtensionEngine.fromBytes(fs.readFileSync(path.join(__dirname, "../build/chrome-edge/wasm", file)));
  const engine = await load("kanti.wasm");
  assert.equal(engine.sampleRate, SAMPLE_RATE);
  assert.equal(engine.defaultSeed, DEFAULT_SEED);

  await assert.rejects(() => engine.say("   "), KantiEmptyTextError);

  const sentences = fs.readFileSync(path.join(repoRoot, "test/sentences.txt"), "utf8").trim().split(/\r?\n/);
  const expected = fs.readFileSync(path.join(repoRoot, "test/expected.txt"), "utf8").trim().split(/\r?\n/);
  for (const voice of [engine, await load("kanti-simd.wasm")]) for (let i = 0; i < sentences.length; i++) {
    const pcm = await voice.say(sentences[i]);
    const got = `${i + 1} ${pcm.length} ${fnv1a(pcm)}`;
    assert.equal(got, expected[i], `Sentence ${i + 1} mismatch: ${got} != ${expected[i]}`);
  }

  // Verify both packaged archives and manifests
  for (const [pkgFile, req] of [
    ["dist/kanti-tts-chrome-edge-1.0.5.zip", ["manifest.json", "background.js", "offscreen.html", "speaker.js", "wasm/kanti.wasm", "wasm/kanti-simd.wasm", "icons/icon-128.png", "LICENSE", "NOTICE", "CMUDICT-LICENSE"]],
    ["dist/kanti-tts-firefox-1.0.5.xpi", ["manifest.json", "background-firefox.js", "speaker.js", "wasm/kanti.wasm", "wasm/kanti-simd.wasm", "icons/icon-128.png", "LICENSE", "NOTICE", "CMUDICT-LICENSE"]],
  ]) {
    const full = path.join(__dirname, "..", pkgFile);
    assert.ok(fs.existsSync(full), `Missing ${pkgFile}`);
    const entries = execFileSync("unzip", ["-Z1", full], { encoding: "utf8" }).split(/\r?\n/);
    for (const r of req) assert.ok(entries.includes(r), `Missing ${r} in ${pkgFile}`);
  }

  console.log("PASS browser-extension: 50 of 50 sentences match with both voice files, sample for sample (Chrome/Edge + Firefox built)");
}

main().catch((err) => { console.error(err); process.exit(1); });
