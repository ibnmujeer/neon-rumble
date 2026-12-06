import { createMatch, setTarget, step, INPUT, MAX_HEALTH, DEFAULT_FIGHTERS, PLAYER_COUNT, SLOT_COLORS, ROUND_SECONDS, TICK } from './game.js';
import { createRenderer } from './graphics.js';
import { FIGHTER_IDS, ROSTER, portraitPath } from './roster.js';
import { TECHNIQUES } from './techniques.js';
import { DEFAULT_STAGE, isStage, STAGES } from './stages.js';
import { qrcode } from './vendor/qrcode/qrcode.js';

const $ = id => document.getElementById(id);
const arena = $('arena');
const overlay = $('overlay');
const panels = Array.from(document.querySelectorAll('[data-panel]'));
const renderer = createRenderer($('battlefield'));
const difficultyButtons = Array.from(document.querySelectorAll('[data-difficulty]'));
const players = DEFAULT_FIGHTERS.map((_, slot) => {
  const card = $('fighter-hud').content.firstElementChild.cloneNode(true);
  const find = selector => card.querySelector(selector);
  card.dataset.slot = slot;
  card.style.setProperty('--accent', SLOT_COLORS[slot]);
  card.addEventListener('click', () => chooseTarget(slot));
  $('scoreboard').append(card);
  return { card, health: find('.health i'), meter: find('.meter i'), technique: find('.technique-meter i'),
    rounds: find('.rounds').children, name: find('.fighter-label b'), label: find('.player-number'), portrait: find('.portrait') };
});
const lobbyCards = players.map((_, slot) => {
  const item = document.createElement('li');
  const label = document.createElement('b');
  const status = document.createElement('span');
  item.style.setProperty('--slot-color', SLOT_COLORS[slot]);
  item.append(label, status);
  $('lobby-slots').append(item);
  return { label, status };
});
const buttons = {
  KeyA: INPUT.left, ArrowLeft: INPUT.left, KeyD: INPUT.right, ArrowRight: INPUT.right,
  KeyW: INPUT.jump, ArrowUp: INPUT.jump, KeyS: INPUT.down, ArrowDown: INPUT.down,
  KeyJ: INPUT.punch, KeyK: INPUT.kick, KeyL: INPUT.guard, KeyI: INPUT.special,
  KeyH: INPUT.rush, KeyU: INPUT.uppercut, KeyO: INPUT.technique,
};

const tones = {
  click: [300, 510, .07, 'triangle', .05],
  fight: [190, 470, .26, 'triangle', .12],
  punch: [180, 92, .09, 'triangle', .05],
  kick: [140, 52, .14, 'triangle', .07],
  sweep: [170, 66, .15, 'triangle', .07],
  airKick: [210, 68, .15, 'triangle', .07],
  uppercut: [180, 390, .13, 'triangle', .08],
  rush: [250, 80, .18, 'triangle', .07],
  specialDash: [610, 95, .25, 'sawtooth', .055],
  specialBurst: [220, 45, .34, 'triangle', .13],
  hit: [118, 38, .17, 'sawtooth', .095],
  block: [900, 330, .13, 'triangle', .07],
  jump: [160, 250, .11, 'triangle', .045],
  charge: [110, 440, .26, 'sine', .12],
  release: [540, 125, .24, 'sawtooth', .06],
  techniqueCharge: [165, 660, .27, 'triangle', .09],
  techniqueLock: [120, 300, .20, 'triangle', .12],
  technique: [410, 47, .24, 'sawtooth', .055],
  roundEnd: [245, 60, .52, 'triangle', .14],
};

