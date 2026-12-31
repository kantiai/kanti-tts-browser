/* Shared WebAssembly Kanti Tiny core for Chrome, Edge, and Firefox extensions. */
(function (root) {
  "use strict";

  const SAMPLE_RATE = 24000;
  const DEFAULT_SEED = 0x5EED1234;

  class KantiEmptyTextError extends Error {
    constructor(msg = "Text to speak must not be empty.") {
      super(msg);
      this.name = "KantiEmptyTextError";
    }
  }

  function encodeWav(pcm, sampleRate = SAMPLE_RATE) {
    const dataBytes = pcm.length * 2;
    const buf = new ArrayBuffer(44 + dataBytes);
    const v = new DataView(buf);
    const put = (off, s) => { for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); };
    put(0, "RIFF");
    v.setUint32(4, 36 + dataBytes, true);
    put(8, "WAVEfmt ");
    v.setUint32(16, 16, true);
    v.setUint16(20, 1, true);
    v.setUint16(22, 1, true);
    v.setUint32(24, sampleRate, true);
    v.setUint32(28, sampleRate * 2, true);
    v.setUint16(32, 2, true);
    v.setUint16(34, 16, true);
    put(36, "data");
    v.setUint32(40, dataBytes, true);
    for (let i = 0; i < pcm.length; i++) v.setInt16(44 + i * 2, pcm[i], true);
    return new Uint8Array(buf);
  }

  function splitUtf8Chunks(text, maxBytes) {
    const enc = new TextEncoder();
    const full = enc.encode(text);
    if (full.length <= maxBytes) return [full];
    const out = [];
    let start = 0;
    while (start < text.length) {
      let end = Math.min(text.length, start + Math.floor(maxBytes / 2));
      while (end < text.length && enc.encode(text.slice(start, end)).length < maxBytes - 4096) {
        end = Math.min(text.length, end + 1024);
      }
      if (end < text.length) {
        const sp = text.lastIndexOf(" ", end);
        if (sp > start) end = sp + 1;
      }
      const b = enc.encode(text.slice(start, end));
      if (b.length) out.push(b);
      start = end;
    }
    return out;
  }

  class KantiExtensionEngine {
    constructor(instance) {
      this.sampleRate = SAMPLE_RATE;
      this.defaultSeed = DEFAULT_SEED;
      this._exp = instance.exports;
      this._mem = this._exp.memory;
      this._textPtr = this._exp.kanti_text_buf();
      this._textCap = this._exp.kanti_text_cap();
      this._onChunk = null;
      this._queue = Promise.resolve();
      this._exp.kanti_init();
    }

    static async fromBytes(bytes) {
      let ref = null;
      const { instance } = await WebAssembly.instantiate(bytes, {
        env: {
          on_pcm(ptr, n) {
            if (!ref || !ref._onChunk) return 0;
            const view = new Int16Array(ref._mem.buffer, ptr, n);
            const copy = new Int16Array(n);
            copy.set(view);
            return ref._onChunk(copy) === false ? 1 : 0;
          },
        },
      });
      ref = new KantiExtensionEngine(instance);
      return ref;
    }

    _enqueue(fn) {
      const p = this._queue.then(fn, fn);
      this._queue = p.then(() => {}, () => {});
      return p;
    }

    stream(text, onSamples, seed = DEFAULT_SEED) {
      if (typeof text !== "string" || !text.trim()) {
        return Promise.reject(new KantiEmptyTextError());
      }
      return this._enqueue(() => {
        const chunks = splitUtf8Chunks(text, this._textCap);
        let total = 0;
        let aborted = false;
        this._onChunk = (pcm) => {
          total += pcm.length;
          if (onSamples(pcm) === false) { aborted = true; return false; }
          return true;
        };
        try {
          for (const bytes of chunks) {
            if (aborted) break;
            new Uint8Array(this._mem.buffer, this._textPtr, bytes.length).set(bytes);
            const rc = this._exp.kanti_say(bytes.length, seed >>> 0);
            if (rc === -2) throw new KantiEmptyTextError();
            if (rc < 0) throw new Error(`Kanti synthesis failed (${rc})`);
          }
          return total;
        } finally {
          this._onChunk = null;
        }
      });
    }

    async say(text, seed = DEFAULT_SEED) {
      const pieces = [];
      let total = 0;
      await this.stream(text, (pcm) => { pieces.push(pcm); total += pcm.length; }, seed);
      const out = new Int16Array(total);
      let off = 0;
      for (const p of pieces) { out.set(p, off); off += p.length; }
      return out;
    }

    async sayWav(text, seed = DEFAULT_SEED) {
      return encodeWav(await this.say(text, seed), SAMPLE_RATE);
    }
  }

  const api = { SAMPLE_RATE, DEFAULT_SEED, KantiEmptyTextError, KantiExtensionEngine, encodeWav };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.KantiCore = api;
})(typeof globalThis !== "undefined" ? globalThis : self);
