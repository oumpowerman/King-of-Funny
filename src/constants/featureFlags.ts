/**
 * Central Feature Flags
 * ---------------------------------------------------------------------------
 * Single source of truth for enabling/disabling optional workspace modules
 * consistently across all teammates and devices (never stored in localStorage).
 *
 * See `/ARCHIVED_FEATURES.md` for full context and restoration instructions.
 */
export const FEATURE_FLAGS = {
  /**
   * 1:N Source Splitter ("หั่นคลิปยาว")
   * Retired from active navigation and entry points on 2026-12-22.
   * All underlying RawSource data, historical SPLIT_1_TO_N footage metadata,
   * and dormant UI modules remain intact so toggling this back to `true`
   * restores the full 1:N workflow immediately.
   */
  SOURCE_SPLITTER_ENABLED: false,
} as const;
