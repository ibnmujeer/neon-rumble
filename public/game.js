import { ROSTER } from './roster.js';
import { TECHNIQUES } from './techniques.js';
import { DEFAULT_STAGE, isStage } from './stages.js';

export const WIDTH = 640;
export const HEIGHT = 270;
export const FLOOR = 231;
export const TICK = 1000 / 60;
export const MAX_HEALTH = 520;
export const ROUND_SECONDS = 60;
export const DEFAULT_FIGHTERS = Object.freeze(['ember', 'volt', 'kestrel', 'onyx']);
export const PLAYER_COUNT = DEFAULT_FIGHTERS.length;
export const SLOT_COLORS = Object.freeze(['#ff77bc', '#6ff7f3', '#ffd273', '#a99cff']);
export const INPUT = Object.freeze({ left: 1, right: 2, jump: 4, down: 8, punch: 16, kick: 32, guard: 64, special: 128, rush: 256, uppercut: 512, technique: 1024 });
export const INPUT_MASK = Object.values(INPUT).reduce((mask, button) => mask | button, 0);

export const MOVES = Object.freeze({
  punch: { startup: 5, active: 4, end: 17, reach: 37, height: 40, sparkLift: 14, damage: 7, stun: 16, push: 2, advance: 1, links: ['kick', 'uppercut', 'rush', 'special'] },
  kick: { startup: 9, active: 5, end: 31, reach: 52, height: 32, sparkLift: 22, damage: 13, stun: 18, push: 2.7, advance: 1.4, links: ['special'] },
  sweep: { startup: 10, active: 5, end: 35, reach: 49, height: 12, damage: 13, stun: 21, push: 4, advance: 1.1, low: true },
  uppercut: { startup: 7, active: 7, end: 28, reach: 42, height: 47, sparkLift: 10, damage: 14, stun: 23, push: 2.2, advance: 1.8, launch: -3.9, links: ['special'] },
  airKick: { startup: 6, active: 9, end: 24, reach: 48, height: 21, sparkLift: 15, damage: 12, stun: 19, push: 2, advance: 0, overhead: true, links: ['punch'] },
  rush: { startup: 11, active: 7, end: 32, reach: 42, height: 36, sparkLift: 10, damage: 12, stun: 19, push: 2.2, advance: 4.4, links: ['uppercut', 'special'] },
  special: { startup: 15, active: 1, end: 38, reach: 0, height: 38, damage: 25, stun: 22, push: 5.2, advance: 0, art: true },
  specialDash: { startup: 15, active: 10, end: 38, reach: 52, height: 38, sparkLift: 10, damage: 28, stun: 25, push: 5.6, advance: 6.2, art: true },
  specialBurst: { startup: 15, active: 7, end: 42, reach: 69, height: 32, damage: 29, stun: 28, push: 5.8, advance: 0, art: true },
});

const CPU = {
  rookie: { interval: 22, guard: 0.13, attack: 0.46, jump: 0.025 },
  arcade: { interval: 12, guard: 0.40, attack: 0.73, jump: 0.10 },
  elite: { interval: 7, guard: 0.65, attack: 0.92, jump: 0.15 },
};

const INTRO_TIME = 108;
const ROUND_TIME = ROUND_SECONDS * 60;
const OUTRO_TIME = 110;
const MAX_ROUNDS = 3;
const LEFT = 22;
const RIGHT = WIDTH - 22;
const BODY_WIDTH = 23;
const TECHNIQUE_HOLD = 13;
const TECHNIQUE_APPROACH = 7;
const ATTACK_INPUT = INPUT.punch | INPUT.kick | INPUT.special | INPUT.rush | INPUT.uppercut | INPUT.technique;
const limit = (number, low, high) => Math.max(low, Math.min(high, number));
const attackFor = (fighter, type) => type === 'technique' ? TECHNIQUES[fighter.id] : MOVES[type];
const alive = fighter => fighter && fighter.health > 0 && !fighter.departed;

