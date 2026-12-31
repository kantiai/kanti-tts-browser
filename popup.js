"use strict";

const api = typeof browser !== "undefined" ? browser : chrome;
const textEl = document.getElementById("text");
const statusEl = document.getElementById("status");
const worker = new Worker("worker.js");
let audioCtx = null;
let activeSource = null;
let reqId = 1;
const pending = new Map();

worker.onmessage = (e) => {
  const entry = pending.get(e.data.id);
  if (!entry) return;
  pending.delete(e.data.id);
  if (e.data.ok) entry.resolve(e.data);
  else entry.reject(new Error(e.data.error));
};

function callWorker(text, wantWav) {
  return new Promise((resolve, reject) => {
    const id = reqId++;
    pending.set(id, { resolve, reject });
    worker.postMessage({ id, text, seed: 0x5EED1234, wantWav });
  });
}

function stopAudio() {
  if (activeSource) {
    try { activeSource.stop(); } catch (_) {}
    activeSource = null;
  }
}

async function prefillFromSelection() {
  try {
    const tabs = await api.tabs.query({ active: true, currentWindow: true });
    if (tabs[0] && tabs[0].id) {
      const res = await api.scripting.executeScript({
        target: { tabId: tabs[0].id },
        func: () => (window.getSelection ? String(window.getSelection()) : ""),
      });
      if (res && res[0] && res[0].result && res[0].result.trim()) {
        textEl.value = res[0].result.trim();
      }
    }
  } catch (_) {}
}

document.getElementById("speak").addEventListener("click", async () => {
  const text = textEl.value.trim();
  if (!text) { statusEl.textContent = "Enter or select text first."; return; }
  stopAudio();
  statusEl.textContent = "Synthesizing...";
  try {
    if (api && api.runtime && api.runtime.sendMessage) {
      const res = await api.runtime.sendMessage({ target: "background", action: "speak", text });
      if (res && res.ok) {
        const secs = res.sampleCount ? (res.sampleCount / (res.sampleRate || 24000)).toFixed(2) : "";
        statusEl.textContent = secs ? `Speaking (${secs} s)...` : "Speaking...";
        return;
      }
      if (res && res.error) throw new Error(res.error);
    }
    const res = await callWorker(text, false);
    const pcm = new Int16Array(res.pcm);
    if (!audioCtx) audioCtx = new AudioContext();
    if (audioCtx.state === "suspended") await audioCtx.resume();
    const buf = audioCtx.createBuffer(1, pcm.length, 24000);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < pcm.length; i++) ch[i] = pcm[i] / 32768;
    const src = audioCtx.createBufferSource();
    src.buffer = buf;
    src.connect(audioCtx.destination);
    activeSource = src;
    statusEl.textContent = `Speaking (${(pcm.length / 24000).toFixed(2)} s)...`;
    src.onended = () => {
      if (activeSource === src) { activeSource = null; statusEl.textContent = "Ready."; }
    };
    src.start();
  } catch (err) {
    statusEl.textContent = err.message;
  }
});

document.getElementById("stop").addEventListener("click", async () => {
  stopAudio();
  if (api && api.runtime && api.runtime.sendMessage) {
    await api.runtime.sendMessage({ target: "background", action: "stop" }).catch(() => {});
  }
  statusEl.textContent = "Stopped.";
});

document.getElementById("wav").addEventListener("click", async () => {
  const text = textEl.value.trim();
  if (!text) { statusEl.textContent = "Enter or select text first."; return; }
  statusEl.textContent = "Generating WAV...";
  try {
    const res = await callWorker(text, true);
    const blob = new Blob([res.wav], { type: "audio/wav" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "kanti-tiny.wav";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    statusEl.textContent = "Saved kanti-tiny.wav.";
  } catch (err) {
    statusEl.textContent = err.message;
  }
});

prefillFromSelection();