let screen = 'menu';
let mode = null;
let difficulty = 'arcade';
let mySlot = 0;
let selected = 'ember';
let soloRoster = DEFAULT_FIGHTERS;
let soloStage = DEFAULT_STAGE;
let activeStage = DEFAULT_STAGE;
let hostSlot = null;
let locked = false;
let rematchSlots = PLAYER_COUNT;
let roomPortrait = [];
let state = null;
let socket = null;
let requestTimer = 0;
let requested = false;
let muted = false;
let audio;
let held = 0;
let pending = 0;
let lastSent = 0;
let localPortrait = false;
let remotePortrait = false;
let reportedPortrait = null;
let stickPointer = null;
let stickInput = 0;
let previousFrame = performance.now();
let clockRemainder = 0;
const heldKeys = new Set();
const touches = new Map();
const joystick = $('joystick');
const portraitPhone = matchMedia('(any-pointer: coarse) and (orientation: portrait) and (max-width: 700px)');
const inviteCode = new URLSearchParams(location.search).get('room');
const arenaChoice = $('arena-choice');
arenaChoice.replaceChildren(...Object.entries(STAGES).map(([id, stage]) => new Option(stage.name, id)));

const cards = FIGHTER_IDS.map(id => {
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'roster-card';
  card.dataset.fighter = id;
  card.style.setProperty('--fighter-color', ROSTER[id].color);
  const img = new Image();
  img.src = portraitPath(id);
  img.alt = '';
  const name = document.createElement('span');
  name.textContent = ROSTER[id].name;
  card.append(img, name);
  card.addEventListener('click', () => selectFighter(id));
  return card;
});
$('roster').append(...cards);

function selectFighter(id) {
  if (locked) return;
  selected = id;
  const profile = ROSTER[id];
  $('fighter-preview').src = portraitPath(id);
  $('fighter-style').textContent = profile.style;
  $('fighter-name').textContent = profile.name;
  $('fighter-art').textContent = profile.special;
  $('fighter-technique').textContent = TECHNIQUES[id].name;
  $('fighter-preview').parentElement.style.setProperty('--fighter-color', profile.color);
  for (const card of cards) card.setAttribute('aria-pressed', String(card.dataset.fighter === id));
}

function openSelect(matchMode, slot = 0) {
  mode = matchMode;
  mySlot = slot;
  locked = false;
  selectFighter(DEFAULT_FIGHTERS[slot]);
  setLocked(false);
  if (mode === 'solo') showStage(soloStage);
  updateArenaChoice();
  $('show-invite').hidden = $('lobby-slots').hidden = mode !== 'wifi';
  $('leave-selection').textContent = mode === 'wifi' ? 'Leave room' : 'Back to menu';
  message('roster-feedback', '');
  show('select');
}

function setLocked(value) {
  locked = value;
  for (const card of cards) card.disabled = value;
  $('lock-fighter').disabled = value;
  $('lock-fighter').textContent = value ? 'Fighter locked' : mode === 'wifi' ? 'Lock fighter' : 'Start fight';
}

function showStage(id) {
  activeStage = isStage(id) ? id : DEFAULT_STAGE;
  const stage = STAGES[activeStage];
  arena.style.setProperty('--stage-image', `url("${stage.image}")`);
  arenaChoice.value = activeStage;
  $('stage-name').textContent = stage.name.toUpperCase();
  $('battlefield').setAttribute('aria-label', `${stage.name} fighting arena`);
}

function updateArenaChoice() {
  arenaChoice.disabled = mode === 'wifi' && hostSlot !== mySlot;
  arenaChoice.title = arenaChoice.disabled ? 'The room host chooses the arena' : 'Choose arena';
}

function updateLobby({ slots, stage, host }) {
  hostSlot = host;
  showStage(stage);
  updateArenaChoice();
  const joined = slots.filter(Boolean).length;
  const ready = slots.filter(slot => slot?.fighter && !slot.portrait).length;
  message('invite-status', `${joined} / ${PLAYER_COUNT} joined · ${ready} ready`);
  slots.forEach((slot, index) => {
    lobbyCards[index].label.textContent = index === mySlot ? `P${index + 1} · YOU` : `P${index + 1}`;
    lobbyCards[index].status.textContent = !slot ? 'Open' : slot.portrait ? 'Rotate phone' : slot.fighter ? ROSTER[slot.fighter].name : 'Choosing';
  });
  setLocked(Boolean(slots[mySlot]?.fighter));
  message('roster-feedback', `${ready} / ${PLAYER_COUNT} ready${joined < PLAYER_COUNT ? ` · ${PLAYER_COUNT - joined} open` : ''}`);
}

