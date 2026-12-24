import React, { useEffect, useRef } from 'react';
import { useReducedMotion } from 'motion/react';
import { useSeasonalTheme } from '../../context/SeasonalThemeContext';
import { getParticleIntensityMultiplier } from '../../utils/seasonalThemeUtils';
import { SeasonalSlotBoundary } from './SeasonalSlotBoundary';
import { drawSeasonalParticleShape } from './seasonalParticleShapes';

interface ParticleItem {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  rotation: number;
  rotationSpeed: number;
  swayPhase: number;
  swaySpeed: number;
  color: string;
}

const SeasonalParticlesCanvas: React.FC = () => {
  const { effectiveFestival, activeDefinition, particleIntensity } =
    useSeasonalTheme();
  const prefersReducedMotion = Boolean(useReducedMotion());
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const preset = activeDefinition.particles;
    if (
      effectiveFestival === 'NONE' ||
      particleIntensity === 'OFF' ||
      !preset ||
      prefersReducedMotion
    ) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let lastTime = performance.now();

    const syncCanvasSize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    syncCanvasSize();

    const multiplier = getParticleIntensityMultiplier(particleIntensity);
    const baseCount = width < 640 ? preset.mobileCount : preset.desktopCount;
    const count = Math.max(1, Math.round(baseCount * multiplier));

    const particles: ParticleItem[] = Array.from({ length: count }, (_, idx) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * preset.driftSpeed,
      vy: (0.65 + Math.random() * 0.7) * preset.fallSpeed * (preset.riseUp ? -1 : 1),
      size:
        preset.minSize + Math.random() * (preset.maxSize - preset.minSize),
      alpha: preset.maxAlpha * (0.45 + Math.random() * 0.55),
      rotation: Math.random() * Math.PI * 2,
      rotationSpeed: (Math.random() - 0.5) * 0.025,
      swayPhase: Math.random() * Math.PI * 2,
      swaySpeed: 0.012 + Math.random() * 0.018,
      color: preset.colors[idx % preset.colors.length],
    }));

    const renderFrame = (now: number) => {
      if (document.hidden) {
        lastTime = now;
        rafId = window.requestAnimationFrame(renderFrame);
        return;
      }

      const dtScale = Math.min((now - lastTime) / 16.667, 2.5);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.swayPhase += p.swaySpeed * dtScale;
        p.x += (p.vx + Math.sin(p.swayPhase) * 0.32) * dtScale;
        p.y += p.vy * dtScale;
        p.rotation += p.rotationSpeed * dtScale;

        if (preset.riseUp) {
          if (p.y < -16) {
            p.y = height + 16;
            p.x = Math.random() * width;
          }
        } else if (p.y > height + 16) {
          p.y = -16;
          p.x = Math.random() * width;
        }

        if (p.x < -20) p.x = width + 20;
        else if (p.x > width + 20) p.x = -20;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        drawSeasonalParticleShape(ctx, preset.kind, p.size, p.color, p.alpha);
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    const handleResize = () => {
      syncCanvasSize();
    };

    window.addEventListener('resize', handleResize);
    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, width, height);
    };
  }, [effectiveFestival, activeDefinition, particleIntensity, prefersReducedMotion]);

  if (
    effectiveFestival === 'NONE' ||
    particleIntensity === 'OFF' ||
    !activeDefinition.particles ||
    prefersReducedMotion
  ) {
    return null;
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[12]"
    />
  );
};

export const SeasonalParticlesOverlay: React.FC = () => (
  <SeasonalSlotBoundary>
    <SeasonalParticlesCanvas />
  </SeasonalSlotBoundary>
);