function fighter(slot, id, count, meter = 40, techniqueMeter = 0) {
  return { id, x: WIDTH * (slot + 1) / (count + 1), y: 0, vx: 0, vy: 0, face: slot < count / 2 ? 1 : -1, health: MAX_HEALTH, meter, techniqueMeter,
    pose: 'idle', attack: null, age: 0, landed: [], confirmed: false, stun: 0, chill: 0, crouch: false, guarding: false,
    target: null, lock: null, techniqueTarget: null, lastHitBy: null, hitCount: 0, departed: false };
}

export function createMatch(difficulty = null, choices = DEFAULT_FIGHTERS, stage = DEFAULT_STAGE) {
  const zeros = () => choices.map(() => 0);
  const match = { difficulty, stage: isStage(stage) ? stage : DEFAULT_STAGE,
    fighters: choices.map((id, slot) => fighter(slot, id, choices.length)), wins: zeros(), phase: 'intro', phaseTime: INTRO_TIME,
    round: 1, time: ROUND_TIME, frame: 0, winner: null, verdict: null, freeze: 0, cinematic: null, projectiles: [],
    events: [], nextId: 1, held: zeros(), buffered: zeros(), bufferTime: zeros(), cpuHeld: zeros(), cpuNext: zeros() };
  updateTargets(match);
  return match;
}

function nearestRival(match, slot, previous = null) {
  const fighter = match.fighters[slot];
  let target = null;
  let distance = Infinity;
  match.fighters.forEach((rival, index) => {
    if (slot === index || !alive(rival)) return;
    const gap = Math.abs(rival.x - fighter.x) + Math.abs(rival.y - fighter.y) * .3 - (index === previous ? 7 : 0);
    if (gap < distance) {
      distance = gap;
      target = index;
    }
  });
  return target;
}

function updateTargets(match) {
  match.fighters.forEach((fighter, slot) => {
    if (!alive(match.fighters[fighter.lock])) fighter.lock = null;
    fighter.target = alive(fighter) ? fighter.lock ?? nearestRival(match, slot, fighter.target) : null;
  });
}

export function setTarget(match, slot, target) {
  const fighter = match.fighters[slot];
  if (!alive(fighter) || !['intro', 'fight'].includes(match.phase)) return;
  if (target !== null && (!Number.isInteger(target) || target === slot || !alive(match.fighters[target]))) return;
  fighter.lock = target;
  fighter.target = target ?? nearestRival(match, slot);
}

function cue(match, kind, x, y, owner, face, strong = false, combo = 0, beat = 0) {
  match.events.push({ id: match.nextId++, frame: match.frame, kind, x, y, owner, face, strong, combo, beat });
}

function cpuInput(match, slot) {
  const config = CPU[match.difficulty];
  const bot = match.fighters[slot];
  const enemy = match.fighters[bot.target];
  if (!alive(bot) || !enemy) return 0;
  if (match.cpuNext[slot] > match.frame) return match.cpuHeld[slot];
  match.cpuNext[slot] = match.frame + config.interval + Math.floor(Math.random() * 5);
  const distance = Math.abs(bot.x - enemy.x);
  const approach = bot.x > enemy.x ? INPUT.left : INPUT.right;
  const away = approach === INPUT.left ? INPUT.right : INPUT.left;
  const technique = TECHNIQUES[bot.id];
  const threat = match.projectiles.some(projectile => projectile.owner !== slot &&
    Math.sign(bot.x - projectile.x) === projectile.face && Math.abs(projectile.x - bot.x) < 95);
  let held = 0;
  if ((threat || (enemy.attack && distance < 56)) && Math.random() < config.guard) {
    held = INPUT.guard | (enemy.attack === 'sweep' ? INPUT.down : 0);
  } else if (bot.techniqueMeter === 100 && bot.y === 0 && distance < (technique.aim ?? technique.reach + (technique.dash ? 49 : 0)) && Math.random() < config.attack * .6) {
    held = INPUT.technique;
  } else if (bot.meter >= 100 && (distance < 66 || ROSTER[bot.id].art !== 'burst') && Math.random() < config.attack * 0.42) {
    held = INPUT.special;
  } else if (distance > 47) {
    held = approach | (Math.random() < config.jump ? INPUT.jump : distance < 100 && Math.random() < config.jump ? INPUT.rush : 0);
  } else if (Math.random() < config.attack) {
    held = enemy.y < -12 ? INPUT.uppercut : distance > 33 || Math.random() < 0.45 ? INPUT.kick : INPUT.punch;
    if (held === INPUT.kick && Math.random() < 0.25) held |= INPUT.down;
  } else if (Math.random() < 0.45) {
    held = distance < 29 ? away : approach;
  }
  match.cpuHeld[slot] = held;
  return held;
}

