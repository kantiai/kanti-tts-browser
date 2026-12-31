"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { KantiExtensionEngine } = require("../src/kanti-core");

async function main() {
  const wasm = fs.readFileSync(path.join(__dirname, "../../core/wasm/build/kanti.wasm"));
  const engine = await KantiExtensionEngine.fromBytes(wasm);
  const wav = await engine.sayWav("Selected paragraph read offline in your browser.");
  const out = path.join(__dirname, "browser-demo.wav");
  fs.writeFileSync(out, wav);
  console.log(`Wrote ${out} (${wav.length} bytes)`);
}
main();
