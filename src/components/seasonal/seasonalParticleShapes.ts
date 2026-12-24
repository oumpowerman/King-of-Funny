import { SeasonalParticleKind } from '../../types/seasonalTheme.types';

export function drawSeasonalParticleShape(
  ctx: CanvasRenderingContext2D,
  kind: SeasonalParticleKind,
  size: number,
  color: string,
  alpha: number
): void {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.strokeStyle = color;

  switch (kind) {
    case 'SNOWFLAKE': {
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.45, 0, Math.PI * 2);
      ctx.fill();
      if (size >= 6) {
        ctx.lineWidth = 1;
        ctx.beginPath();
        const r = size * 0.68;
        ctx.moveTo(-r, 0);
        ctx.lineTo(r, 0);
        ctx.moveTo(0, -r);
        ctx.lineTo(0, r);
        ctx.stroke();
      }
      break;
    }

    case 'STAR_CONFETTI': {
      const outer = size * 0.65;
      const inner = size * 0.25;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const angle = (i * Math.PI) / 2;
        const ox = Math.cos(angle) * outer;
        const oy = Math.sin(angle) * outer;
        const ia = angle + Math.PI / 4;
        const ix = Math.cos(ia) * inner;
        const iy = Math.sin(ia) * inner;
        if (i === 0) ctx.moveTo(ox, oy);
        else ctx.lineTo(ox, oy);
        ctx.lineTo(ix, iy);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'GOLD_BLOSSOM': {
      ctx.beginPath();
      ctx.ellipse(0, 0, size * 0.55, size * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'ROSE_PETAL': {
      const r = size * 0.55;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.7);
      ctx.bezierCurveTo(-r * 1.1, -r * 0.1, -r * 0.5, -r, 0, -r * 0.35);
      ctx.bezierCurveTo(r * 0.5, -r, r * 1.1, -r * 0.1, 0, r * 0.7);
      ctx.fill();
      break;
    }

    case 'WATER_DROP': {
      const r = size * 0.48;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.2);
      ctx.quadraticCurveTo(r * 0.9, r * 0.2, 0, r);
      ctx.quadraticCurveTo(-r * 0.9, r * 0.2, 0, -r * 1.2);
      ctx.fill();
      break;
    }

    case 'AUTUMN_SPARK': {
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.6);
      ctx.lineTo(size * 0.48, 0);
      ctx.lineTo(0, size * 0.6);
      ctx.lineTo(-size * 0.48, 0);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'LANTERN_GLOW': {
      // Soft glowing firefly / krathong candle orb
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = alpha * 0.4;
      ctx.beginPath();
      ctx.arc(0, 0, size * 1.05, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }
}
