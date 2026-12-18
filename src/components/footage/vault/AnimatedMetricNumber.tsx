import React from 'react';
import { CountUpNumber } from '../../ui/CountUpNumber';

export interface AnimatedMetricNumberProps {
  value: number;
  className?: string;
  suffix?: string;
  prefix?: string;
  decimals?: number;
  formatNumber?: boolean;
  durationSec?: number;
}

/**
 * Smooth Count-Up Metric Number for Footage Vault KPI cards & result bars.
 */
export const AnimatedMetricNumber: React.FC<AnimatedMetricNumberProps> = ({
  value,
  className = '',
  suffix = '',
  prefix = '',
  decimals = 0,
  formatNumber = true,
  durationSec,
}) => {
  return (
    <CountUpNumber
      value={value}
      prefix={prefix}
      suffix={suffix}
      decimals={decimals}
      formatNumber={formatNumber}
      durationSec={durationSec}
      className={className}
    />
  );
};
