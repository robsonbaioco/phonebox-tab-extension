# PhoneBox: send this video

A browser extension for [PhoneBox](https://github.com/ersinkoc/phonebox) that sends the video playing in a browser tab
to a PhoneBox **Camera** widget: only the video, without the browser's "sharing this tab" bar and without cropping.
The video keeps playing on the computer, with its sound. It works in Chrome, Edge and other Chromium browsers
(version 116 or later).

This is a community add-on. It isn't part of PhoneBox, and PhoneBox doesn't review or ship it.

It needs **PhoneBox 0.11.1 or later**. PhoneBox trusts no browser extension by itself: you allow this one by adding its
ID in the settings (step 2 below), and removing the ID shuts it out at once.

Without the extension, PhoneBox's own **Share a tab…** page (Settings › General › Cameras) already sends a whole tab, or
the part of it you mark, through the browser's own sharing prompt.

## Set it up

1. In PhoneBox, open **Settings › General › Cameras**, turn on **Show this computer’s screen in Camera widgets** and
   press **Add a browser tab**. If your phone is connected over Wi-Fi, also tick **Also to a phone over Wi-Fi**.
2. In the same place, add this line to **Browser extensions allowed to send a tab**:

   ```
   kmgkiidlhpikpbmcjfkncgkbjbjcichp
   ```

   It is this extension's ID, the same on every computer; `chrome://extensions` shows it once the extension is loaded.
3. Save, and pick the browser tab in a Camera widget.
4. Download this repository (**Code › Download ZIP**) and unzip it.
5. In the browser, open `chrome://extensions` (Edge: `edge://extensions`), turn on **Developer mode**, press
   **Load unpacked** and choose the unzipped folder. Browsers managed by an organization may not allow this.
6. Play a video, press the extension's button and **Send this tab’s video**. A red dot on the button shows the tab is
   being sent. If you run more than one browser-tab camera, pick which one first.

The extension finds PhoneBox by itself on its usual port (8765) or one of the 20 after it. If it says PhoneBox isn't
answering, check that PhoneBox is running and that the ID from step 2 is saved. If you chose another port in PhoneBox,
type it under **Advanced**.

The page can stay in the background. Pictures go out only while a Camera widget on the phone shows that camera; the
rest of the time the extension only asks once a second. **Stop sending**, closing the tab or reloading the page ends it.

It isn't a video stream: the phone gets separate pictures, at most 10 a second (the rate set for the camera in
PhoneBox, which the Camera widget caps at 10), so motion looks choppier than on the computer, however fast the
sending is. The pictures are up to 854 pixels wide, so an older phone on Wi-Fi keeps up.

A video the site protects (Netflix, Prime Video, Disney+ and other DRM players) or serves from another origin without
CORS permission can't be read by the extension, so it can't be sent. Use PhoneBox's own **Share a tab…** page for the
second kind; DRM players usually come out black there too.

## What it can reach and what it sends

- `activeTab` and `scripting`: when you press the button, it looks for the video in that tab only and copies its
  picture there, into JPEG pictures. It reads no other tab and nothing else of the page.
- `http://127.0.0.1/*`: it talks only to the PhoneBox agent on this computer (the port under **Advanced**, or
  8765 to 8785 while it looks for PhoneBox). The pictures go to the agent, which passes them to the phone like any browser-tab camera, under the
  same switches and "Screen" sign.
- `storage`: the port and which tabs are being sent, in the browser's extension storage.

Nothing goes to any other address. No analytics, no accounts.

## Languages

The extension follows the browser's language, in 24 languages.

## License

[MIT](LICENSE)

The icon is the [PhoneBox](https://github.com/ersinkoc/phonebox) logo, Copyright (c) 2026 Ersin KOÇ, used under the
project's [MIT license](https://github.com/ersinkoc/phonebox/blob/main/LICENSE).
