// Proof only: opens the test page in a headless Chromium on this computer and reports what it
// shows. Prints the room code as soon as there is one, then the result (or the log on timeout).
//   node prova/run-page.mjs [seconds]
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const WAIT = Number(process.argv[2] ?? 180) * 1000;
const cache = join(homedir(), '.cache/ms-playwright');
const shell = readdirSync(cache)
  .filter((d) => d.startsWith('chromium_headless_shell-'))
  .sort()
  .pop();
const bin = join(cache, shell, 'chrome-headless-shell-linux64', 'chrome-headless-shell');
const port = 9333;
const chrome = spawn(
  bin,
  [`--remote-debugging-port=${port}`, '--no-sandbox', '--headless', 'about:blank'],
  {
    stdio: 'ignore',
  },
);
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

let target;
for (let i = 0; i < 50 && !target; i++) {
  await sleep(200);
  try {
    target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(
      (t) => t.type === 'page',
    );
  } catch {}
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((ok) => ws.addEventListener('open', ok));
let id = 0;
const pending = new Map();
ws.addEventListener('message', (e) => {
  const msg = JSON.parse(e.data);
  if (msg.id && pending.has(msg.id)) pending.get(msg.id)(msg.result);
});
const send = (method, params = {}) =>
  new Promise((ok) => {
    pending.set(++id, ok);
    ws.send(JSON.stringify({ id, method, params }));
  });
const evaluate = async (expression) =>
  (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result
    .value;

await send('Page.navigate', { url: 'http://localhost:8787/' });
let code;
for (let i = 0; i < 50 && !code; i++) {
  await sleep(200);
  code = await evaluate('window.prova && window.prova.code');
}
console.log(`CODE ${code}`);
console.log(`LINK ${await evaluate('window.prova.link')}`);
const t0 = Date.now();
let done = false;
while (Date.now() - t0 < WAIT && !done) {
  await sleep(1000);
  done = await evaluate('window.prova.done');
}
console.log(done ? 'DONE' : 'TIMEOUT');
console.log(await evaluate('document.getElementById("log").textContent'));
if (done) console.log('RESULT ' + JSON.stringify(await evaluate('window.prova.result'), null, 2));
ws.close();
chrome.kill();
process.exit(0);
