/* Web Worker running Kanti Tiny WebAssembly off the browser UI thread. */
importScripts("kanti-core.js");

let enginePromise = null;

function getEngine() {
  if (!enginePromise) {
    const url = new URL("wasm/kanti.wasm", self.location.href).href;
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
