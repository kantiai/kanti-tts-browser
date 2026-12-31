/* Speaks sentence by sentence: the first words are heard at once, however long the text is. */
"use strict";

const LONGEST = 280;
const AHEAD_SECONDS = 15;

function pieces(text) {
  const out = [];
  for (const line of String(text || "").split(/\n+/)) {
    for (let s of line.replace(/\s+/g, " ").trim().split(/(?<=[.!?]["')\]\u201d\u2019]?)(?<!\b(?:Mr|Mrs|Ms|Dr|Prof|St|Mt|Rev|[A-Z])\.) (?=["'(\u201c\u2018]?[\p{Lu}\p{N}])/u)) {
      while (s.length > LONGEST) {
        const cut = s.lastIndexOf(" ", LONGEST);
        out.push(s.slice(0, cut > 0 ? cut : LONGEST));
        s = s.slice(cut > 0 ? cut : LONGEST).trim();
      }
      out.push(s);
    }
  }
  return out.filter((s) => /[\p{L}\p{N}]/u.test(s));
}

function createSpeaker(workerUrl) {
  let worker = null;
  let audio = null;
  let turn = 0;
  let playing = new Set();
  let asked = 0;
  const waiting = new Map();

  function say(text) {
    if (!worker) {
      worker = new Worker(workerUrl);
      worker.onmessage = ({ data }) => {
        const answer = waiting.get(data.id);
        waiting.delete(data.id);
        if (data.ok) answer.resolve(new Int16Array(data.pcm));
        else answer.reject(new Error(data.error));
      };
    }
    return new Promise((resolve, reject) => {
      waiting.set(++asked, { resolve, reject });
      worker.postMessage({ id: asked, text, seed: 0x5EED1234 });
    });
  }

  function stop() {
    turn++;
    for (const p of playing) p.stop();
    playing = new Set();
  }

  // Resolves when the first words are playing. The rest follows until the end, or until stop.
  async function speak(text) {
    const todo = pieces(text);
    if (!todo.length) return { ok: false, error: "There is no text to speak." };
    stop();
    const mine = turn;
    let endsAt = 0;
    async function next(i) {
      const pcm = await say(todo[i]);
      if (mine !== turn) return;
      audio ||= new AudioContext();
      if (audio.state === "suspended") await audio.resume();
      if (mine !== turn) return;
      const buffer = audio.createBuffer(1, Math.max(1, pcm.length), 24000);
      const channel = buffer.getChannelData(0);
      for (let k = 0; k < pcm.length; k++) channel[k] = pcm[k] / 32768;
      const source = audio.createBufferSource();
      source.buffer = buffer;
      source.connect(audio.destination);
      endsAt = Math.max(endsAt, audio.currentTime + 0.05);
      source.start(endsAt);
      endsAt += buffer.duration;
      playing.add(source);
      source.onended = () => playing.delete(source);
    }
    await next(0);
    (async () => {
      for (let i = 1; i < todo.length && mine === turn; i++) {
        while (mine === turn && endsAt - audio.currentTime > AHEAD_SECONDS) await new Promise((r) => setTimeout(r, 500));
        if (mine === turn) await next(i);
      }
    })().catch((e) => { console.error("Kanti Tiny:", e); if (mine === turn) stop(); });
    return { ok: true };
  }

  return { speak, stop, busy: () => playing.size > 0 };
}
