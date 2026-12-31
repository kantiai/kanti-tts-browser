"use strict";

const speaker = createSpeaker("worker.js");
const speakText = speaker.speak;
const stopAudio = speaker.stop;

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
