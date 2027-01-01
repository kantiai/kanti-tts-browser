# Select text on any page. Hear it.

![Selected text being read aloud](preview.png)

A small English voice for Firefox, Chrome and Edge. It speaks offline, and your pages stay yours.

**[Hear it](https://kantiai.com/?utm_source=browser-extension&utm_medium=listing)**: type a sentence and listen.

## Start

**Chrome, Edge, Brave, Opera**

1. Download `kanti-tts-chrome-edge-1.0.4.zip` from the [latest release](https://github.com/kantiai/kanti-tts-browser/releases/latest) and unpack it.
2. Open `chrome://extensions`, turn on **Developer mode**, press **Load unpacked** and choose the folder.

**Firefox**

1. Download `kanti-tts-firefox-1.0.4.xpi` from the same page.
2. Open `about:debugging#/runtime/this-firefox`, press **Load Temporary Add-on** and pick the file. It stays until you close Firefox.

Then select text on any page and press `Alt+Shift+K`, or right-click and choose **Read with Kanti Tiny**.

The toolbar button opens a small window. Type a line there, hear it, and save it as a WAV file.

![The small window](popup.png)

## Good to know

- The first words come at once, also for a long article.
- The voice is inside the extension, one file of 355 KB. No account, no key, no network requests.
- It can read a page only after you ask it to.
- English. Good for long articles, proofreading and tired eyes.

## How it is tested

Every change runs in the real Firefox and in Chromium with a window: the keys are pressed, the menu is opened, and the sound card is recorded. [test/in_browsers.py](test/in_browsers.py)

## Build

```sh
node build.js && node test/proof.js
```

A voice made for your product: [kantiai.com/for-products](https://kantiai.com/for-products/)

Apache-2.0. See `NOTICE` and `CMUDICT-LICENSE`.