function chooseTarget(slot) {
  const local = state?.fighters[mySlot];
  if (screen !== 'playing' || localPortrait || remotePortrait || !local?.health || slot === mySlot || !state.fighters[slot]?.health) return;
  const target = local.lock === slot ? null : slot;
  if (mode === 'solo') setTarget(state, mySlot, target);
  else if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'target', slot: target }));
}

function inviteUrl() {
  let address = $('lan-urls').value;
  if (!address) {
    const host = $('lan-ip').value.trim();
    const parts = host.split('.');
    if (parts.length !== 4 || parts.some(part => !/^\d{1,3}$/.test(part) || Number(part) > 255) || Number(parts[0]) === 127) return null;
    const port = location.port || '3000';
    address = `http://${host}:${port}`;
  }
  try {
    const url = new URL(address);
    url.searchParams.set('room', $('room-code').value);
    return url;
  } catch { return null; }
}

function updateInvite() {
  const url = inviteUrl();
  $('invite-qr').hidden = !url;
  $('copy').disabled = !url;
  if (!url) return;
  const code = qrcode(0, 'M');
  code.addData(url.href);
  code.make();
  $('invite-qr').src = code.createDataURL(5, 20);
}

function unlockAudio() {
  if (!audio && globalThis.AudioContext) audio = new AudioContext();
  if (audio?.state === 'suspended') audio.resume().catch(() => {});
}

function sound(event) {
  const tone = tones[event];
  if (muted || !tone || audio?.state !== 'running') return;
  const [start, end, length, wave, volume] = tone;
  const oscillator = audio.createOscillator();
  const envelope = audio.createGain();
  const now = audio.currentTime;
  oscillator.type = wave;
  oscillator.frequency.setValueAtTime(start, now);
  oscillator.frequency.exponentialRampToValueAtTime(end, now + length);
  envelope.gain.setValueAtTime(.001, now);
  envelope.gain.exponentialRampToValueAtTime(volume, now + .012);
  envelope.gain.exponentialRampToValueAtTime(.001, now + length);
  oscillator.connect(envelope).connect(audio.destination);
  oscillator.start(now);
  oscillator.stop(now + length);
}

function updateInput() {
  const next = screen === 'playing' && state?.fighters[mySlot]?.health > 0 && !localPortrait && !remotePortrait ? stickInput | [...heldKeys].reduce((mask, code) => mask | buttons[code], 0) |
    [...touches.values()].reduce((mask, element) => mask | (INPUT[element?.dataset.input] ?? 0), 0) : 0;
  pending |= next & ~held;
  held = next;
  if (mode === 'wifi' && socket?.readyState === WebSocket.OPEN && lastSent !== held) {
    socket.send(JSON.stringify({ type: 'input', mask: held }));
    lastSent = held;
  }
}

function releaseInput() {
  heldKeys.clear();
  for (const element of touches.values()) element?.classList.remove('active');
  touches.clear();
  stickPointer = null;
  stickInput = 0;
  joystick.style.setProperty('--stick-x', '0px');
  joystick.style.setProperty('--stick-y', '0px');
  joystick.classList.remove('active');
  updateInput();
  pending = 0;
}

function updateOrientation() {
  const selecting = screen === 'select';
  const playing = screen === 'playing';
  const usePortrait = portraitPhone.matches;
  const wasPortrait = localPortrait;
  localPortrait = usePortrait && (selecting || (playing && state?.fighters[mySlot]?.health > 0));
  if (localPortrait && !wasPortrait) releaseInput();
  if ((selecting || playing || screen === 'waiting') && mode === 'wifi' && socket?.readyState === WebSocket.OPEN && reportedPortrait !== usePortrait) {
    socket.send(JSON.stringify({ type: 'orientation', portrait: usePortrait }));
    reportedPortrait = usePortrait;
  }
  $('rotate-screen').hidden = !localPortrait;
  $('game-shell').inert = localPortrait;
  $('rotate-exit').textContent = mode === 'wifi' ? 'Leave room' : 'Back to menu';
  $('rotation-wait').hidden = screen !== 'playing' || !remotePortrait || localPortrait;
  if (localPortrait && !wasPortrait) $('rotate-exit').focus({ preventScroll: true });
  if (wasPortrait && !localPortrait && screen === 'select') $('roster').querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
}

