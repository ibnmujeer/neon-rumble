import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, sep, extname } from 'node:path';
import { networkInterfaces } from 'node:os';
import { randomInt } from 'node:crypto';
import { isIPv4 } from 'node:net';
import { WebSocketServer, WebSocket } from 'ws';
import { isFighter } from './public/roster.js';
import { DEFAULT_STAGE, isStage } from './public/stages.js';
import { createMatch, forfeit, setTarget, step, snapshot, INPUT_MASK, PLAYER_COUNT, TICK } from './public/game.js';

const publicDir = fileURLToPath(new URL('./public', import.meta.url));
const port = Number(process.env.PORT || 3000);
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const rooms = new Map();
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp',
  '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };

function lanUrls() {
  const host = process.env.NEON_LAN_HOST;
  if (isIPv4(host ?? '')) return [{ name: 'Wi-Fi', url: `http://${host}:${server.address().port}` }];
  let interfaces;
  try { interfaces = networkInterfaces(); } catch { return []; }
  const adapters = Object.entries(interfaces).flatMap(([name, entries]) =>
    entries.filter(({ address, family, internal }) => family === 'IPv4' && !internal && !address.startsWith('169.254.'))
      .map(({ address }) => ({ name, url: `http://${address}:${server.address().port}` })));
  return adapters.sort((a, b) => Number(/wi-?fi|wireless|wlan/i.test(b.name)) - Number(/wi-?fi|wireless|wlan/i.test(a.name)));
}

const server = createServer(async (request, response) => {
  response.setHeader('X-Content-Type-Options', 'nosniff');
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  try {
    const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const file = resolve(publicDir, `.${path === '/' ? '/index.html' : path}`);
    const type = types[extname(file)];
    if (!file.startsWith(`${publicDir}${sep}`) || !type) {
      response.writeHead(404).end();
      return;
    }
    const info = await stat(file);
    if (!info.isFile()) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { 'Content-Type': type, 'Content-Length': info.size, 'Cache-Control': 'no-cache' });
    if (request.method === 'HEAD') response.end();
    else createReadStream(file).on('error', () => response.destroy()).pipe(response);
  } catch {
    response.writeHead(404).end();
  }
});

const sockets = new WebSocketServer({ noServer: true, maxPayload: 1024 });
server.on('upgrade', (request, socket, head) => {
  if (request.url !== '/play' || request.headers.origin !== `http://${request.headers.host}` || sockets.clients.size >= 48) {
    socket.destroy();
    return;
  }
  sockets.handleUpgrade(request, socket, head, client => sockets.emit('connection', client));
});

function send(client, message) {
  if (client.readyState === WebSocket.OPEN) client.send(JSON.stringify(message));
}

function broadcast(room, message) {
  const payload = JSON.stringify(message);
  for (const client of room.players) {
    if (client?.readyState === WebSocket.OPEN && client.bufferedAmount < 64 * 1024) client.send(payload);
  }
}

function codeForRoom() {
  let code;
  do {
    code = Array.from({ length: 5 }, () => alphabet[randomInt(alphabet.length)]).join('');
  } while (rooms.has(code));
  return code;
}

function start(room) {
  room.match = createMatch(null, room.picks, room.stage);
  room.inputs.fill(0);
  room.pending.fill(0);
  room.rematch.clear();
  room.players.forEach((client, slot) => send(client, { type: 'start', slot, portrait: room.portrait, state: snapshot(room.match) }));
}

function lobby(room) {
  const slots = room.players.map((peer, slot) => peer ? { fighter: room.picks[slot], portrait: room.portrait[slot] } : null);
  broadcast(room, { type: 'lobby', slots, stage: room.stage, host: room.players.indexOf(room.host) });
}

function enterLobby(room, client, slot, showInvite) {
  send(client, { type: 'room', code: room.code, addresses: lanUrls(), slot, showInvite, stage: room.stage, host: room.players.indexOf(room.host) });
}

function startIfReady(room) {
  if (room.players.every(Boolean) && room.picks.every(Boolean) && !room.portrait.some(Boolean)) start(room);
  else lobby(room);
}

function rematchStatus(room) {
  const ready = room.players.flatMap((peer, slot) => peer && room.rematch.has(peer) ? [slot] : []);
  broadcast(room, { type: 'ready', ready, joined: room.players.filter(Boolean).length });
}

function isPaused(room) {
  return room.portrait.some((portrait, slot) => portrait && room.match.fighters[slot].health > 0);
}

function leave(client) {
  const room = client.room;
  if (!room) return;
  const slot = room.players.indexOf(client);
  client.room = null;
  room.players[slot] = room.picks[slot] = null;
  room.portrait[slot] = false;
  room.inputs[slot] = room.pending[slot] = 0;
  room.rematch.delete(client);
  if (room.host === client) room.host = room.players.find(Boolean);
  if (!room.players.some(Boolean)) {
    rooms.delete(room.code);
    return;
  }
  if (!room.match) return lobby(room);
  forfeit(room.match, slot);
  broadcast(room, { type: 'orientation', portrait: room.portrait });
  broadcast(room, { type: 'state', state: snapshot(room.match) });
  if (room.match.phase === 'result') rematchStatus(room);
}

