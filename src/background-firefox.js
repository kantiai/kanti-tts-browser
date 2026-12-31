/* Firefox MV3 background script: context menu, shortcut, and direct Web Audio playback. */
"use strict";

const api = typeof browser !== "undefined" ? browser : chrome;
const MENU_ID = "kanti-read-selection";
const speaker = createSpeaker(api.runtime.getURL("worker.js"));
// Firefox stops this script after 30 quiet seconds, also in the middle of a sentence. An alarm keeps it awake.
const speakText = async (text) => {
  const answer = await speaker.speak(text);
  if (answer.ok) api.alarms.create("speaking", { periodInMinutes: 0.3 });
  return answer;
};
api.alarms.onAlarm.addListener(() => { if (!speaker.busy()) api.alarms.clear("speaking"); });
const stopAudio = speaker.stop;

api.runtime.onInstalled.addListener(() => {
  api.contextMenus.removeAll(() => {
    api.contextMenus.create({
      id: MENU_ID,
      title: "Read with Kanti Tiny",
      contexts: ["selection"],
    });
  });
});

api.contextMenus.onClicked.addListener((info) => {
  if (info.menuItemId === MENU_ID && info.selectionText) {
    speakText(info.selectionText).catch(() => {});
  }
});

api.commands.onCommand.addListener(async (command) => {
  if (command === "read-selection") {
    const tabs = await api.tabs.query({ active: true, currentWindow: true });
    if (tabs[0] && tabs[0].id) {
      const results = await api.scripting.executeScript({
        target: { tabId: tabs[0].id },
        func: () => (window.getSelection ? String(window.getSelection()) : ""),
      });
      if (results && results[0] && results[0].result) speakText(results[0].result).catch(() => {});
    }
  }
});

api.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || msg.target !== "background") return;
  if (msg.action === "speak") {
    speakText(msg.text)
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ ok: false, error: err && err.message ? err.message : String(err) }));
    return true;
  }
  if (msg.action === "stop") {
    stopAudio();
    sendResponse({ ok: true });
  }
});
