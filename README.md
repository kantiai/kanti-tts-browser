# Kanti Tiny for Chrome and Edge

Select text on a page and hear it. A small English voice that speaks offline, 254 KB.

**[Hear it](https://kantiai.com/?utm_source=chrome&utm_medium=listing)**: type a sentence and listen.

![Selected text being read aloud](preview.png)

## Quick start

1. Download `kanti-tts-chrome-edge-1.0.1.zip` from the [latest release](https://github.com/kantiai/kanti-tts-browser/releases/latest) and unpack it.
2. Open `chrome://extensions`, turn on **Developer mode**, press **Load unpacked** and choose the folder.
3. Select text on any page and press `Alt+Shift+K`, or right-click and choose **Read with Kanti Tiny**.

The toolbar button opens a small window where you can type a line, hear it, and save it as a WAV file.

![The small window](popup.png)

## Your pages stay yours

The voice is inside the extension. It makes no network requests, and it can read a page only after you ask it to.

English only. Good for long articles, proofreading and accessibility.

## What we ran

Chromium 156: typing a line, stop, saving a WAV file, an empty text, and the call that the menu uses, with no errors and no requests to any host. The voice matches the reference on 50 of 50 sentences. A Firefox version is in [kanti-sdk](https://github.com/kantiai/kanti-sdk/tree/main/addons/browser-extension).

A voice made for your product: https://kantiai.com/for-products/

Apache-2.0. See `NOTICE` and `CMUDICT-LICENSE`.