function updateRemoteOrientation() {
  const waiting = Boolean(state && roomPortrait.some((portrait, slot) => portrait && slot !== mySlot && state.fighters[slot]?.health > 0));
  const startedWaiting = waiting && !remotePortrait;
  remotePortrait = waiting;
  if (startedWaiting) releaseInput();
  updateOrientation();
}

function show(next, focus = true) {
  screen = next;
  if (next !== 'playing') releaseInput();
  arena.dataset.screen = next;
  overlay.hidden = next === 'playing';
  $('touch').hidden = next !== 'playing';
  $('match-options').hidden = next !== 'playing';
  $('match-menu').textContent = mode === 'wifi' ? 'Leave match' : 'Pause';
  const visible = panels.find(panel => panel.dataset.panel === next);
  for (const panel of panels) panel.hidden = panel !== visible;
  if (focus && visible) (visible.querySelector('button:not(:disabled)') ?? visible.querySelector('input'))?.focus({ preventScroll: true });
  if (next === 'playing' && overlay.contains(document.activeElement)) document.activeElement.blur();
  updateOrientation();
  updateHud();
}

function message(id, value) {
  const target = $(id);
  if (target.textContent !== value) target.textContent = value;
  target.hidden = !value;
}

function updateHud() {
  const fought = state?.phase === 'fight';
  const elapsedFight = fought ? ROUND_SECONDS * 60 - state.time : 0;
  const timer = String(state ? Math.ceil(state.time / 60) : ROUND_SECONDS).padStart(2, '0');
  if ($('clock').textContent !== timer) $('clock').textContent = timer;
  const round = `ROUND ${state?.round ?? 1}`;
  if ($('round').textContent !== round) $('round').textContent = round;
  const local = state?.fighters[mySlot];
  players.forEach((player, index) => {
    const fighter = state?.fighters[index];
    const id = fighter?.id ?? DEFAULT_FIGHTERS[index];
    if (player.portrait.dataset.fighter !== id) {
      const profile = ROSTER[id];
      player.portrait.dataset.fighter = id;
      player.portrait.src = portraitPath(id);
      player.name.textContent = profile.name.toUpperCase();
      player.card.style.setProperty('--shade', profile.suit);
    }
    const own = Boolean(state && mySlot === index);
    const lockedTarget = local?.lock === index;
    const aimed = local?.target === index;
    const out = fighter?.health === 0;
    const badge = own ? 'YOU' : fighter?.departed ? 'LEFT' : out ? 'KO' : mode === 'solo' ? `P${index + 1} CPU` : `P${index + 1}`;
    if (player.label.textContent !== badge) player.label.textContent = badge;
    player.card.disabled = screen !== 'playing' || own || out || !local?.health || state.phase === 'outro';
    player.card.classList.toggle('own', own);
    player.card.classList.toggle('aimed', aimed);
    player.card.classList.toggle('out', out);
    player.card.setAttribute('aria-pressed', String(lockedTarget));
    player.card.setAttribute('aria-label', `${badge} ${ROSTER[id].name}${aimed ? (lockedTarget ? ', locked target' : ', current target') : ''}`);
    player.health.style.transform = `scaleX(${(fighter?.health ?? MAX_HEALTH) / MAX_HEALTH})`;
    player.meter.style.transform = `scaleX(${(fighter?.meter ?? 40) / 100})`;
    player.meter.classList.toggle('full', fighter?.meter === 100);
    player.technique.style.transform = `scaleX(${(fighter?.techniqueMeter ?? 0) / 100})`;
    player.technique.classList.toggle('full', fighter?.techniqueMeter === 100);
    for (let pip = 0; pip < player.rounds.length; pip++) player.rounds[pip].classList.toggle('won', (state?.wins[index] ?? 0) > pip);
  });
  $('touch').hidden = screen !== 'playing' || local?.health === 0;
  $('touch-art').classList.toggle('charged', local?.meter === 100);
  $('touch-technique').classList.toggle('charged', local?.techniqueMeter === 100);
  message('spectating', screen === 'playing' && fought && local?.health === 0 ? 'KNOCKED OUT · SPECTATING' : '');
  const cinematic = screen === 'playing' ? state?.cinematic : null;
  const technique = screen === 'playing' && state?.phase === 'fight' ? state.events.findLast(event =>
    event.kind === 'techniqueCharge' && state.fighters[event.owner].attack === 'technique') : null;
  const techniqueOwner = cinematic?.strikes?.[0]?.slot ?? technique?.owner;
  const techniqueName = cinematic?.strikes?.length > 1 ? 'TECHNIQUE CLASH' :
    techniqueOwner === undefined ? '' : TECHNIQUES[state.fighters[techniqueOwner].id].name;
  arena.classList.toggle('technique-cinematic', Boolean(cinematic));
  message('technique-callout', techniqueName);
  const latestCombo = screen === 'playing' && state?.phase === 'fight' ? state.events.findLast(event => event.combo > 1) : null;
  message('combo', latestCombo ? `${latestCombo.combo} HIT COMBO` : '');
  if (latestCombo) $('combo').dataset.side = latestCombo.owner % 2;
  let announcement = '';
  if (screen === 'playing') {
    if (state?.phase === 'intro') announcement = round;
    else if (fought && elapsedFight < 28) announcement = 'FIGHT!';
    else if (state?.phase === 'outro') announcement = state.winner === null ? 'ROUND DRAW' : `P${state.winner + 1} WINS THE ROUND`;
  }
  message('announcement', announcement);
}

