import { WIDTH, HEIGHT, FLOOR, MOVES, SLOT_COLORS, DEFAULT_FIGHTERS } from './game.js';
import { ROSTER } from './roster.js';
import { loadFighterSprites } from './sprites.js';
import { drawCrescent, drawTechniqueEffect } from './technique-effects.js';
import { TECHNIQUES } from './techniques.js';
import { DEFAULT_STAGE, STAGES } from './stages.js';
import { createFrame, clearFrame, createFx, composite } from './vendor/pixelfx/core/index.js';
import * as fireball from './vendor/pixelfx/fx/fire/fireball.js';
import * as charge from './vendor/pixelfx/fx/arcane/spell-charge.js';
import * as blunt from './vendor/pixelfx/fx/impacts/blunt-hit.js';

function artPalette(id) {
  const fighter = ROSTER[id];
  return ['#130c22', fighter.dark, fighter.shade, fighter.suit, fighter.color, fighter.color, fighter.glow, '#fff6ee', '#ffffff'];
}

function polygon(ctx, points, color) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function box(ctx, color, x, y, width, height) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), width, height);
}

function canvas(w, h) {
  return Object.assign(document.createElement('canvas'), { width: w, height: h });
}

export function createRenderer(target) {
  const ctx = target.getContext('2d');
  ctx.scale(target.width / WIDTH, target.height / HEIGHT);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const effects = canvas(WIDTH, HEIGHT);
  const effectContext = effects.getContext('2d');
  const pixels = effectContext.createImageData(WIDTH, HEIGHT);
  const frame = createFrame(WIDTH, HEIGHT);
  const shots = new Map();
  const positions = [];
  const drawFighter = loadFighterSprites();
  let active = [];
  let streaks = [];
  let lastEvent = 0;
  let shake = 0;
  let sceneryTime = 0;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ambient = Array.from({ length: 24 }, (_, i) => ({ x: (i * 97 + 19) % WIDTH, y: (i * 63 + 32) % HEIGHT, phase: i * 2.13 }));
  ctx.imageSmoothingEnabled = false;

  function addEvents(state, onCue) {
    for (const event of state.events) {
      if (event.id <= lastEvent) continue;
      lastEvent = event.id;
      onCue(event.kind);
      const id = event.kind === 'block' || event.owner === null ? 'volt' : state.fighters[event.owner].id;
      const palette = artPalette(id);
      if (event.kind === 'hit' || event.kind === 'block') {
        const fx = createFx(blunt, { x: event.x, y: FLOOR, height: -event.y,
          palette, light: event.strong ? .83 : .54, warm: palette[5], seed: event.id });
        active.push({ fx, until: event.strong ? .31 : .22 });
        streaks.push({ ...event, t: 0, length: event.strong ? .27 : .18, color: ROSTER[id].glow });
        if (!reducedMotion && event.kind === 'hit') shake = event.strong ? 2.5 : 1.35;
      } else if (event.kind === 'charge') {
        const fx = createFx(charge, { x: event.x - 15 * event.face, y: FLOOR + event.y + 22,
          flip: event.face < 0, palette, light: .8, seed: event.id });
        fx.update(.31);
        active.push({ fx, until: .62 });
      } else if (event.kind === 'technique' || event.kind === 'techniqueCharge') {
        const technique = TECHNIQUES[id];
        const length = event.kind === 'techniqueCharge' ? technique.beats[0] / 60 : technique.effect === 'sword' ? .22 : .43;
        streaks.push({ ...event, fighter: id, t: 0, length });
        if (event.kind === 'technique' && !reducedMotion && ['hammer', 'pound', 'smite'].includes(technique.effect)) shake = 2.9;
      } else if (event.kind === 'specialBurst' && ROSTER[id].artEffect === 'sand') {
        streaks.push({ ...event, fighter: id, shape: 'sand-burst', t: 0, length: .46 });
      } else if (MOVES[event.kind]?.reach || event.kind === 'jump') {
        streaks.push({ ...event, t: 0, length: MOVES[event.kind]?.art ? .38 : .23, color: ROSTER[id].color });
      }
    }
  }

  function effectsAt(state, dt) {
    const projectiles = state?.projectiles ?? [];
    const shotIds = new Set();
    for (const projectile of projectiles) {
      const profile = ROSTER[state.fighters[projectile.owner].id];
      if (profile.artEffect === 'crescent') {
        ctx.save();
        ctx.translate(projectile.x, FLOOR + projectile.y);
        ctx.scale(projectile.face, 1);
        drawCrescent(ctx, 12 + Math.sin(sceneryTime * 18) * 1.4, profile.color, profile.glow);
        ctx.globalAlpha = .42;
        drawCrescent(ctx, 8, profile.color, profile.glow);
        ctx.restore();
        continue;
      }
      shotIds.add(projectile.id);
      if (!shots.has(projectile.id)) {
        shots.set(projectile.id, createFx(fireball, { radius: 4, speed: 100,
          palette: artPalette(state.fighters[projectile.owner].id), flip: projectile.face < 0, seed: projectile.id }));
      }
      const fx = shots.get(projectile.id);
      fx.options.x = projectile.x;
      fx.options.y = FLOOR + projectile.y;
      fx.update(dt);
    }
    for (const id of shots.keys()) if (!shotIds.has(id)) shots.delete(id);
    for (const effect of active) effect.fx.update(dt);
    active = active.filter(({ fx, until }) => fx.t < until);
    if (!active.length && !shots.size) return;
    clearFrame(frame);
    for (const { fx } of active) fx.draw(frame);
    for (const fx of shots.values()) fx.draw(frame);
    composite(frame, pixels.data);
    effectContext.putImageData(pixels, 0, 0);
    ctx.drawImage(effects, 0, 0);
  }

  function accents(dt) {
    streaks = streaks.filter(streak => streak.t < streak.length);
    for (const s of streaks) {
      s.t += dt;
      const progress = Math.min(1, s.t / s.length);
      const opacity = 1 - progress;
      ctx.save();
      ctx.translate(s.x, FLOOR + s.y);
      ctx.scale(s.face, 1);
      ctx.strokeStyle = s.color;
      ctx.fillStyle = s.color;
      ctx.globalAlpha = opacity * .82;
      if (s.fighter) {
        drawTechniqueEffect(ctx, s, progress);
      } else if (s.kind === 'hit' || s.kind === 'block') {
        for (let i = 0; i < 10; i++) {
          const angle = i * .628 + s.id * .13;
          const reach = 7 + progress * (s.strong ? 39 : 28);
          const x = Math.cos(angle) * reach;
          const y = Math.sin(angle) * reach;
          polygon(ctx, [[x,y],[x * .74 - 1,y * .74],[x * .58,y * .58 + 1.8]], s.color);
        }
      } else if (s.kind === 'specialBurst' || s.kind === 'jump') {
        ctx.beginPath();
        ctx.ellipse(0, -1, 4 + progress * (s.kind === 'jump' ? 22 : 91), 2 + progress * 13, 0, 0, Math.PI * 2);
        ctx.lineWidth = (s.kind === 'jump' ? 1.5 : 5) * opacity;
        ctx.stroke();
      } else {
        const high = ['uppercut', 'airKick'].includes(s.kind);
        const low = s.kind === 'sweep';
        const move = MOVES[s.kind];
        const reach = (move?.reach ?? 28) * (.74 + progress * .42);
        const y = -(move?.height ?? 34) - (move?.sparkLift ?? 0);
        ctx.lineWidth = 3.5 * opacity + .4;
        ctx.beginPath();
        ctx.moveTo(8 + progress * 8, y - (high ? -16 : 14));
        ctx.quadraticCurveTo(reach, y - (high ? 37 : 21), reach - 8, y + (low ? -4 : 13));
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function cityEnergy(seconds, stage) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (const [i, x] of [53, 421].entries()) {
      const color = stage.lights[i];
      const sweep = Math.sin(seconds * 1.1 + i * 2.7) * 39;
      const beam = ctx.createLinearGradient(x, 219, x + sweep, 65);
      beam.addColorStop(0, `rgba(${color},.17)`);
      beam.addColorStop(1, `rgba(${color},0)`);
      polygon(ctx, [[x-5,221],[x+5,221],[x+sweep+47,64],[x+sweep-47,64]], beam);
    }
    ctx.restore();
  }

  return {
    reset() { lastEvent = 0; shake = 0; active = []; streaks = []; shots.clear(); positions.length = 0; },
    draw(state, seconds, dt, playingOnline, onCue, paused = false, mySlot = 0, stageId = DEFAULT_STAGE) {
      const tick = reducedMotion && !state ? 0 : seconds * 60;
      const techniqueHold = state?.cinematic?.hold > 0;
      const animationTick = techniqueHold ? state.cinematic.frame : state?.frame ?? tick;
      const visualDt = paused || techniqueHold ? 0 : dt;
      sceneryTime += visualDt;
      ctx.clearRect(0, 0, WIDTH, HEIGHT);
      if (!reducedMotion) cityEnergy(sceneryTime, STAGES[stageId]);
      if (!reducedMotion) for (const mote of ambient) {
        if (Math.sin(sceneryTime * 1.6 + mote.phase) < .36) continue;
        box(ctx, mote.x % 2 ? '#ff85d88a' : '#a4e5ff87', (mote.x + sceneryTime * 3) % WIDTH, (mote.y - sceneryTime * 4 % HEIGHT + HEIGHT) % HEIGHT, 1, 1);
      }
      if (state) addEvents(state, onCue);
      const camera = techniqueHold ? 0 : Math.sin(tick * 2.4) * shake;
      shake = Math.max(0, shake - visualDt * 18);
      const fighters = state?.fighters ?? DEFAULT_FIGHTERS.map((id, index) => ({ id,
        x: WIDTH * (.14 + .24 * index), y: 0, face: index < 2 ? 1 : -1, vx: 0, pose: 'idle' }));
      ctx.save();
      ctx.translate(Math.round(camera), 0);
      fighters.forEach((fighter, index) => {
        if (fighter.departed) return;
        const position = positions[index] ??= { x: fighter.x, y: fighter.y };
        const follow = playingOnline && !techniqueHold && Math.abs(position.x - fighter.x) < 34 ? Math.min(1, dt * 44) : 1;
        position.x += (fighter.x - position.x) * follow;
        position.y += (fighter.y - position.y) * follow;
        const shadow = 17 + position.y * .105;
        ctx.fillStyle = '#100821ab';
        ctx.beginPath();
        ctx.ellipse(position.x, FLOOR + 1, shadow, 3.3, 0, 0, Math.PI * 2);
        ctx.fill();
        if (fighter.chill > 0) {
          ctx.strokeStyle = '#83d6ffbf';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.ellipse(position.x, FLOOR + 1, shadow + 3, 4, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        if (!reducedMotion && fighter.id === 'volt' && fighter.pose === 'technique' && fighter.age >= 8 && fighter.age <= 27) {
          for (let trail = 3; trail > 0; trail--) {
            const earlier = { ...fighter, age: Math.max(0, fighter.age - trail * 3) };
            drawFighter(ctx, earlier, animationTick, position.x - fighter.face * trail * 12, FLOOR + position.y, reducedMotion, .42 - trail * .08);
          }
        } else if (!reducedMotion && Math.abs(fighter.vx) >= 4 && ['rush', 'specialDash'].includes(fighter.pose)) {
          drawFighter(ctx, fighter, animationTick, position.x - fighter.face * 12, FLOOR + position.y, reducedMotion, .26);
        }
        drawFighter(ctx, fighter, animationTick, position.x, FLOOR + position.y, reducedMotion, fighter.health === 0 ? .5 : 1);
        if (state && fighter.health > 0) {
          const own = index === mySlot;
          const target = state.fighters[mySlot].target === index;
          const locked = state.fighters[mySlot].lock === index;
          const tag = own ? 'YOU' : `P${index + 1}`;
          ctx.font = '700 10px monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#10091ddd';
          ctx.fillRect(position.x - 11, FLOOR + 7, 22, 12);
          ctx.fillStyle = SLOT_COLORS[index];
          ctx.fillText(tag, position.x, FLOOR + 16);
          if (own || target) {
            ctx.fillRect(position.x - 11, FLOOR + 18, 22, 2);
            if (locked) ctx.fillRect(position.x - 3, FLOOR + 3, 6, 3);
          }
        }
      });
      effectsAt(state, visualDt);
      accents(visualDt);
      ctx.restore();
    },
  };
}
