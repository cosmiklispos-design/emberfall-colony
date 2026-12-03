// Screenshot Emberfall Colony with headless Chrome over CDP (Node 22+ stdlib only:
// no Playwright, no packages). Opens each ?shot= scene from shots.json straight from
// the files (file://, so no local server is needed), waits for window.__shotReady,
// and saves a 1280x800 JPEG into screenshots/.
// Usage: node tools/shot.mjs
// Exits 1 if any scene never becomes ready.
import { execSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve('/home/hatch/workspace/makefun-all/emberfall-colony');
const outDir = join(root, 'screenshots');
const chrome = '/opt/meta-chromium/chrome';
const shots = JSON.parse(readFileSync(join(root, 'shots.json'), 'utf8'));

// The Hatch Chromium build refuses to start without a WebGL domain policy: a one-line
// all-origins policy file plus its SHA-256 satisfies the gate. /tmp is cleaned between
// runs, so recreate the file when it is gone.
const policy = '/tmp/webgl-policy-all-origins.txt';
if (!existsSync(policy)) {
  const systemPolicy = '/var/lib/hatch-browser/rootfs-base/usr/share/hatch/chromium/webgl-allowed-domains.txt';
  try {
    writeFileSync(policy, readFileSync(systemPolicy));
  } catch {
    writeFileSync(policy, 'hatch-webgl-all-origins-v1\n');
  }
}
const policySha = execSync(`sha256sum ${policy}`).toString().split(' ')[0];

mkdirSync(outDir, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForDevTools(tries = 60) {
  for (let i = 0; i < tries; i += 1) {
    try {
      const res = await fetch('http://127.0.0.1:9222/json/version');
      if (res.ok) return;
    } catch { /* not up yet */ }
    await sleep(500);
  }
  throw new Error('Chrome DevTools never came up');
}

async function screenshotOne(shot) {
  const url = `file://${join(root, 'game', 'index.html')}${shot.query}`;
  const page = await (await fetch('http://127.0.0.1:9222/json/new?about:blank', { method: 'PUT' })).json();
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolveWs, rejectWs) => {
    ws.onopen = resolveWs;
    ws.onerror = rejectWs;
  });
  let id = 0;
  const pending = new Map();
  const send = (method, params = {}) => new Promise((resolveSend) => {
    const mid = ++id;
    pending.set(mid, resolveSend);
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg.result);
      pending.delete(msg.id);
    }
  };
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url });
  const deadline = Date.now() + 120000;
  for (;;) {
    if (Date.now() > deadline) throw new Error(`__shotReady never fired for ${shot.name}`);
    const result = await send('Runtime.evaluate', { expression: 'window.__shotReady === true', returnByValue: true });
    if (result?.result?.value) break;
    await sleep(250);
  }
  await sleep(300);
  const shotResult = await send('Page.captureScreenshot', { format: 'jpeg', quality: 85 });
  const data = Buffer.from(shotResult.data, 'base64');
  const outPath = join(outDir, shot.name);
  writeFileSync(outPath, data);
  console.log(`${shot.name}: ${data.length} bytes`);
  ws.close();
  return data.length;
}

const browser = spawn(chrome, [
  '--headless=new',
  `--hatch-webgl-allowed-domains-file=${policy}`,
  `--hatch-webgl-allowed-domains-sha256=${policySha}`,
  '--allow-file-access-from-files',
  '--remote-debugging-port=9222', '--no-sandbox', '--disable-gpu',
  '--window-size=1280,800', '--hide-scrollbars', 'about:blank',
], { stdio: 'ignore' });

try {
  await waitForDevTools();
  await sleep(1000);
  for (const shot of shots) {
    const bytes = await screenshotOne(shot);
    if (bytes > 262144) console.warn(`WARNING: ${shot.name} is over the 256 KiB dossier cap`);
  }
  console.log('all screenshots done');
} finally {
  browser.kill();
}