function startAttack(match, current, index, type) {
  const attack = attackFor(current, type);
  current.attack = type;
  current.age = 0;
  current.landed = [];
  current.confirmed = false;
  current.pose = type;
  match.buffered[index] = 0;
  if (!attack.low) current.crouch = false;
  if (type === 'technique') {
    current.techniqueMeter = 0;
    current.techniqueTarget = current.target;
    const opponent = match.fighters[current.techniqueTarget];
    cue(match, 'techniqueCharge', attack.aim ? opponent.x : current.x, current.y, index, current.face);
  } else if (attack.art) {
    current.meter = 0;
    cue(match, 'charge', current.x + 13 * current.face, current.y - 38, index, current.face);
  }
}

function requestedAttack(current, input, grounded) {
  if ((input & INPUT.technique) && current.techniqueMeter === 100 && grounded) return 'technique';
  if ((input & INPUT.special) && current.meter >= 100 && grounded && !(input & INPUT.down)) {
    const art = ROSTER[current.id].art;
    return art === 'dash' ? 'specialDash' : art === 'burst' ? 'specialBurst' : 'special';
  }
  if (!grounded && input & (INPUT.punch | INPUT.kick)) return 'airKick';
  if (grounded && ((input & INPUT.uppercut) || (input & INPUT.down && input & INPUT.punch))) return 'uppercut';
  if (grounded && input & INPUT.rush) return 'rush';
  if (input & INPUT.kick) return input & INPUT.down ? 'sweep' : 'kick';
  return input & INPUT.punch ? 'punch' : null;
}

function moveFighter(match, index, input, output) {
  const current = match.fighters[index];
  const opponent = match.fighters[current.target];
  if (!alive(current) || !opponent) return;
  const grounded = current.y === 0;
  const profile = ROSTER[current.id];
  if (!current.attack && !current.stun) current.face = Math.sign(opponent.x - current.x) || current.face;
  current.guarding = false;
  current.pose = current.y < 0 ? 'jump' : 'idle';
  if (current.chill > 0) current.chill--;

  if (current.stun) {
    current.stun--;
    current.pose = 'hurt';
    current.vx *= 0.82;
  } else if (current.attack && current.confirmed && match.buffered[index]) {
    const sourceAttack = attackFor(current, current.attack);
    if (sourceAttack.links && current.age >= sourceAttack.startup + 2) {
      const linked = requestedAttack(current, match.buffered[index] | (input & INPUT.down), grounded);
      const link = linked && (MOVES[linked]?.art ? 'special' : linked);
      if (sourceAttack.links.includes(link)) startAttack(match, current, index, linked);
    }
  }

  if (!current.stun && current.pose !== 'hurt' && !current.attack) {
    const direction = Number(Boolean(input & INPUT.right)) - Number(Boolean(input & INPUT.left));
    current.crouch = grounded && Boolean(input & INPUT.down);
    current.guarding = Boolean(input & INPUT.guard);
    const attacks = (input | match.buffered[index]) & ATTACK_INPUT;
    if (!current.guarding && attacks) {
      const attack = requestedAttack(current, attacks | (input & INPUT.down), grounded);
      if (attack) startAttack(match, current, index, attack);
    }
    if (!current.attack) {
      const speed = current.chill > 0 ? profile.speed * .66 : profile.speed;
      current.vx = direction * (grounded && (current.crouch || current.guarding) ? 0 : speed);
      if (grounded && !current.crouch && !current.guarding && (input & INPUT.jump)) {
        current.vy = -profile.jump;
        current.pose = 'jump';
        cue(match, 'jump', current.x, 0, index, current.face);
      } else if (current.guarding) {
        current.pose = current.crouch ? 'lowGuard' : 'guard';
      } else if (current.crouch) {
        current.pose = 'crouch';
      } else if (grounded && direction) {
        current.pose = 'walk';
      }
    }
  }

  if (current.attack) {
    const attack = attackFor(current, current.attack);
    current.pose = current.attack;
    current.age++;
    const startup = attack.beats?.[0] ?? attack.startup;
    const dashing = attack.dash || current.attack === 'specialDash' || current.attack === 'rush';
    const advancing = dashing ? current.age >= startup - 5 && current.age < startup + attack.active : current.age <= startup + 1;
    current.vx = grounded ? (advancing ? attack.advance * current.face : 0) : current.vx * 0.98;
    if (current.attack !== 'technique' && current.age === startup) {
      if (current.attack === 'airKick' && !grounded) {
        current.vy = Math.max(current.vy, 6.7);
        current.vx = current.face * 2.2;
      }
      if (current.attack === 'special') {
        match.projectiles.push({ id: match.nextId++, owner: index, x: current.x + current.face * 20, y: -38, face: current.face, speed: profile.shotSpeed });
        cue(match, 'release', current.x + current.face * 20, -38, index, current.face);
      } else {
        cue(match, current.attack, current.x, current.y, index, current.face);
      }
    }
    if (current.attack !== 'technique' && attack.reach && (!current.landed.length || current.attack === 'specialBurst') &&
        current.age >= startup && current.age < startup + attack.active) {
      output.push({ index, move: current.attack, x: current.x, y: current.y, face: current.face, landed: current.landed });
    }
    if (current.age >= attack.end) current.attack = null;
  }

  current.x = limit(current.x + current.vx, LEFT, RIGHT);
  if (!grounded || current.vy < 0) {
    current.y += current.vy;
    current.vy += 0.39;
    if (current.y >= 0) {
      current.y = 0;
      current.vy = 0;
    }
  }
}

