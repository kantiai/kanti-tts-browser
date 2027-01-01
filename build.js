#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const dir = __dirname;
// In kanti-sdk the shared files are one folder up. In kanti-tts-browser they are here.
const alone = fs.existsSync(path.join(dir, "assets"));
const repoRoot = alone ? dir : path.resolve(dir, "..");
const srcWasm = alone ? path.join(dir, "wasm", "kanti.wasm") : require("../core/wasm/find.js");

fs.mkdirSync(path.join(dir, "dist"), { recursive: true });

function buildTarget(name, manifestFile, outExt, extraFiles) {
  const stage = path.join(dir, "build", name);
  fs.rmSync(stage, { recursive: true, force: true });
  fs.mkdirSync(path.join(stage, "wasm"), { recursive: true });
  fs.mkdirSync(path.join(stage, "icons"), { recursive: true });

  fs.copyFileSync(path.join(dir, manifestFile), path.join(stage, "manifest.json"));
  fs.copyFileSync(srcWasm, path.join(stage, "wasm", "kanti.wasm"));
  fs.copyFileSync(path.join(dir, "wasm", "kanti-simd.wasm"), path.join(stage, "wasm", "kanti-simd.wasm"));
  for (const sz of [16, 32, 48, 128]) {
    fs.copyFileSync(
      path.join(repoRoot, `assets/icons/icon-${sz}.png`),
      path.join(stage, "icons", `icon-${sz}.png`)
    );
  }
  for (const legal of ["LICENSE", "NOTICE", "CMUDICT-LICENSE"]) {
    fs.copyFileSync(path.join(repoRoot, legal), path.join(stage, legal));
  }
  for (const f of ["kanti-core.js", "worker.js", "speaker.js", "popup.html", "popup.js", ...extraFiles]) {
    fs.copyFileSync(path.join(dir, "src", f), path.join(stage, f));
  }

  const outPath = path.join(dir, "dist", `kanti-tts-${name}-1.0.4.${outExt}`);
  fs.rmSync(outPath, { force: true });
  execFileSync("zip", ["-rq", outPath, "."], { cwd: stage, stdio: "inherit" });
  console.log(`Built ${path.relative(repoRoot, outPath)} (${fs.statSync(outPath).size} bytes)`);
}

buildTarget("chrome-edge", "manifest.chromium.json", "zip", ["background.js", "offscreen.html", "offscreen.js"]);
buildTarget("firefox", "manifest.firefox.json", "xpi", ["background-firefox.js"]);