function closeConnection() {
  clearTimeout(requestTimer);
  requested = false;
  if (socket) {
    const previous = socket;
    socket = null;
    previous.close();
  }
  lastSent = 0;
  reportedPortrait = null;
  remotePortrait = false;
  roomPortrait = [];
  $('host').disabled = false;
  $('join-form').querySelector('button').disabled = false;
}

function returnHome() {
  releaseInput();
  closeConnection();
  state = null;
  mode = null;
  hostSlot = null;
  showStage(DEFAULT_STAGE);
  renderer.reset();
  show('menu');
}

function startMatch(match, matchMode, slot, portrait = []) {
  releaseInput();
  state = match;
  showStage(match.stage);
  mode = matchMode;
  mySlot = slot;
  roomPortrait = portrait;
  updateRemoteOrientation();
  clockRemainder = 0;
  renderer.reset();
  show('playing');
}

function showResult() {
  const scores = state.wins.map((wins, index) => `P${index + 1} ${wins}`).join(' · ');
  if (state.winner === null) {
    $('result-title').textContent = 'Draw';
    $('result-text').textContent = scores;
  } else {
    $('result-title').textContent = state.winner === mySlot ? 'You win!' : 'You lose';
    const winner = `P${state.winner + 1} ${ROSTER[state.fighters[state.winner].id].name}`;
    $('result-text').textContent = state.verdict === 'FORFEIT' ? `${winner} wins by forfeit.` : `${winner} wins. ${scores}`;
  }
  $('rematch').hidden = false;
  updateRematch([], state.fighters.filter(fighter => !fighter.departed).length);
  show('result');
}

function updateRematch(ready, joined) {
  rematchSlots = joined;
  const waiting = ready.includes(mySlot);
  $('rematch').disabled = waiting && joined === PLAYER_COUNT;
  $('rematch').textContent = joined < PLAYER_COUNT ? 'Invite replacements' : waiting ? `Ready · ${ready.length}/${PLAYER_COUNT}` :
    ready.length ? `Rematch · ${ready.length}/${PLAYER_COUNT} ready` : 'Rematch';
}