function damageFighter(source, rival, damage, { blocked = false, art = false, technique = false }) {
  rival.health = Math.max(0, rival.health - damage);
  rival.meter = Math.min(100, rival.meter + (blocked ? 7 : 9));
  rival.techniqueMeter = Math.min(100, rival.techniqueMeter + (blocked ? 5 : 7));
  if (!technique) source.techniqueMeter = Math.min(100, source.techniqueMeter + (blocked ? 5 : 12));
  if (!art && !technique) source.meter = Math.min(100, source.meter + (blocked ? 6 : 16));
}

function strike(match, attacker, target, move, impactY, face) {
  const rival = match.fighters[target];
  const source = match.fighters[attacker];
  const attack = MOVES[move];
  const blocked = rival.guarding && rival.face === -face && (!attack.low || rival.crouch) && (!attack.overhead || !rival.crouch);
  const combo = blocked ? 0 : rival.stun > 0 && rival.lastHitBy === attacker ? rival.hitCount + 1 : 1;
  rival.lastHitBy = blocked ? null : attacker;
  rival.hitCount = combo;
  const scaling = Math.max(.62, 1 - (combo - 1) * .13);
  const damage = blocked ? (attack.art ? 4 : 1) : Math.round(attack.damage * ROSTER[source.id].power * scaling);
  damageFighter(source, rival, damage, { blocked, art: attack.art });
  rival.vx = face * (blocked ? attack.push * 0.55 : attack.push);
  if (!blocked) {
    rival.stun = attack.stun;
    rival.attack = null;
    rival.pose = 'hurt';
    if (attack.launch) rival.vy = Math.min(rival.vy, attack.launch);
  }
  const hitStop = blocked ? 3 : attack.art ? 8 : move === 'punch' ? 4 : 6;
  match.freeze = Math.max(match.freeze, match.fighters.length > 2 ? Math.ceil(hitStop / 2) : hitStop);
  const sparkTop = rival.y - (rival.crouch ? 47 : 69);
  cue(match, blocked ? 'block' : 'hit', rival.x - face * 8, Math.max(sparkTop, impactY - (attack.sparkLift ?? 0)), attacker, face, move !== 'punch', combo);
  return !blocked;
}

function crossesBody(rival, impactY) {
  return impactY >= rival.y - (rival.crouch ? 42 : 66) && impactY <= rival.y + 4;
}

