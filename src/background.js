/* Chrome and Edge MV3 service worker: context menu, shortcut, and offscreen audio host. */
"use strict";

const MENU_ID = "kanti-read-selection";
let creatingOffscreen = null;

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ID,
      title: "Read with Kanti Tiny",
      contexts: ["selection"],
    });
  });
});

async function ensureOffscreen() {
  if (await chrome.offscreen.hasDocument()) return;
  if (!creatingOffscreen) {
    creatingOffscreen = chrome.offscreen
      .createDocument({
        url: "offscreen.html",
        reasons: ["AUDIO_PLAYBACK"],
        justification: "Synthesize and play offline Kanti Tiny speech via WebAssembly and Web Audio.",
      })
      .finally(() => {
        creatingOffscreen = null;
      });
  }
  await creatingOffscreen;
}

async function sendToOffscreen(payload) {
  await ensureOffscreen();
  try {
    return await chrome.runtime.sendMessage({ target: "offscreen", ...payload });
  } catch (err) {
    // Retry once if the newly created offscreen document was still registering its listener.
    await new Promise((r) => setTimeout(r, 80));
    return await chrome.runtime.sendMessage({ target: "offscreen", ...payload });
  }
}

async function speakText(text) {
  const cleaned = String(text || "").trim();
  if (!cleaned) return { ok: false, error: "Text to speak must not be empty." };
  return await sendToOffscreen({ action: "speak", text: cleaned });
}

async function stopSpeech() {
  if (!(await chrome.offscreen.hasDocument())) return { ok: true };
  return await chrome.runtime.sendMessage({ target: "offscreen", action: "stop" }).catch(() => ({ ok: true }));
}

async function readActiveTabSelection(tabId) {
  if (!tabId) return;
  const results = await chrome.scripting.executeScript({
    target: { tabId },
    func: () => (window.getSelection ? String(window.getSelection()) : ""),
  });
  const text = results && results[0] ? results[0].result : "";
  if (text && text.trim()) await speakText(text);
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === MENU_ID) {
    if (info.selectionText) speakText(info.selectionText).catch(() => {});
    else if (tab && tab.id) readActiveTabSelection(tab.id).catch(() => {});
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command === "read-selection") {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab && tab.id) await readActiveTabSelection(tab.id).catch(() => {});
  }
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || msg.target !== "background") return;
  if (msg.action === "speak") {
    speakText(msg.text)
      .then((res) => sendResponse(res || { ok: true }))
      .catch((err) => sendResponse({ ok: false, error: err && err.message ? err.message : String(err) }));
    return true;
  }
  if (msg.action === "stop") {
    stopSpeech()
      .then(() => sendResponse({ ok: true }))
      .catch(() => sendResponse({ ok: true }));
    return true;
  }
});