function connectionEnded(detail) {
  const wasInGame = mode === 'wifi' || screen === 'waiting';
  closeConnection();
  if (!wasInGame) {
    message('wifi-feedback', detail);
    return;
  }
  $('result-title').textContent = 'Match disconnected';
  $('result-text').textContent = detail;
  $('rematch').hidden = true;
  show('result');
}

function receive(messageData) {
  const data = JSON.parse(messageData);
  if (data.type === 'room') {
    clearTimeout(requestTimer);
    requested = false;
    state = null;
    hostSlot = data.host;
    showStage(data.stage);
    remotePortrait = false;
    roomPortrait = [];
    reportedPortrait = null;
    renderer.reset();
    $('room-code').value = data.code;
    const urls = data.addresses;
    $('lan-urls').replaceChildren(...urls.map(({ url }) => new Option(url, url)));
    $('lan-urls').hidden = !urls.length;
    $('ip-field').hidden = Boolean(urls.length);
    message('copy-feedback', urls.length ? '' : 'Enter this phone’s IP from its Wi-Fi settings.');
    updateInvite();
    openSelect('wifi', data.slot);
    if (data.showInvite) show('waiting');
  } else if (data.type === 'lobby') {
    updateLobby(data);
  } else if (data.type === 'start') {
    clearTimeout(requestTimer);
    requested = false;
    startMatch(data.state, 'wifi', data.slot, data.portrait);
  } else if (data.type === 'orientation') {
    roomPortrait = data.portrait;
    updateRemoteOrientation();
  } else if (data.type === 'state' && mode === 'wifi') {
    const hadHealth = state?.fighters[mySlot]?.health > 0;
    state = data.state;
    if (hadHealth && !state.fighters[mySlot].health) releaseInput();
    updateRemoteOrientation();
    if (state.phase === 'result' && screen === 'playing') showResult();
  } else if (data.type === 'error') {
    closeConnection();
    message('wifi-feedback', data.message);
  } else if (data.type === 'ready') {
    updateRematch(data.ready, data.joined);
  }
}

function connect(request) {
  if (requested) return;
  requested = true;
  $('host').disabled = true;
  $('join-form').querySelector('button').disabled = true;
  message('wifi-feedback', 'Connecting…');
  const channel = new WebSocket(`${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/play`);
  socket = channel;
  requestTimer = setTimeout(() => connectionEnded('Could not reach the match server. Open the game from the host’s address.'), 6000);
  channel.addEventListener('open', () => {
    if (channel === socket) channel.send(JSON.stringify(request));
  });
  channel.addEventListener('message', event => {
    if (channel === socket) receive(event.data);
  });
  channel.addEventListener('close', () => {
    if (channel === socket) connectionEnded('Lost connection to the host. Check the Wi-Fi connection and try again.');
  });
}

async function copyInvite() {
  const url = inviteUrl();
  if (!url) return;
  const code = $('room-code').value;
  const text = `Join Neon Rumble on our Wi-Fi at ${url.href} (room ${code})`;
  try {
    if (navigator.clipboard?.writeText && isSecureContext) await navigator.clipboard.writeText(text);
    else {
      const field = document.createElement('textarea');
      field.className = 'sr-only';
      field.value = text;
      $('copy').after(field);
      field.select();
      const copied = document.execCommand('copy');
      field.remove();
      $('copy').focus();
      if (!copied) throw new Error('Clipboard unavailable');
    }
    message('copy-feedback', 'Invite copied.');
  } catch {
    message('copy-feedback', `Share ${url.origin} and room ${code}.`);
  }
}

function pauseOrLeave() {
  if (mode === 'wifi') returnHome();
  else show('pause');
}

