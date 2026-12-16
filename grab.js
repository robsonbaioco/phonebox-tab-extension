// PhoneBox browser extension, in the page: copies the page's own video into JPEG pictures for a Camera widget. Only the
// video's picture, never the rest of the page; the video keeps playing here, with its sound. Pictures go out only while
// a Camera widget wants this camera (the agent says so on every answer); otherwise the script just asks once a second.
// A video the site protects (DRM) or serves from another site without permission can't be copied: then it stops.
'use strict';

(() => {
  if (window.__phoneBoxGrab) return; // injected again for a new start: the first copy handles it
  const ASK_MS = 1000;
  // small pictures on purpose: an older phone on Wi-Fi shows 10 a second of these, but only 3 or 4 of 1280 pixels (~146 KB)
  const MAX_WIDTH = 854, QUALITY = 0.65;
  let camera = null, video = null;
  // one number per start: an answer that belongs to an earlier start (stopped or started again since) is dropped, so
  // nothing goes out after Stop and an old answer never decides for the new camera
  let run = 0;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  // the biggest video on the page, a playing one first; looked up again when the site replaces it
  function find() {
    let best = null, size = 0;
    for (const v of document.querySelectorAll('video')) {
      if (v.readyState < 2 || !v.videoWidth) continue;
      const r = v.getBoundingClientRect();
      const s = Math.max(1, r.width * r.height) * (v.paused ? 1 : 4);
      if (s > size) { size = s; best = v; }
    }
    return best;
  }

  // The video's picture now, as a JPEG data: URL, or null. Throws when it can't be read (DRM, or another site's video
  // without permission). Not toBlob: in a tab hidden for a few seconds the browser puts that off for a second each time.
  function picture() {
    if (!video || !video.isConnected || video.readyState < 2) video = find();
    if (!video) return null;
    const scale = Math.min(1, MAX_WIDTH / video.videoWidth);
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL('image/jpeg', QUALITY);
    return data.startsWith('data:image/jpeg') ? data : null;
  }

  function end(reason) {
    run++;
    camera = null;
    // a reloaded or removed extension can't be told: sendMessage would throw here, not reject
    if (chrome.runtime?.id) chrome.runtime.sendMessage({ cmd: 'ended', reason }).catch(() => {});
  }

  // One picture after another until this start is over. The pace comes from the extension's worker, which holds its answer
  // until the next picture is due (`rest`): the browser slows this page's own timers to one a second in a background tab.
  async function loop(mine, period) {
    let wanted = false;
    while (mine === run) {
      try {
        const began = performance.now();
        const data = wanted ? picture() : null;
        const rest = Math.max(0, period - (performance.now() - began));
        const answer = await chrome.runtime.sendMessage({ cmd: 'frame', camera, data, rest });
        if (mine !== run) return;
        wanted = !!answer?.wanted;
        if (answer?.problem === 'missing' || answer?.problem === 'off') return end(answer.problem);
      } catch (e) {
        if (mine !== run) return;
        if (e?.name === 'SecurityError') return end('protected');
        if (!chrome.runtime?.id) return end('reloaded'); // the extension was reloaded or removed
        await new Promise((r) => setTimeout(r, ASK_MS));
      }
    }
  }

  window.__phoneBoxGrab = true;
  chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
    if (msg.cmd === 'ping') { reply({ on: !!camera }); return; }
    if (msg.cmd === 'stop') { run++; camera = null; reply({ ok: true }); return; }
    if (msg.cmd === 'start') {
      run++;
      camera = msg.camera; video = find();
      loop(run, Math.round(1000 / Math.min(10, Math.max(1, msg.fps || 5))));
      reply({ ok: true });
    }
  });
})();
