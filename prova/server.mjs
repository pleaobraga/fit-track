/* global Buffer */
// Proof only: a local meeting point for the WebRTC handshake and the static test page.
// Rooms live in memory. The page posts its offer, the app reads it and posts its answer,
// the page reads the answer. Nothing else passes through here: the data goes peer to peer.
//
//   node prova/server.mjs            (listens on 0.0.0.0:8787)
//   adb reverse tcp:8787 tcp:8787    (so the app reaches it as http://localhost:8787)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT ?? 8787);
const rooms = new Map(); // code -> { offer?: string, answer?: string, at: number }
const log = (...args) => console.log(new Date().toISOString().slice(11, 23), ...args);

function send(res, status, body, type = 'application/json') {
  res.writeHead(status, {
    'Content-Type': type,
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (req.method === 'OPTIONS') return send(res, 204, '');
  if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
    return send(res, 200, await readFile(join(HERE, 'page.html')), 'text/html; charset=utf-8');
  }
  const match = url.pathname.match(/^\/room\/([A-Z0-9]{4,8})\/(offer|answer|log)$/);
  if (!match) return send(res, 404, '{"error":"not found"}');
  const [, code, part] = match;
  if (req.method === 'POST') {
    const body = await readBody(req);
    if (part === 'log') {
      log(`[${code}] app:`, body.slice(0, 4000));
      return send(res, 204, '');
    }
    const room = rooms.get(code) ?? { at: Date.now() };
    room[part] = body;
    rooms.set(code, room);
    log(`[${code}] ${part} received, ${body.length} bytes`);
    return send(res, 204, '');
  }
  if (req.method === 'GET') {
    const value = rooms.get(code)?.[part];
    if (!value) return send(res, 404, '{"error":"not yet"}');
    log(`[${code}] ${part} read`);
    return send(res, 200, value);
  }
  return send(res, 405, '{"error":"method"}');
}).listen(PORT, '0.0.0.0', () => log(`meeting point on :${PORT}`));

// Rooms older than 10 minutes are forgotten.
setInterval(() => {
  for (const [code, room] of rooms) if (Date.now() - room.at > 600_000) rooms.delete(code);
}, 60_000);
