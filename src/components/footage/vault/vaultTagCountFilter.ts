import { isStagingTagId } from '../../../services/seedData';
import type { ComputedFootage } from '../../../types/footage.types';
import type { CategoryTag } from '../../../types/tag.types';

export type FootageTagCountFilter = 'ALL' | 'ZERO' | 'ONE' | 'TWO' | 'THREE_PLUS';

export interface VaultTagCountSummary {
  all: number;
  zero: number;
  one: number;
  two: number;
  threePlus: number;
}

/**
 * Counts unique, active (non-staging, existing) tags assigned to a footage item
 * across all tiers (Tier 1 + Tier 2 + Tier 3).
 */
export function getFootageRealTagCount(
  footage: Pick<ComputedFootage, 'tags'>,
  tagMap: Record<string, CategoryTag>
): number {
  const tags = footage.tags;
  if (!tags || tags.length === 0) return 0;

  let count = 0;
  let seen: Set<string> | null = null;

  for (let i = 0; i < tags.length; i++) {
    const tid = tags[i];
    if (!tid || isStagingTagId(tid) || !tagMap[tid]) continue;
    if (tags.length > 1) {
      if (!seen) seen = new Set<string>();
      if (seen.has(tid)) continue;
      seen.add(tid);
    }
    count++;
  }

  return count;
}

export function matchesFootageTagCountFilter(
  realTagCount: number,
  filter: FootageTagCountFilter
): boolean {
  if (filter === 'ALL') return true;
  if (filter === 'ZERO') return realTagCount === 0;
  if (filter === 'ONE') return realTagCount === 1;
  if (filter === 'TWO') return realTagCount === 2;
  return realTagCount >= 3;
}

export function computeVaultTagCountSummary(
  items: readonly ComputedFootage[],
  tagMap: Record<string, CategoryTag>
): VaultTagCountSummary {
  let zero = 0;
  let one = 0;
  let two = 0;
  let threePlus = 0;

  for (let i = 0; i < items.length; i++) {
    const count = getFootageRealTagCount(items[i], tagMap);
    if (count === 0) zero++;
    else if (count === 1) one++;
    else if (count === 2) two++;
    else threePlus++;
  }

  return {
    all: items.length,
    zero,
    one,
    two,
    threePlus,
  };
}