$('single').addEventListener('click', () => show('solo'));
$('wifi').addEventListener('click', () => {
  message('wifi-feedback', '');
  show('wifi');
});
$('help').addEventListener('click', () => show('help'));
$('host').addEventListener('click', () => connect({ type: 'host' }));
$('copy').addEventListener('click', copyInvite);
$('invite-continue').addEventListener('click', () => show('select'));
$('show-invite').addEventListener('click', () => show('waiting'));
$('lan-urls').addEventListener('change', updateInvite);
$('lan-ip').addEventListener('input', updateInvite);
$('start-solo').addEventListener('click', () => openSelect('solo'));
arenaChoice.addEventListener('change', () => {
  const stage = arenaChoice.value;
  if (mode === 'solo') {
    soloStage = stage;
    showStage(stage);
  } else if (hostSlot === mySlot && socket?.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify({ type: 'stage', stage }));
  }
});
$('lock-fighter').addEventListener('click', () => {
  if (localPortrait) return;
  if (mode === 'solo') {
    const rivals = FIGHTER_IDS.filter(id => id !== selected);
    const opponents = Array.from({ length: PLAYER_COUNT - 1 }, () => rivals.splice(Math.floor(Math.random() * rivals.length), 1)[0]);
    soloRoster = [selected, ...opponents];
    startMatch(createMatch(difficulty, soloRoster, soloStage), 'solo', 0);
  } else if (socket?.readyState === WebSocket.OPEN && !locked) {
    setLocked(true);
    socket.send(JSON.stringify({ type: 'pick', fighter: selected }));
  }
});
$('resume').addEventListener('click', () => show('playing'));
$('rotate-exit').addEventListener('click', returnHome);
portraitPhone.addEventListener('change', updateOrientation);
$('match-menu').addEventListener('click', pauseOrLeave);
for (const button of document.querySelectorAll('.home')) button.addEventListener('click', returnHome);
for (const button of difficultyButtons) button.addEventListener('click', () => {
  difficulty = button.dataset.difficulty;
  for (const option of difficultyButtons) option.setAttribute('aria-pressed', String(option === button));
});
$('join-form').addEventListener('submit', event => {
  event.preventDefault();
  const code = $('room-input').value.trim().toUpperCase();
  if (!/^[A-HJ-NP-Z2-9]{5}$/.test(code)) {
    message('wifi-feedback', 'Enter the five-character room code shown by the host.');
    return;
  }
  connect({ type: 'join', code });
});
$('room-input').addEventListener('input', event => { event.target.value = event.target.value.toUpperCase(); });
$('rematch').addEventListener('click', () => {
  if (mode === 'solo') startMatch(createMatch(difficulty, soloRoster, soloStage), 'solo', 0);
  else if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: rematchSlots < PLAYER_COUNT ? 'reopen' : 'rematch' }));
});
$('sound').addEventListener('click', () => {
  muted = !muted;
  const label = muted ? 'Unmute sound' : 'Mute sound';
  $('sound').setAttribute('aria-label', label);
  $('sound').setAttribute('aria-pressed', String(muted));
  $('sound').title = label;
  const icon = muted ? 'M11 5 6 9H3v6h3l5 4V5Zm4 4 6 6m0-6-6 6' : 'M11 5 6 9H3v6h3l5 4V5Zm4 4a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12';
  $('sound').querySelector('path').setAttribute('d', icon);
});
if (!document.fullscreenEnabled) $('fullscreen').hidden = true;
$('fullscreen').addEventListener('click', () => {
  const operation = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  operation.catch(() => {});
});
document.addEventListener('fullscreenchange', () => {
  const label = document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen';
  $('fullscreen').setAttribute('aria-label', label);
  $('fullscreen').title = label;
});
document.addEventListener('click', event => {
  if (event.target.closest('button')) {
    unlockAudio();
    sound('click');
  }
});