function resolveMelee(match, hit) {
  const { index, move, x, y, face, landed } = hit;
  const attack = MOVES[move];
  const impactY = y - attack.height;
  const burst = move === 'specialBurst';
  const targets = match.fighters.map((rival, slot) => ({ rival, slot, distance: (rival.x - x) * face }))
    .filter(({ rival, slot, distance }) => slot !== index && alive(rival) && !landed.includes(slot) && crossesBody(rival, impactY) &&
      (burst ? Math.abs(distance) <= attack.reach : distance >= -4 && distance <= attack.reach))
    .sort((a, b) => Math.abs(a.distance) - Math.abs(b.distance));
  for (const { slot, distance } of targets) {
    const confirmed = strike(match, index, slot, move, impactY, burst && distance < 0 ? -face : face);
    landed.push(slot);
    if (match.fighters[index].attack === move && confirmed) match.fighters[index].confirmed = true;
    if (!burst) break;
  }
}

function moveProjectile(match, projectile) {
  const previous = projectile.x;
  projectile.x += projectile.face * projectile.speed;
  if (projectile.x < -16 || projectile.x > WIDTH + 16) return false;
  const target = match.fighters.map((rival, slot) => ({ rival, slot, distance: (rival.x - previous) * projectile.face }))
    .filter(({ rival, slot, distance }) => slot !== projectile.owner && alive(rival) &&
      crossesBody(rival, projectile.y + 2) && distance >= -14 && distance <= projectile.speed + 14)
    .sort((a, b) => Math.abs(a.distance) - Math.abs(b.distance))[0];
  if (!target) return true;
  strike(match, projectile.owner, target.slot, 'special', projectile.y + 2, projectile.face);
  return false;
}

function startCinematic(match, strikes) {
  const { fighters } = match;
  const positions = fighters.map(current => ({ x: current.x, y: current.y, destination: current.x, ground: false }));
  for (const { slot, target } of strikes) {
    const current = fighters[slot];
    const rival = fighters[target];
    const attack = TECHNIQUES[current.id];
    current.face = Math.sign(rival.x - current.x) || current.face;
    current.age = attack.beats[0] - 1;
    if (!attack.aim) {
      const mutual = strikes.some(strike => strike.slot === target && strike.target === slot && !TECHNIQUES[rival.id].aim);
      const gap = Math.abs(rival.x - current.x);
      const reach = mutual ? Math.min(attack.reach, TECHNIQUES[rival.id].reach) : attack.reach;
      const advance = Math.max(0, gap - reach * .74) / (mutual ? 2 : 1);
      positions[slot].destination = limit(current.x + current.face * advance, LEFT, RIGHT);
    }
    positions[slot].ground = positions[target].ground = true;
  }
  fighters.forEach((current, slot) => {
    if (!positions[slot].ground) return;
    current.vx = 0;
    current.vy = 0;
    current.guarding = false;
    if (!strikes.some(strike => strike.slot === slot)) current.attack = null;
  });
  match.freeze = 0;
  match.buffered.fill(0);
  match.bufferTime.fill(0);
  match.cinematic = { strikes, positions, frame: match.frame, hold: TECHNIQUE_HOLD,
    approach: positions.some(position => position.ground && (position.y || position.destination !== position.x)) ? TECHNIQUE_APPROACH : 0,
    elapsed: 0 };
  cue(match, 'techniqueLock', WIDTH / 2, 0, strikes[0].slot, 1);
}

function landTechnique(match, { slot, target }, attack, beat) {
  const source = match.fighters[slot];
  const rival = match.fighters[target];
  const lastHit = beat === attack.beats.length - 1;
  damageFighter(source, rival, Math.round(attack.damage * ROSTER[source.id].power), { technique: true });
  rival.lastHitBy = slot;
  rival.hitCount = beat + 1;
  rival.stun = attack.stun;
  rival.chill = Math.max(rival.chill, attack.chill ?? 0);
  if (lastHit) rival.vx = source.face * attack.push;
  if (!match.cinematic.strikes.some(strike => strike.slot === target)) rival.pose = 'hurt';
  cue(match, 'technique', attack.aim ? rival.x : source.x, 0, slot, source.face, false, 0, beat);
  cue(match, 'hit', rival.x - source.face * 8, -attack.height - (attack.sparkLift ?? 0), slot, source.face, true, beat + 1);
}

