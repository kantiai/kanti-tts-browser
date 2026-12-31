"use strict";

let worker = null;
let audioCtx = null;
let activeSource = null;
let reqId = 1;
let speakEpoch = 0;
const pending = new Map();

function ensureWorker() {
  if (worker) return worker;
  worker = new Worker("worker.js");
  worker.onmessage = (e) => {
    const entry = pending.get(e.data.id);
    if (!entry) return;
    pending.delete(e.data.id);
    if (e.data.ok) entry.resolve(new Int16Array(e.data.pcm));
    else entry.reject(new Error(e.data.error));
  };
  return worker;
}

function stopAudio() {
  speakEpoch++;
  if (activeSource) {
    try { activeSource.stop(); } catch (_) {}
    activeSource = null;
  }
}

async function speakText(text) {
  stopAudio();
  const myEpoch = speakEpoch;
  const pcm = await new Promise((resolve, reject) => {
    const id = reqId++;
    pending.set(id, { resolve, reject });
    ensureWorker().postMessage({ id, text, seed: 0x5EED1234 });
  });
  if (myEpoch !== speakEpoch) return { ok: true, canceled: true };
  if (!audioCtx) audioCtx = new AudioContext();
  if (audioCtx.state === "suspended") await audioCtx.resume();
  if (myEpoch !== speakEpoch) return { ok: true, canceled: true };
  const buf = audioCtx.createBuffer(1, pcm.length, 24000);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < pcm.length; i++) ch[i] = pcm[i] / 32768;
  const src = audioCtx.createBufferSource();
  src.buffer = buf;
  src.connect(audioCtx.destination);
  activeSource = src;
  src.onended = () => { if (activeSource === src) activeSource = null; };
  src.start();
  return { ok: true, sampleCount: pcm.length, sampleRate: 24000 };
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || msg.target !== "offscreen") return;
  if (msg.action === "stop") {
    stopAudio();
    sendResponse({ ok: true });
    return;
  }
  if (msg.action === "speak" && msg.text) {
    speakText(msg.text)
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ ok: false, error: err && err.message ? err.message : String(err) }));
    return true;
  }
});
