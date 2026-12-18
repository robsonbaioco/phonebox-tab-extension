// PhoneBox browser extension, service worker: starts and stops sending a tab's video, and carries its pictures to the
// PhoneBox agent on this computer (http://127.0.0.1, the agent's own port only). The page's script (grab.js) can't reach
// the agent itself: an https page may not call a local http address. Nothing goes anywhere else.
'use strict';

const DEFAULT_PORT = 8765;
// PhoneBox's setup offers the first free port above 8765 when another program has it: those are looked at too
const NEARBY_PORTS = Array.from({ length: 21 }, (_, i) => DEFAULT_PORT + i);
const PROBE_MS = 3000;

async function port() {
  const { port } = await chrome.storage.local.get('port');
  return Number.isInteger(port) && port >= 1024 && port <= 65535 ? port : DEFAULT_PORT;
}
const agent = async (path) => `http://127.0.0.1:${await port()}${path}`;

// tabId -> { camera, frameId }, kept across the worker's restarts
async function sessions() { return (await chrome.storage.session.get('sessions')).sessions || {}; }
// tabId -> why the page's script gave up by itself ('protected', 'missing'...), for the panel to say, until the next
// start or until the page loads again
async function endings() { return (await chrome.storage.session.get('endings')).endings || {}; }
// Changes go one after another: two at once (two tabs closed together) would each write back what it read, and one
// change would be lost.
let changes = Promise.resolve();
function keep(tabId, session, ending = '') {
  const change = changes.then(async () => {
    const all = await sessions();
    if (session) all[tabId] = session; else delete all[tabId];
    const why = await endings();
    if (ending) why[tabId] = ending; else delete why[tabId];
    await chrome.storage.session.set({ sessions: all, endings: why });
    await chrome.action.setBadgeText({ tabId, text: session ? '●' : ending ? '!' : '' }).catch(() => {});
    if (session || ending) await chrome.action.setBadgeBackgroundColor({ tabId, color: '#dc2626' }).catch(() => {});
  });
  changes = change.catch(() => {});
  return change;
}

// The browser-tab cameras set up in PhoneBox (Settings › General › Cameras), and whether their switch is on.
// The saved port is asked first; when PhoneBox isn't there, the usual ones are, and the one that answers is saved.
async function list() {
  const saved = await port();
  const there = await probe(saved);
  if (there) return there;
  const others = NEARBY_PORTS.filter((p) => p !== saved);
  const answers = await Promise.all(others.map(probe));
  const i = answers.findIndex(Boolean);
  if (i < 0) return { problem: 'noAgent' };
  await chrome.storage.local.set({ port: others[i] });
  return answers[i];
}

// What PhoneBox answers on this port, or null when nothing, or another program, does.
async function probe(port) {
  try {
    const r = await fetch(`http://127.0.0.1:${port}/api/camera/tabs`, {
      cache: 'no-store', credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(PROBE_MS),
    });
    const answer = r.ok ? await r.json() : null;
    return typeof answer?.on === 'boolean' && Array.isArray(answer.tabs) ? answer : null;
  } catch (_) {
    return null;
  }
}

// How big the largest playing (or ready) video in a frame is; run in each frame of the tab.
function measure() {
  let best = 0;
  for (const v of document.querySelectorAll('video')) {
    if (v.readyState < 2 || !v.videoWidth) continue;
    const r = v.getBoundingClientRect();
    const area = Math.max(1, r.width * r.height) * (v.paused ? 1 : 4);
    if (area > best) best = area;
  }
  return best;
}

async function start(tabId, camera, fps) {
  let found;
  try {
    found = await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, func: measure });
  } catch (_) {
    return { problem: 'noAccess' };
  }
  const best = found.filter((f) => f.result > 0).sort((a, b) => b.result - a.result)[0];
  if (!best) return { problem: 'noVideo' };
  const old = (await sessions())[tabId];
  if (old) await chrome.tabs.sendMessage(tabId, { cmd: 'stop' }, { frameId: old.frameId }).catch(() => {});
  await chrome.scripting.executeScript({ target: { tabId, frameIds: [best.frameId] }, files: ['grab.js'] });
  await chrome.tabs.sendMessage(tabId, { cmd: 'start', camera, fps }, { frameId: best.frameId });
  await keep(tabId, { camera, frameId: best.frameId });
  return { ok: true };
}

async function stop(tabId) {
  const s = (await sessions())[tabId];
  if (s) await chrome.tabs.sendMessage(tabId, { cmd: 'stop' }, { frameId: s.frameId }).catch(() => {});
  await keep(tabId, null);
  return { ok: true };
}

// The answer waits until the page's next picture is due (`rest` ms from now), or a second when none is wanted: it paces the
// page, whose own timers the browser slows down in a background tab.
async function paced(camera, data, rest) {
  const began = performance.now();
  const answer = await send(camera, data);
  const wait = (answer.wanted ? Math.min(1000, Math.max(0, +rest || 0)) : 1000) - (performance.now() - began);
  if (wait > 0 && answer.problem !== 'missing' && answer.problem !== 'off') await new Promise((r) => setTimeout(r, wait));
  return answer;
}

// One picture (a JPEG as a data: URL), or none just to ask whether a Camera widget wants this camera now.
async function send(camera, data) {
  const body = data ? await (await fetch(data)).blob() : new Blob([]);
  try {
    const r = await fetch(await agent('/api/camera/tab?id=' + encodeURIComponent(camera)), {
      method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'image/jpeg' }, body,
    });
    if (r.status === 404) return { problem: 'missing' };
    if (r.status === 403) return { problem: 'off' };
    return { wanted: !!(await r.json().catch(() => ({}))).wanted };
  } catch (_) {
    return { problem: 'noAgent' };
  }
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  const run = async () => {
    switch (msg.cmd) {
      case 'list': return list();
      case 'state': return {
        session: (await sessions())[msg.tabId] || null, ending: (await endings())[msg.tabId] || '', port: await port(),
      };
      case 'port': await chrome.storage.local.set({ port: msg.port }); return { ok: true };
      case 'start': return start(msg.tabId, msg.camera, msg.fps);
      case 'stop': return stop(msg.tabId);
      case 'frame': return paced(msg.camera, msg.data, msg.rest);
      // the page's script gave up (the video was removed, or the site doesn't allow copying its picture)
      case 'ended': if (sender.tab) await keep(sender.tab.id, null, msg.reason); return { ok: true };
      default: return { problem: 'unknown' };
    }
  };
  run().then(reply, () => reply({ problem: 'unknown' }));
  return true; // the reply comes later
});

chrome.tabs.onRemoved.addListener((tabId) => { keep(tabId, null); });
// a page that loads again loses its script, and the sending stops with it (a site that only changes its address, like
// YouTube going to the next video, keeps it): ask the script, and forget the tab if it's gone
chrome.tabs.onUpdated.addListener(async (tabId, info) => {
  if (info.status !== 'complete') return;
  const s = (await sessions())[tabId];
  if (s) await chrome.tabs.sendMessage(tabId, { cmd: 'ping' }, { frameId: s.frameId }).catch(() => keep(tabId, null));
  else if ((await endings())[tabId]) await keep(tabId, null); // another page now: what ended on the old one is past
});
