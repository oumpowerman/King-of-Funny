import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useSeasonalTheme } from '../../context/SeasonalThemeContext';
import {
  SeasonalCelebrationEvent,
  subscribeSeasonalCelebration,
} from '../../utils/seasonalCelebrationBus';
import { drawSeasonalParticleShape } from './seasonalParticleShapes';
import { SeasonalBrandCharm } from './SeasonalBrandCharm';
import { SeasonalSlotBoundary } from './SeasonalSlotBoundary';

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  rotationSpeed: number;
  color: string;
  life: number;
  maxLife: number;
}

const SeasonalCelebrationOverlayInner: React.FC = () => {
  const { effectiveFestival, activeDefinition, customTheme } = useSeasonalTheme();
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [activeEvent, setActiveEvent] =
    useState<SeasonalCelebrationEvent | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const effectiveFestivalRef = useRef(effectiveFestival);
  effectiveFestivalRef.current = effectiveFestival;

  useEffect(() => {
    let dismissTimer: number | undefined;
    const unsubscribe = subscribeSeasonalCelebration((event) => {
      if (effectiveFestivalRef.current === 'NONE') {
        return;
      }
      setActiveEvent(event);
      window.clearTimeout(dismissTimer);
      dismissTimer = window.setTimeout(() => {
        setActiveEvent(null);
      }, 2800);
    });

    return () => {
      window.clearTimeout(dismissTimer);
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!activeEvent || effectiveFestival === 'NONE' || prefersReducedMotion) {
      return;
    }

    const preset = activeDefinition.particles;
    const canvas = canvasRef.current;
    if (!preset || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const originX = width >= 768 ? width - 160 : width * 0.5;
    const originY = height * 0.78;
    const count = width < 640 ? 28 : 44;

    const particles: BurstParticle[] = Array.from({ length: count }, (_, i) => {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.4;
      const speed = 5.5 + Math.random() * 6.5;
      return {
        x: originX + (Math.random() - 0.5) * 40,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.5,
        size: preset.minSize + 2 + Math.random() * 5,
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 0.14,
        color: preset.colors[i % preset.colors.length],
        life: 0,
        maxLife: 70 + Math.random() * 35,
      };
    });

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dtScale = Math.min((now - lastTime) / 16.667, 2);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);
      let alive = 0;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.life += dtScale;
        if (p.life >= p.maxLife) continue;
        alive++;

        p.x += p.vx * dtScale;
        p.y += p.vy * dtScale;
        p.vy += 0.22 * dtScale; // smooth gravity arc
        p.vx *= 0.99;
        p.rotation += p.rotationSpeed * dtScale;

        const progress = p.life / p.maxLife;
        const alpha = progress < 0.7 ? 0.9 : Math.max(0, (1 - progress) / 0.3) * 0.9;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        drawSeasonalParticleShape(ctx, preset.kind, p.size, p.color, alpha);
        ctx.restore();
      }

      if (alive > 0) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, width, height);
    };
  }, [activeEvent, effectiveFestival, activeDefinition, prefersReducedMotion]);

  if (effectiveFestival === 'NONE') {
    return null;
  }

  const def = activeDefinition;

  return (
    <>
      {activeEvent && !prefersReducedMotion && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[55]"
        />
      )}

      <AnimatePresence>
        {activeEvent && (
          <motion.div
            key={activeEvent.timestamp}
            role="status"
            aria-live="polite"
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 16, scale: 0.96 }
            }
            animate={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 1, y: 0, scale: 1 }
            }
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 10, scale: 0.97 }
            }
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-[60] max-w-[320px] ios-glass-modal border border-white/95 wood:border-[#D7C3A8] rounded-2xl px-3.5 py-2.5 flex items-center gap-3 shadow-lg"
          >
            <div className="relative w-9 h-9 rounded-xl bg-white/90 wood:bg-[#FFFDF9] border border-slate-200/80 wood:border-[#DFD2C0] flex items-center justify-center shrink-0">
              <span
                className="w-3.5 h-3.5 rounded-full"
                style={{ backgroundColor: def.iosGlassPalette.primaryHex }}
              />
              <SeasonalBrandCharm
                festival={effectiveFestival}
                size="sm"
                customStickerUrl={
                  effectiveFestival === 'CUSTOM' ? customTheme.stickerUrl : undefined
                }
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-slate-900 wood:text-[#2C221A] truncate">
                {def.celebrationTitle}
              </div>
              <div className="text-[11px] font-mono tabular-nums text-slate-600 wood:text-[#6B5B4D] truncate">
                {activeEvent.episodeId} · {activeEvent.title}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export const SeasonalCelebrationOverlay: React.FC = () => (
  <SeasonalSlotBoundary>
    <SeasonalCelebrationOverlayInner />
  </SeasonalSlotBoundary>
);
