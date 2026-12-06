import { TECHNIQUES } from './techniques.js';
import { ROSTER } from './roster.js';

function ring(ctx, x, y, width, height, thickness, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = thickness;
  ctx.beginPath();
  ctx.ellipse(x, y, width, height, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function wedge(ctx, points, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fill();
}

function rosette(ctx, x, y, radius, angle, color) {
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = angle + i * Math.PI / 8;
    const r = i % 2 ? radius * .55 : radius;
    const point = [x + Math.cos(a) * r, y + Math.sin(a) * r];
    if (i === 0) ctx.moveTo(...point);
    else ctx.lineTo(...point);
  }
  ctx.closePath();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

export function drawCrescent(ctx, radius, color, glow) {
  ctx.beginPath();
  ctx.moveTo(-radius * .30, -radius);
  ctx.bezierCurveTo(radius * 1.55, -radius * .75, radius * 1.55, radius * .75, -radius * .30, radius);
  ctx.bezierCurveTo(radius * .73, radius * .46, radius * .73, -radius * .46, -radius * .30, -radius);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = glow;
  ctx.lineWidth = 1.1;
  ctx.stroke();
}

export function drawTechniqueEffect(ctx, effect, progress) {
  const { color, glow } = ROSTER[effect.fighter];
  const shape = effect.shape ?? TECHNIQUES[effect.fighter].effect;
  const fade = 1 - progress;
  ctx.globalAlpha = fade * .86;
  if (effect.kind === 'techniqueCharge') {
    if (shape === 'lattice') {
      rosette(ctx, 0, -7, 21 + progress * 7, progress * .6, glow);
      ring(ctx, 0, 0, 26 - progress * 5, 7, 1.2, color);
    } else if (shape === 'smite') {
      ctx.globalAlpha = .48 + progress * .36;
      ring(ctx, 0, 0, 28 - progress * 9, 9 - progress * 3, 1.3, color);
      ring(ctx, 0, 0, 21 - progress * 7, 6, .8, glow);
    } else {
      ring(ctx, 0, 1, 13 + progress * 30, 3 + progress * 4, 1.5, glow);
    }
    return;
  }

  switch (shape) {
    case 'sand':
    case 'sand-burst': {
      const burst = shape === 'sand-burst';
      const center = burst ? 0 : 43;
      const span = burst ? 69 : 45;
      ring(ctx, center, 0, 13 + progress * span, 4 + progress * 12, 2.6 * fade, color);
      if (!burst) rosette(ctx, center, -35, 18 + progress * 34, progress * 1.5, glow);
      for (let i = 0; i < 14; i++) {
        const angle = i * 2.4 + progress * 7;
        const reach = 9 + progress * span;
        const x = center + Math.cos(angle) * reach;
        const y = -5 + Math.sin(angle) * reach * .26 - (i % 5) * fade * (burst ? 4 : 10);
        wedge(ctx, [[x - 4, y + 2], [x + 3, y - 1], [x + 1, y + 3]], i % 3 ? color : glow);
      }
      break;
    }
    case 'lattice': {
      rosette(ctx, 0, -38, 22 + progress * 28, progress * (effect.beat ? -1.7 : 1.7), glow);
      ring(ctx, 0, 0, 16 + progress * 24, 5 + progress * 7, 1.9 * fade, color);
      ctx.translate((effect.beat ? -15 : 14) * fade, -40);
      ctx.rotate((effect.beat ? -.5 : .5) + progress * 1.15);
      drawCrescent(ctx, 20 + progress * 18, color, glow);
      break;
    }
    case 'sword': {
      const angle = [-.45, .06, .47][effect.beat] ?? 0;
      ctx.translate(26 + progress * 8, -48);
      ctx.rotate(angle);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-27, -23);
      ctx.quadraticCurveTo(43, -15, 39, 24);
      ctx.quadraticCurveTo(35, -2, -27, -23);
      ctx.fill();
      ctx.lineWidth = 1.7;
      ctx.strokeStyle = glow;
      ctx.beginPath();
      ctx.moveTo(-26,-23);
      ctx.quadraticCurveTo(46,-12,39,24);
      ctx.stroke();
      break;
    }
    case 'smite': {
      const width = 9 + progress * 14;
      const gradient = ctx.createLinearGradient(-width, 0, width, 0);
      gradient.addColorStop(0, '#a069ff00');
      gradient.addColorStop(.5, glow);
      gradient.addColorStop(1, '#a069ff00');
      ctx.fillStyle = gradient;
      ctx.fillRect(-width, -228, width * 2, 228);
      wedge(ctx, [[-width,0],[0,-24],[width,0],[0,7]], glow);
      ring(ctx, 0, 0, 12 + progress * 29, 4 + progress * 8, 2 * fade, color);
      break;
    }
    case 'frost': {
      ring(ctx, 0, -5, 16 + progress * 75, 4 + progress * 14, 2.5 * fade, glow);
      for (let index = -4; index <= 4; index++) {
        const x = index * (11 + progress * 9);
        const rise = Math.sin(Math.PI * Math.min(1, progress * 1.35)) * (20 - Math.abs(index) * 2);
        wedge(ctx, [[x - 5,0],[x + 1,-rise-8],[x + 7,0]], index % 2 ? color : glow);
      }
      break;
    }
    case 'hammer':
    case 'pound': {
      const hammer = shape === 'hammer';
      const center = hammer ? 35 : 12;
      ring(ctx, center, 0, 9 + progress * 63, 2 + progress * 12, 3.8 * fade, glow);
      if (!hammer) ring(ctx, center, -2, 5 + progress * 42, 2 + progress * 9, 1.6 * fade, color);
      for (let i = -3; i <= 4; i++) {
        const x = center + i * (8 + progress * 10);
        const y = -Math.sin(Math.PI * progress) * (19 + Math.abs(i % 3) * 7);
        wedge(ctx, [[x - 4, y - 2],[x + 2,y - 8],[x + 5,y+3]], i % 2 ? color : glow);
      }
      break;
    }
    case 'trail': {
      ctx.strokeStyle = glow;
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 6; i++) {
        const x = -34 + i * 6 + progress * 32;
        const y = -23 - i * 5;
        ctx.beginPath();
        ctx.moveTo(x - 23, y + 3);
        ctx.lineTo(x, y - 2);
        ctx.lineTo(x + 7, y + 1);
        ctx.lineTo(x + 22, y - 5);
        ctx.stroke();
      }
      break;
    }
  }
}