function stepCinematic(match) {
  const cinematic = match.cinematic;
  if (cinematic.hold > 0) {
    cinematic.hold--;
    return;
  }
  if (cinematic.approach > 0) {
    const progress = (TECHNIQUE_APPROACH - --cinematic.approach) / TECHNIQUE_APPROACH;
    const eased = 1 - (1 - progress) ** 2;
    match.fighters.forEach((current, slot) => {
      const { x, y, destination, ground } = cinematic.positions[slot];
      if (!ground || current.departed) return;
      current.x = x + (destination - x) * eased;
      current.y = y * (1 - eased);
    });
    return;
  }

  let finished = true;
  for (const strike of cinematic.strikes) {
    const { slot } = strike;
    const current = match.fighters[slot];
    const attack = TECHNIQUES[current.id];
    current.age = Math.min(attack.end - 1, attack.beats[0] + cinematic.elapsed);
    const beat = attack.beats.findIndex(frame => frame === attack.beats[0] + cinematic.elapsed);
    if (beat >= 0) landTechnique(match, strike, attack, beat);
    if (cinematic.elapsed < attack.end - attack.beats[0] - 1) finished = false;
  }
  cinematic.elapsed++;
  if (!finished) return;

  for (const { slot } of cinematic.strikes) {
    const current = match.fighters[slot];
    current.attack = null;
    current.pose = current.stun ? 'hurt' : 'idle';
  }
  match.cinematic = null;
  resolveKnockouts(match);
  updateTargets(match);
  closeRound(match);
}

function separate(one, two) {
  if (Math.abs(one.y - two.y) > 44) return;
  const distance = two.x - one.x;
  if (Math.abs(distance) >= BODY_WIDTH) return;
  const side = Math.sign(distance) || one.face;
  const middle = limit((one.x + two.x) / 2, LEFT + BODY_WIDTH / 2, RIGHT - BODY_WIDTH / 2);
  one.x = middle - side * BODY_WIDTH / 2;
  two.x = middle + side * BODY_WIDTH / 2;
}

function keepApart(fighters) {
  const standing = fighters.filter(alive).sort((one, two) => one.x - two.x);
  // Check every pair because an airborne fighter can sit between two grounded ones.
  for (let pass = 0; pass < standing.length; pass++) {
    for (let i = 1; i < standing.length; i++) {
      for (let j = 0; j < i; j++) separate(standing[j], standing[i]);
    }
  }
}

function resolveKnockouts(match) {
  match.fighters.forEach((current, slot) => {
    if (current.health > 0 || current.pose === 'ko' || current.departed) return;
    current.attack = null;
    current.y = current.vx = current.vy = 0;
    current.pose = 'ko';
    match.buffered[slot] = match.bufferTime[slot] = 0;
    cue(match, 'knockout', current.x, 0, slot, current.face);
  });
}

function uniqueLeader(scores) {
  const best = Math.max(...scores);
  const winner = scores.indexOf(best);
  return best >= 0 && scores.lastIndexOf(best) === winner ? winner : null;
}

function closeRound(match) {
  const standing = match.fighters.filter(alive).length;
  if (standing > 1 && match.time > 0) return;
  const winner = uniqueLeader(match.fighters.map(current => alive(current) ? current.health : -1));
  if (winner !== null) match.wins[winner]++;
  match.winner = winner;
  match.verdict = standing <= 1 ? 'K.O.' : 'TIME UP';
  match.phase = 'outro';
  match.phaseTime = OUTRO_TIME;
  match.projectiles = [];
  match.fighters.forEach((current, index) => {
    current.attack = null;
    current.y = 0;
    current.pose = current.health === 0 ? 'ko' : index === winner ? 'win' : 'idle';
  });
  cue(match, 'roundEnd', WIDTH / 2, 0, winner, 1);
}

