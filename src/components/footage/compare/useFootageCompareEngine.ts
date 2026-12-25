import { useEffect, useMemo, useState } from 'react';
import { ComputedFootage } from '../../../types/footage.types';
import { CategoryTag } from '../../../types/tag.types';
import { isCmsSupabaseConfigured } from '../../../firebase/cmsSupabaseConfig';
import {
  FootageSimilarityIndex,
  searchSimilarFootages,
  SimilarFootageCandidate,
} from '../../../utils/footageSimilarityIndex';
import { searchSimilarFootagesInCloud } from '../../../services/footageSimilarityCloudService';

export interface IncomingCompareTarget {
  title: string;
  originalUrl?: string;
  driveFileUrl?: string;
  durationSec?: number;
  tags?: string[];
  sourceLabel?: string;
  isSelectedForImport?: boolean;
}

export type CompareFilterTab = 'ALL' | 'EXACT' | 'HIGH' | 'SAME_CATEGORY';

interface UseFootageCompareEngineOptions {
  isActive: boolean;
  incoming: IncomingCompareTarget | null;
  similarityIndex: FootageSimilarityIndex;
  allFootage: ComputedFootage[];
  tags: CategoryTag[];
  /** Reset local search/cloud results when incoming URL/title identity changes (e.g. Drive modal switch) */
  resetOnTargetChange?: boolean;
}

export function useFootageCompareEngine({
  isActive,
  incoming,
  similarityIndex,
  allFootage,
  tags,
  resetOnTargetChange = true,
}: UseFootageCompareEngineOptions) {
  const [manualQuery, setManualQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<CompareFilterTab>('ALL');
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [cloudCandidates, setCloudCandidates] = useState<SimilarFootageCandidate[]>([]);
  const [hasRunCloud, setHasRunCloud] = useState(false);

  const supabaseEnabled = isCmsSupabaseConfigured();

  // Clear stale cloud state when target changes or panel closes
  useEffect(() => {
    if (!isActive) {
      setManualQuery('');
      setActiveFilter('ALL');
      setCloudError(null);
      setCloudCandidates([]);
      setHasRunCloud(false);
    }
  }, [isActive]);

  useEffect(() => {
    if (isActive && resetOnTargetChange) {
      setManualQuery('');
      setActiveFilter('ALL');
      setCloudError(null);
      setCloudCandidates([]);
      setHasRunCloud(false);
    }
  }, [
    isActive,
    resetOnTargetChange,
    incoming?.title,
    incoming?.driveFileUrl,
    incoming?.originalUrl,
  ]);

  const tagNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of tags) {
      map.set(t.id, t.name);
    }
    return map;
  }, [tags]);

  const localLookupById = useMemo(() => {
    const map = new Map<string, ComputedFootage>();
    for (const f of allFootage) {
      map.set(f.id, f);
    }
    return map;
  }, [allFootage]);

  const localResult = useMemo(() => {
    if (!isActive || !incoming) {
      return {
        candidates: [] as SimilarFootageCandidate[],
        exactCount: 0,
        highCount: 0,
        moderateCount: 0,
        totalScanned: similarityIndex.docs.length,
        elapsedMs: 0,
      };
    }

    return searchSimilarFootages(
      similarityIndex,
      {
        title: incoming.title,
        originalUrl: incoming.originalUrl,
        driveFileUrl: incoming.driveFileUrl,
        durationSec: incoming.durationSec,
        tags: incoming.tags,
        extraSearchText: manualQuery.trim() || undefined,
      },
      {
        limit: 30,
        minScore: manualQuery.trim() ? 24 : 34,
      }
    );
  }, [isActive, incoming, similarityIndex, manualQuery]);

  const mergedCandidates = useMemo(() => {
    if (cloudCandidates.length === 0) return localResult.candidates;
    const byId = new Map<string, SimilarFootageCandidate>();
    for (const c of localResult.candidates) {
      byId.set(c.footage.id, c);
    }
    for (const cc of cloudCandidates) {
      const existing = byId.get(cc.footage.id);
      if (!existing || cc.score > existing.score) {
        byId.set(cc.footage.id, cc);
      }
    }
    return Array.from(byId.values())
      .sort((a, b) => b.score - a.score)
      .slice(0, 35);
  }, [localResult.candidates, cloudCandidates]);

  const counts = useMemo(() => {
    let exact = 0;
    let high = 0;
    let sameCat = 0;
    for (const c of mergedCandidates) {
      if (c.level === 'EXACT_MEDIA') exact++;
      else if (c.level === 'HIGH_SIMILARITY') high++;
      if (c.reasons.includes('SAME_CATEGORY')) sameCat++;
    }
    return { total: mergedCandidates.length, exact, high, sameCat };
  }, [mergedCandidates]);

  const visibleCandidates = useMemo(() => {
    if (activeFilter === 'ALL') return mergedCandidates;
    if (activeFilter === 'EXACT') {
      return mergedCandidates.filter((c) => c.level === 'EXACT_MEDIA');
    }
    if (activeFilter === 'HIGH') {
      return mergedCandidates.filter(
        (c) => c.level === 'HIGH_SIMILARITY' || c.level === 'EXACT_MEDIA'
      );
    }
    return mergedCandidates.filter((c) => c.reasons.includes('SAME_CATEGORY'));
  }, [mergedCandidates, activeFilter]);

  const incomingHasAnyInput = Boolean(
    incoming &&
      (incoming.title.trim() ||
        incoming.originalUrl?.trim() ||
        incoming.driveFileUrl?.trim() ||
        manualQuery.trim())
  );

  const handleRunCloudDeepCheck = async () => {
    if (!incoming || cloudLoading) return;
    setCloudLoading(true);
    setCloudError(null);
    try {
      const outcome = await searchSimilarFootagesInCloud({
        title: manualQuery.trim() || incoming.title,
        originalUrl: incoming.originalUrl,
        driveFileUrl: incoming.driveFileUrl,
        limit: 25,
        localLookupById,
      });
      setHasRunCloud(true);
      if (outcome.errorMessage) {
        setCloudError(outcome.errorMessage);
      } else {
        setCloudCandidates(outcome.candidates);
      }
    } catch (err) {
      setCloudError(
        err instanceof Error ? err.message : 'ไม่สามารถค้นหาจากฐานข้อมูลกลางได้'
      );
    } finally {
      setCloudLoading(false);
    }
  };

  return {
    manualQuery,
    setManualQuery,
    activeFilter,
    setActiveFilter,
    cloudLoading,
    cloudError,
    hasRunCloud,
    supabaseEnabled,
    tagNameById,
    localResult,
    mergedCandidates,
    counts,
    visibleCandidates,
    incomingHasAnyInput,
    handleRunCloudDeepCheck,
  };
}
