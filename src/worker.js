/* Web Worker running Kanti Tiny WebAssembly off the browser UI thread. */
importScripts("kanti-core.js");

// Two builds of the same voice. The faster one needs vector instructions, and this asks the browser for them.
const FAST = WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,7,1,96,2,123,123,1,123,3,2,1,0,10,11,1,9,0,32,0,32,1,253,186,1,11]));

let enginePromise = null;

function getEngine() {
  if (!enginePromise) {
    const url = new URL(FAST ? "wasm/kanti-simd.wasm" : "wasm/kanti.wasm", self.location.href).href;
    enginePromise = fetch(url)
      .then((r) => r.arrayBuffer())
      .then((buf) => self.KantiCore.KantiExtensionEngine.fromBytes(buf));
  }
  return enginePromise;
}

self.onmessage = async (event) => {
  const { id, text, seed, wantWav } = event.data || {};
  try {
    const engine = await getEngine();
    if (wantWav) {
      const wav = await engine.sayWav(text, seed);
      self.postMessage({ id, ok: true, wav: wav.buffer }, [wav.buffer]);
    } else {
      const pcm = await engine.say(text, seed);
      self.postMessage({ id, ok: true, pcm: pcm.buffer }, [pcm.buffer]);
    }
  } catch (err) {
    self.postMessage({ id, ok: false, error: err && err.message ? err.message : String(err) });
  }
};
