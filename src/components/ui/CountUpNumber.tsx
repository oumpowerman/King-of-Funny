import React, { useEffect, useMemo, useRef, useState } from 'react';
import { animate, useReducedMotion } from 'motion/react';

export interface CountUpNumberProps {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  formatNumber?: boolean;
  maxCap?: number;
  durationSec?: number;
  countOnMount?: boolean;
  className?: string;
}

const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

function computeAdaptiveDuration(delta: number): number {
  const absDelta = Math.abs(delta);
  if (absDelta <= 0) return 0;
  if (absDelta <= 5) return 0.45;
  if (absDelta <= 30) return 0.58;
  if (absDelta <= 150) return 0.7;
  if (absDelta <= 600) return 0.8;
  return 0.9;
}

function formatMetricValue(
  raw: number,
  decimals: number,
  formatter: Intl.NumberFormat,
  maxCap?: number,
  actualTarget?: number
): string {
  const safeVal = Number.isFinite(raw) ? raw : 0;
  if (maxCap !== undefined && actualTarget !== undefined && actualTarget > maxCap) {
    const clamped = Math.min(safeVal, maxCap);
    const factor = Math.pow(10, decimals);
    const rounded = Math.round(clamped * factor) / factor;
    if (rounded >= maxCap) {
      return `${formatter.format(maxCap)}+`;
    }
    return formatter.format(rounded);
  }
  const factor = Math.pow(10, decimals);
  const rounded = Math.round(safeVal * factor) / factor;
  // Avoid "-0" display
  const normalized = Object.is(rounded, -0) ? 0 : rounded;
  return formatter.format(normalized);
}

/**
 * Leaf-isolated smooth eased count-up numeric display.
 * - Counts smoothly from 0 -> target on mount (`countOnMount = true`).
 * - Smoothly glides from current displayed number -> new target on subsequent updates.
 * - Updates only this tiny leaf span on frame changes, keeping parent dashboards & lists fast.
 */
export const CountUpNumber: React.FC<CountUpNumberProps> = React.memo(
  ({
    value,
    decimals = 0,
    prefix = '',
    suffix = '',
    formatNumber = true,
    maxCap,
    durationSec,
    countOnMount = true,
    className = '',
  }) => {
    const shouldReduceMotion = useReducedMotion();
    const safeTarget = Number.isFinite(value) ? value : 0;
    const effectiveTarget =
      maxCap !== undefined ? Math.min(safeTarget, maxCap) : safeTarget;

    const formatter = useMemo(
      () =>
        new Intl.NumberFormat('en-US', {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
          useGrouping: formatNumber,
        }),
      [decimals, formatNumber]
    );

    const startInitial = shouldReduceMotion || !countOnMount ? effectiveTarget : 0;
    const currentNumericRef = useRef<number>(startInitial);
    const lastFormattedRef = useRef<string>(
      formatMetricValue(startInitial, decimals, formatter, maxCap, safeTarget)
    );

    const [displayText, setDisplayText] = useState<string>(lastFormattedRef.current);

    useEffect(() => {
      if (shouldReduceMotion) {
        currentNumericRef.current = effectiveTarget;
        const snapped = formatMetricValue(
          effectiveTarget,
          decimals,
          formatter,
          maxCap,
          safeTarget
        );
        if (snapped !== lastFormattedRef.current) {
          lastFormattedRef.current = snapped;
          setDisplayText(snapped);
        }
        return;
      }

      const startValue = currentNumericRef.current;
      if (startValue === effectiveTarget) {
        const synced = formatMetricValue(
          effectiveTarget,
          decimals,
          formatter,
          maxCap,
          safeTarget
        );
        if (synced !== lastFormattedRef.current) {
          lastFormattedRef.current = synced;
          setDisplayText(synced);
        }
        return;
      }

      const duration =
        durationSec !== undefined
          ? durationSec
          : computeAdaptiveDuration(effectiveTarget - startValue);

      const controls = animate(startValue, effectiveTarget, {
        duration,
        ease: EASE_OUT_EXPO,
        onUpdate: (latest) => {
          currentNumericRef.current = latest;
          const formatted = formatMetricValue(
            latest,
            decimals,
            formatter,
            maxCap,
            safeTarget
          );
          if (formatted !== lastFormattedRef.current) {
            lastFormattedRef.current = formatted;
            setDisplayText(formatted);
          }
        },
        onComplete: () => {
          currentNumericRef.current = effectiveTarget;
          const finalFormatted = formatMetricValue(
            effectiveTarget,
            decimals,
            formatter,
            maxCap,
            safeTarget
          );
          if (finalFormatted !== lastFormattedRef.current) {
            lastFormattedRef.current = finalFormatted;
            setDisplayText(finalFormatted);
          }
        },
      });

      return () => {
        controls.stop();
      };
    }, [
      effectiveTarget,
      safeTarget,
      decimals,
      formatter,
      maxCap,
      durationSec,
      shouldReduceMotion,
    ]);

    return (
      <span className={`font-mono tabular-nums ${className}`}>
        {prefix}
        {displayText}
        {suffix}
      </span>
    );
  }
);

CountUpNumber.displayName = 'CountUpNumber';
