# PhoneBox: send this video

A browser extension for [PhoneBox](https://github.com/ersinkoc/phonebox) that sends the video playing in a browser tab
to a PhoneBox **Camera** widget: only the video, without the browser's "sharing this tab" bar and without cropping.
The video keeps playing on the computer, with its sound. It works in Chrome, Edge and other Chromium browsers
(version 116 or later).

This is a community add-on. It isn't part of PhoneBox, and PhoneBox doesn't review or ship it.

> **Status: it needs a change in the PhoneBox agent that isn't in PhoneBox yet.** The agent refuses requests from
> browser extensions, so the official agent answers this one with `403`. The agent side is the browser-tab camera's
> two paths accepting this extension's origin (`chrome-extension://kmgkiidlhpikpbmcjfkncgkbjbjcichp`) and the
> `GET /api/camera/tabs` list. Both are in [ersinkoc/phonebox#1412](https://github.com/ersinkoc/phonebox/pull/1412),
> which wasn't merged. Until PhoneBox accepts a version of it, the extension only works with an agent built from that
> change.
>
> Without the extension, PhoneBox's own **Share a tab…** page (Settings › General › Cameras) already sends a whole
> tab, or the part of it you mark, through the browser's own sharing prompt.

## Set it up

1. In PhoneBox, open **Settings › General › Cameras**, turn on **Show this computer’s screen in Camera widgets**,
   press **Add a browser tab**, save, and pick that camera in a Camera widget.
2. Download this repository (**Code › Download ZIP**) and unzip it.
3. In the browser, open `chrome://extensions` (Edge: `edge://extensions`), turn on **Developer mode**, press
   **Load unpacked** and choose the unzipped folder. Browsers managed by an organization may not allow this.
4. Play a video, press the extension's button and **Send this tab’s video**. A red dot on the button shows the tab is
   being sent. If you run more than one browser-tab camera, pick which one first.

The page can stay in the background. Pictures go out only while a Camera widget on the phone shows that camera; the
rest of the time the extension only asks once a second. **Stop sending**, closing the tab or reloading the page ends it.

A video the site protects (Netflix, Prime Video, Disney+ and other DRM players) can't be read by the browser, so it
can't be sent.

## What it can reach and what it sends

- `activeTab` and `scripting`: when you press the button, it looks for the video in that tab only and copies its
  picture there, into JPEG pictures. It reads no other tab and nothing else of the page.
- `http://127.0.0.1/*`: it talks only to the PhoneBox agent on this computer (port 8765, or the one under
  **Advanced**). The pictures go to the agent, which passes them to the phone like any browser-tab camera, under the
  same switches and "Screen" sign.
- `storage`: the port and which tabs are being sent, in the browser's extension storage.

Nothing goes to any other address. No analytics, no accounts.

## Languages

The extension follows the browser's language, in the same 24 languages as PhoneBox.

## License

[MIT](LICENSE)