sockets.on('connection', client => {
  client.alive = true;
  client.on('error', () => leave(client));
  client.on('pong', () => { client.alive = true; });
  client.on('close', () => leave(client));
  client.on('message', (raw, binary) => {
    if (binary) return;
    let message;
    try { message = JSON.parse(raw); } catch { return; }
    if (!message || typeof message !== 'object') return;
    const room = client.room;
    if (message.type === 'host' && !room) {
      const code = codeForRoom();
      const slots = value => Array(PLAYER_COUNT).fill(value);
      client.room = { code, host: client, stage: DEFAULT_STAGE, players: slots(null), picks: slots(null), portrait: slots(false),
        inputs: slots(0), pending: slots(0), rematch: new Set(), match: null };
      client.room.players[0] = client;
      rooms.set(code, client.room);
      enterLobby(client.room, client, 0, true);
      lobby(client.room);
    } else if (message.type === 'join' && !room) {
      const target = typeof message.code === 'string' ? rooms.get(message.code.toUpperCase()) : null;
      const slot = target?.players.indexOf(null) ?? -1;
      if (slot < 0 || target.match) {
        send(client, { type: 'error', message: 'This room is unavailable. Check the code or ask your friend to host again.' });
        return;
      }
      client.room = target;
      target.players[slot] = client;
      enterLobby(target, client, slot, false);
      lobby(target);
    } else if (message.type === 'stage' && room && room.host === client && !room.match && isStage(message.stage)) {
      room.stage = message.stage;
      lobby(room);
    } else if (message.type === 'pick' && room && !room.match && isFighter(message.fighter)) {
      const slot = room.players.indexOf(client);
      if (room.picks[slot] !== null || room.portrait[slot]) return;
      room.picks[slot] = message.fighter;
      startIfReady(room);
    } else if (message.type === 'orientation' && room && typeof message.portrait === 'boolean') {
      const slot = room.players.indexOf(client);
      if (room.portrait[slot] === message.portrait) return;
      room.portrait[slot] = message.portrait;
      if (!room.match) return startIfReady(room);
      if (room.match.fighters[slot].health > 0) {
        room.inputs.fill(0);
        room.pending.fill(0);
        room.match.held.fill(0);
        room.match.buffered.fill(0);
        room.match.bufferTime.fill(0);
      }
      broadcast(room, { type: 'orientation', portrait: room.portrait });
    } else if (message.type === 'input' && room?.match && !isPaused(room) && Number.isInteger(message.mask) && message.mask >= 0 && message.mask <= INPUT_MASK) {
      const slot = room.players.indexOf(client);
      room.pending[slot] |= message.mask & ~room.inputs[slot];
      room.inputs[slot] = message.mask;
    } else if (message.type === 'target' && room?.match) {
      setTarget(room.match, room.players.indexOf(client), message.slot);
    } else if (message.type === 'rematch' && room?.match?.phase === 'result' && room.players.every(Boolean)) {
      room.rematch.add(client);
      if (room.rematch.size === PLAYER_COUNT) start(room);
      else rematchStatus(room);
    } else if (message.type === 'reopen' && room?.match?.phase === 'result' && room.players.includes(null)) {
      room.match = null;
      room.rematch.clear();
      room.picks.fill(null);
      room.portrait.fill(false);
      room.players.forEach((peer, slot) => { if (peer) enterLobby(room, peer, slot, peer === client); });
      lobby(room);
    } else if (message.type === 'leave') {
      leave(client);
    }
  });
});

let previous = performance.now();
let remainder = 0;
setInterval(() => {
  const now = performance.now();
  remainder += Math.min(100, now - previous);
  previous = now;
  while (remainder >= TICK) {
    remainder -= TICK;
    for (const room of rooms.values()) {
      const match = room.match;
      if (!match || match.phase === 'result' || isPaused(room)) continue;
      const phase = match.phase;
      step(match, ...room.inputs.map((mask, slot) => mask | room.pending[slot]));
      room.pending.fill(0);
      if (match.frame % 2 === 0 || phase !== match.phase) broadcast(room, { type: 'state', state: snapshot(match) });
      if (phase !== match.phase && match.phase === 'result') rematchStatus(room);
    }
  }
}, 8).unref();

setInterval(() => {
  for (const client of sockets.clients) {
    if (!client.alive) client.terminate();
    else {
      client.alive = false;
      client.ping();
    }
  }
}, 12000).unref();

server.on('error', error => {
  if (error.code === 'EADDRINUSE') console.error(`Port ${port} is busy. Set PORT to a free port and run npm start again.`);
  else console.error(error.message);
  process.exitCode = 1;
});

server.listen(port, '0.0.0.0', () => {
  console.log(`Neon Rumble\nLocal: http://localhost:${server.address().port}`);
  for (const address of lanUrls()) console.log(`${address.name}: ${address.url}`);
});