export function forfeit(match, slot) {
  const current = match.fighters[slot];
  if (!current || current.departed || match.phase === 'result') return;
  current.departed = true;
  current.health = 0;
  current.attack = null;
  current.pose = 'ko';
  match.projectiles = match.projectiles.filter(projectile => projectile.owner !== slot);
  if (match.cinematic) {
    match.cinematic.strikes = match.cinematic.strikes.filter(strike => {
      if (strike.slot === slot) return false;
      if (strike.target !== slot) return true;
      const attacker = match.fighters[strike.slot];
      attacker.attack = null;
      attacker.pose = 'idle';
      return false;
    });
    if (!match.cinematic.strikes.length) match.cinematic = null;
  }
  updateTargets(match);
  const remaining = match.fighters.flatMap((fighter, index) => fighter.departed ? [] : [index]);
  if (remaining.length <= 1) {
    match.cinematic = null;
    match.phase = 'result';
    match.winner = remaining[0] ?? null;
    match.verdict = 'FORFEIT';
  } else if (match.phase === 'fight' && !match.cinematic) closeRound(match);
}

export function step(match, ...buttons) {
  if (match.phase === 'result') return;
  match.frame++;
  while (match.events.length && match.frame - match.events[0].frame > 26) match.events.shift();
  if (match.phase === 'intro') {
    if (--match.phaseTime === 0) {
      match.phase = 'fight';
      cue(match, 'fight', WIDTH / 2, 0, null, 1);
    }
    return;
  }
  if (match.phase === 'outro') {
    if (--match.phaseTime > 0) return;
    const scores = match.wins.map((wins, slot) => match.fighters[slot].departed ? -1 : wins);
    if (scores.includes(2) || match.round >= MAX_ROUNDS) {
      match.phase = 'result';
      match.winner = uniqueLeader(scores);
      return;
    }
    match.round++;
    match.phase = 'intro';
    match.phaseTime = INTRO_TIME;
    match.time = ROUND_TIME;
    match.winner = null;
    match.verdict = null;
    match.freeze = 0;
    match.fighters = match.fighters.map((current, index) => current.departed ? current :
      fighter(index, current.id, match.fighters.length, current.meter, current.techniqueMeter));
    for (const values of [match.buffered, match.bufferTime, match.held, match.cpuHeld, match.cpuNext]) values.fill(0);
    updateTargets(match);
    return;
  }

  if (match.cinematic) {
    stepCinematic(match);
    return;
  }

  updateTargets(match);
  const inputs = match.fighters.map((current, slot) => match.difficulty && slot > 0 ? cpuInput(match, slot) : buttons[slot] ?? 0);
  inputs.forEach((input, index) => {
    const pressed = input & ~match.held[index] & ATTACK_INPUT;
    if (pressed) {
      match.buffered[index] = pressed;
      match.bufferTime[index] = 14;
    } else if (match.bufferTime[index] > 0 && --match.bufferTime[index] === 0) {
      match.buffered[index] = 0;
    }
    match.held[index] = input;
  });
  if (match.freeze > 0) {
    match.freeze--;
    return;
  }
  match.time--;
  const melee = [];
  inputs.forEach((input, slot) => moveFighter(match, slot, input, melee));
  keepApart(match.fighters);
  for (const hit of melee) resolveMelee(match, hit);
  match.projectiles = match.projectiles.filter(projectile => moveProjectile(match, projectile));
  resolveKnockouts(match);
  updateTargets(match);
  const strikes = match.fighters.flatMap((current, slot) => {
    const target = alive(match.fighters[current.techniqueTarget]) ? current.techniqueTarget : current.target;
    return alive(current) && target !== null && current.attack === 'technique' && current.age >= TECHNIQUES[current.id].beats[0] ? [{ slot, target }] : [];
  });
  if (strikes.length) {
    startCinematic(match, strikes);
    return;
  }
  closeRound(match);
}

export function snapshot(match) {
  const { fighters, wins, phase, phaseTime, round, time, frame, winner, verdict, freeze, cinematic, projectiles, events, stage } = match;
  return { fighters, wins, phase, phaseTime, round, time, frame, winner, verdict, freeze, stage,
    cinematic: cinematic && { strikes: cinematic.strikes, frame: cinematic.frame, hold: cinematic.hold }, projectiles, events };
}

