import { MOVES } from './game.js';
import { SPRITE_ATLASES } from './assets/combat/frames.js';
import { TECHNIQUE_ATLASES } from './assets/techniques/frames.js';
import { TECHNIQUES } from './techniques.js';

const poses = {
  idle: 0, walk: 1, punch: 2, kick: 3, crouch: 4, uppercut: 5,
  jump: 6, hurt: 7, rush: 8, cast: 9, win: 10, ko: 11,
};

const attacks = {
  punch: { ready: 'idle', contact: 'punch' },
  kick: { ready: 'walk', contact: 'kick' },
  sweep: { ready: 'crouch', contact: 'kick', lean: .57, height: .76 },
  uppercut: { ready: 'crouch', contact: 'uppercut' },
  airKick: { ready: 'jump', contact: 'kick', lean: .27 },
  rush: { ready: 'crouch', contact: 'rush' },
  special: { ready: 'crouch', contact: 'cast' },
  specialDash: { ready: 'crouch', contact: 'rush' },
  specialBurst: { ready: 'crouch', contact: 'cast' },
};

function poseAt(fighter, tick, reducedMotion) {
  const motion = attacks[fighter.pose];
  if (motion) {
    const move = MOVES[fighter.pose];
    if (fighter.age < move.startup) {
      const windup = fighter.age / move.startup;
      return { cel: motion.ready, x: -windup * 3, height: 1 - windup * .045 };
    }
    const contactEnd = Math.max(move.startup + move.active + 3, move.startup + 7);
    if (fighter.age < contactEnd) {
      const impact = 1 - (fighter.age - move.startup) / (contactEnd - move.startup);
      return { cel: motion.contact, x: 2.6 * impact, angle: motion.lean ?? 0, height: motion.height ?? 1 };
    }
    return { cel: fighter.y < 0 ? 'jump' : motion.ready, angle: -.04 };
  }

  switch (fighter.pose) {
    case 'walk': {
      const phase = tick % 16;
      const direction = Math.sign(fighter.vx * fighter.face) || 1;
      return { cel: phase % 8 < 5 ? 'walk' : 'idle', angle: (phase < 8 ? .04 : -.03) * direction,
        y: -(Math.sin(phase * Math.PI / 8) ** 2) * 2 };
    }
    case 'guard': return { cel: 'idle', angle: -.12, height: .94 };
    case 'lowGuard':
    case 'crouch': return { cel: 'crouch' };
    case 'jump': return { cel: 'jump', angle: fighter.vy > 0 ? .06 : -.04 };
    case 'hurt': return { cel: 'hurt', angle: -Math.min(3, Math.abs(fighter.vx)) * .025 };
    case 'win': return { cel: 'win' };
    case 'ko': return { cel: 'ko' };
    default: return { cel: 'idle', height: reducedMotion ? 1 : 1 + Math.sin(tick * .16) * .012 };
  }
}

export function loadFighterSprites() {
  const sheetsFor = (atlases, folder) => Object.fromEntries(Object.keys(atlases).map(id => {
    const image = new Image();
    image.src = `/assets/${folder}/${id}.webp`;
    return [id, image];
  }));
  const sheets = sheetsFor(SPRITE_ATLASES, 'combat');
  const techniqueSheets = sheetsFor(TECHNIQUE_ATLASES, 'techniques');

  return function drawFighter(ctx, fighter, tick, x, y, reducedMotion, opacity = 1) {
    const techniqueSheet = techniqueSheets[fighter.id];
    const inTechnique = fighter.pose === 'technique' && techniqueSheet?.naturalWidth;
    const sheet = inTechnique ? techniqueSheet : sheets[fighter.id];
    if (!sheet?.complete || !sheet.naturalWidth) return;
    const pose = inTechnique ? { y: techniqueLift(fighter) } : poseAt(fighter, tick, reducedMotion);
    const frames = inTechnique ? TECHNIQUE_ATLASES[fighter.id] : SPRITE_ATLASES[fighter.id];
    const index = inTechnique ? Math.max(0, TECHNIQUES[fighter.id].cels.findLastIndex(age => age <= fighter.age)) : poses[pose.cel];
    const [left, top, width, height, anchor] = frames[index];
    const scale = .5;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(fighter.face, 1);
    ctx.translate(pose.x ?? 0, pose.y ?? 0);
    if (pose.angle) ctx.rotate(pose.angle);
    const drawHeight = height * scale * (pose.height ?? 1);
    ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = opacity;
    ctx.drawImage(sheet, left, top, width, height, -anchor * scale, -drawHeight, width * scale, drawHeight);
    ctx.restore();
  };
}

function techniqueLift(fighter) {
  if (fighter.id !== 'sol' || fighter.age < 8 || fighter.age >= 22) return 0;
  return -Math.sin((fighter.age - 8) * Math.PI / 14) * 23;
}