document.addEventListener('keydown', event => {
  if (localPortrait || remotePortrait) return;
  if (event.code === 'Escape' && mode === 'solo') {
    if (screen === 'playing') show('pause');
    else if (screen === 'pause') show('playing');
    return;
  }
  if (screen !== 'playing' || event.altKey || event.ctrlKey || event.metaKey) return;
  const target = /^Digit([1-4])$/.exec(event.code);
  if (target && !event.repeat) chooseTarget(Number(target[1]) - 1);
  if (!buttons[event.code]) return;
  event.preventDefault();
  heldKeys.add(event.code);
  updateInput();
});
document.addEventListener('keyup', event => {
  if (heldKeys.delete(event.code)) updateInput();
});
window.addEventListener('blur', releaseInput);
document.addEventListener('visibilitychange', () => { if (document.hidden) releaseInput(); });

for (const button of document.querySelectorAll('[data-input]')) {
  button.addEventListener('pointerdown', event => {
    if (screen !== 'playing' || !state?.fighters[mySlot]?.health || localPortrait || remotePortrait) return;
    event.preventDefault();
    unlockAudio();
    button.setPointerCapture(event.pointerId);
    touches.set(event.pointerId, button);
    button.classList.add('active');
    updateInput();
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    button.addEventListener(type, event => {
      const previous = touches.get(event.pointerId);
      if (!touches.delete(event.pointerId)) return;
      if (![...touches.values()].includes(previous)) previous?.classList.remove('active');
      updateInput();
    });
  }
}

function moveStick(event) {
  if (stickPointer !== event.pointerId) return;
  const bounds = joystick.getBoundingClientRect();
  const radius = bounds.width * .37;
  const x = (event.clientX - bounds.x - bounds.width / 2) / radius;
  const y = (event.clientY - bounds.y - bounds.height / 2) / radius;
  const distance = Math.hypot(x, y);
  const limit = Math.max(1, distance);
  joystick.style.setProperty('--stick-x', `${x / limit * radius}px`);
  joystick.style.setProperty('--stick-y', `${y / limit * radius}px`);
  stickInput = 0;
  if (distance > .25) {
    if (Math.abs(x) >= .25 && Math.abs(x) >= Math.abs(y) * .40) stickInput |= x < 0 ? INPUT.left : INPUT.right;
    if (Math.abs(y) >= .38 && Math.abs(y) >= Math.abs(x) * .58) stickInput |= y < 0 ? INPUT.jump : INPUT.down;
  }
  updateInput();
}

joystick.addEventListener('pointerdown', event => {
  if (screen !== 'playing' || !state?.fighters[mySlot]?.health || localPortrait || remotePortrait || stickPointer !== null) return;
  event.preventDefault();
  unlockAudio();
  stickPointer = event.pointerId;
  joystick.setPointerCapture(stickPointer);
  joystick.classList.add('active');
  moveStick(event);
});
joystick.addEventListener('pointermove', moveStick);
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  joystick.addEventListener(type, event => {
    if (event.pointerId !== stickPointer) return;
    stickPointer = null;
    stickInput = 0;
    joystick.style.setProperty('--stick-x', '0px');
    joystick.style.setProperty('--stick-y', '0px');
    joystick.classList.remove('active');
    updateInput();
  });
}

function tick(now) {
  const delta = Math.min(85, now - previousFrame);
  previousFrame = now;
  if (mode === 'solo' && screen === 'playing' && !localPortrait) {
    const hadHealth = state.fighters[mySlot].health > 0;
    clockRemainder += delta;
    while (clockRemainder >= TICK) {
      step(state, held | pending);
      pending = 0;
      clockRemainder -= TICK;
    }
    if (hadHealth !== (state.fighters[mySlot].health > 0)) {
      releaseInput();
      updateOrientation();
    }
    if (state.phase === 'result') showResult();
  }
  renderer.draw(state, now / 1000, delta / 1000, mode === 'wifi', sound, screen === 'pause' || localPortrait || remotePortrait, mySlot, activeStage);
  updateHud();
  requestAnimationFrame(tick);
}

if (inviteCode && /^[A-HJ-NP-Z2-9]{5}$/i.test(inviteCode)) {
  $('room-input').value = inviteCode.toUpperCase();
  show('wifi', false);
} else show('menu', false);
requestAnimationFrame(tick);
