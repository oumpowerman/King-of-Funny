import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useCMS } from '../../../context/CMSContext';
import { isCmsSupabaseConfigured } from '../../../firebase/cmsSupabaseConfig';
import {
  getFootageServerSearchAvailability,
  searchCmsFootagesPage,
  ServerFootageSearchResult,
} from '../../../firebase/cmsSupabaseFootageSearch';
import { isStagingGroupId, isStagingTagId } from '../../../services/seedData';
import { CooldownStatus, ComputedFootage, IngestionFlow } from '../../../types/footage.types';
import { CategoryTag } from '../../../types/tag.types';
import { DuplicateScanSummary } from '../../../utils/duplicateClusterScanner';
import { parseSmartSearchQuery } from '../../../utils/smartSearchEngine';
import { DateHierarchyFilterState } from '../../../utils/thaiDateHierarchy';
import type {
  FootageActionFilter,
  FootageLibrarySortBy,
} from '../../ui/SearchFilterBar';
import type { CategoryGroupOverviewItem } from './vault.types';
import type { FootagePunchlineFilter } from './vaultPunchlineFilter';
import type { FootageTagCountFilter } from './vaultTagCountFilter';

interface UseServerFootageVaultQueryParams {
  debouncedSearchQuery: string;
  tags: CategoryTag[];
  selectedTagFilter: string[];
  selectedGroupId: string | null;
  tagMatchMode: 'AND' | 'OR';
  activeGroupOverview: CategoryGroupOverviewItem | null;
  statusFilter: CooldownStatus | 'ALL';
  flowFilter: IngestionFlow | 'ALL';
  actionFilter: FootageActionFilter;
  punchlineFilter: FootagePunchlineFilter;
  tagCountFilter: FootageTagCountFilter;
  dateHierarchyFilter: DateHierarchyFilterState;
  sortBy: FootageLibrarySortBy;
  currentPage: number;
  pageSize: number;
  ready5CategoryIds: Set<string>;
  allNew5CategoryIds: Set<string>;
  smartMixCategoryIds: Set<string>;
  duplicateScan: DuplicateScanSummary;
  enabled?: boolean;
}

export function useServerFootageVaultQuery(
  params: UseServerFootageVaultQueryParams
) {
  const {
    computedFootage,
    computedFootageMap,
    episodes,
    settings,
    isCloudConnected,
    archiveSummaryStats,
    serverCounts,
  } = useCMS();

  // Only hit server pagination RPC when local memory does NOT already hold the full vault.
  // When all clips (e.g. 1,352 clips) are already hydrated locally, local filtering is instant (<5ms)
  // and avoids heavy Postgres view scans, dimmed cards, and statement-timeout spinner loops.
  const hasCompleteLocalVault =
    computedFootage.length > 0 &&
    !(
      typeof serverCounts?.totalFootage === 'number' &&
      serverCounts.totalFootage > computedFootage.length
    );
  const shouldQueryServer =
    (params.enabled ?? true) &&
    isCmsSupabaseConfigured() &&
    !hasCompleteLocalVault;

  const [serverResult, setServerResult] = useState<ServerFootageSearchResult | null>(
    null
  );
  const [isServerFetching, setIsServerFetching] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isServerModeActive, setIsServerModeActive] = useState<boolean>(
    () => shouldQueryServer && getFootageServerSearchAvailability() === 'ready'
  );
  const [retryToken, setRetryToken] = useState(0);

  const requestIdRef = useRef(0);
  const computedMapRef = useRef(computedFootageMap);
  computedMapRef.current = computedFootageMap;

  // Resolve search query tokens against tag names so searching a category name also matches tags on server
  const searchMatchedTagIds = useMemo(() => {
    const tokens = parseSmartSearchQuery(params.debouncedSearchQuery);
    if (tokens.length === 0) return [];
    const matched = new Set<string>();
    for (let i = 0; i < params.tags.length; i++) {
      const tag = params.tags[i];
      const lowerName = (tag.name || '').toLowerCase();
      const lowerSub = (tag.subCategory || '').toLowerCase();
      if (!lowerName && !lowerSub) continue;
      for (let j = 0; j < tokens.length; j++) {
        const tok = tokens[j];
        if (lowerName.includes(tok) || lowerSub.includes(tok)) {
          matched.add(tag.id);
          break;
        }
      }
    }
    return Array.from(matched);
  }, [params.debouncedSearchQuery, params.tags]);

  const stagingOnly = useMemo(
    () =>
      params.selectedTagFilter.some((tid) => isStagingTagId(tid)) ||
      isStagingGroupId(params.selectedGroupId),
    [params.selectedTagFilter, params.selectedGroupId]
  );

  const realTagIds = useMemo(
    () => params.selectedTagFilter.filter((tid) => Boolean(tid) && !isStagingTagId(tid)),
    [params.selectedTagFilter]
  );

  const groupTagIds = useMemo(() => {
    if (stagingOnly || realTagIds.length > 0 || !params.activeGroupOverview) {
      return [];
    }
    return Array.from(params.activeGroupOverview.groupFamilyTagIds);
  }, [stagingOnly, realTagIds.length, params.activeGroupOverview]);

  const ready5TagIds = useMemo(
    () => Array.from(params.ready5CategoryIds),
    [params.ready5CategoryIds]
  );
  const allNew5TagIds = useMemo(
    () => Array.from(params.allNew5CategoryIds),
    [params.allNew5CategoryIds]
  );
  const smartMixTagIds = useMemo(
    () => Array.from(params.smartMixCategoryIds),
    [params.smartMixCategoryIds]
  );
  const duplicateIds = useMemo(
    () =>
      params.actionFilter === 'DUPLICATES_ONLY'
        ? Object.keys(params.duplicateScan.itemClusterIndexById)
        : [],
    [params.actionFilter, params.duplicateScan.itemClusterIndexById]
  );

  const retryServerQuery = useCallback(() => {
    setServerError(null);
    setRetryToken((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!shouldQueryServer) {
      requestIdRef.current += 1;
      setIsServerModeActive(false);
      setIsServerFetching(false);
      setServerError(null);
      return;
    }

    const currentReqId = ++requestIdRef.current;
    let cancelled = false;

    const timer = window.setTimeout(async () => {
      if (cancelled || currentReqId !== requestIdRef.current) return;
      setIsServerFetching(true);
      setServerError(null);

      try {
        const res = await searchCmsFootagesPage(
          {
            searchQuery: params.debouncedSearchQuery,
            searchMatchedTagIds,
            tagIds: realTagIds,
            tagMatchMode: params.tagMatchMode,
            groupTagIds,
            stagingOnly,
            statusFilter: params.statusFilter,
            flowFilter: params.flowFilter,
            actionFilter: params.actionFilter,
            ready5TagIds,
            allNew5TagIds,
            smartMixTagIds,
            duplicateIds,
            punchlineFilter: params.punchlineFilter,
            tagCountFilter: params.tagCountFilter,
            dateHierarchyFilter: params.dateHierarchyFilter,
            sortBy: params.sortBy,
            page: params.currentPage,
            pageSize: params.pageSize,
          },
          computedMapRef.current
        );

        if (cancelled || currentReqId !== requestIdRef.current) return;

        if (!res) {
          setIsServerModeActive(false);
          setIsServerFetching(false);
          return;
        }

        setIsServerModeActive(true);
        setServerResult(res);
        setIsServerFetching(false);
      } catch (err) {
        if (cancelled || currentReqId !== requestIdRef.current) return;
        // If we already have local clips loaded, degrade cleanly to local instant mode instead of erroring
        if (computedFootage.length > 0) {
          setIsServerModeActive(false);
          setServerError(null);
          setIsServerFetching(false);
          return;
        }
        const message =
          err instanceof Error && err.message
            ? err.message
            : 'ไม่สามารถค้นหาฟุตเทจจากเซิร์ฟเวอร์ได้ในขณะนี้';
        setServerError(message);
        setIsServerFetching(false);
      }
    }, 80);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    shouldQueryServer,
    params.debouncedSearchQuery,
    searchMatchedTagIds,
    realTagIds,
    params.tagMatchMode,
    groupTagIds,
    stagingOnly,
    params.statusFilter,
    params.flowFilter,
    params.actionFilter,
    ready5TagIds,
    allNew5TagIds,
    smartMixTagIds,
    duplicateIds,
    params.punchlineFilter,
    params.tagCountFilter,
    params.dateHierarchyFilter,
    params.sortBy,
    params.currentPage,
    params.pageSize,
    computedFootage.length,
    episodes.length,
    settings.cooldownDays,
    settings.greenReadyDays,
    settings.maxTotalUsageCount,
    settings.maxUsagePer90Days,
    settings.yellowTotalUsageCount,
    isCloudConnected,
    archiveSummaryStats?.lastMutationAt,
    retryToken,
  ]);

  // Keep local usageHistory / coUsedWithMap fresh when local computedFootageMap updates
  const enrichedServerItems = useMemo<ComputedFootage[]>(() => {
    if (!serverResult) return [];
    return serverResult.items.map((item) => {
      const local = computedFootageMap[item.id];
      if (!local) return item;
      return {
        ...local,
        version: item.version ?? local.version,
        updatedAt: item.updatedAt ?? local.updatedAt,
      };
    });
  }, [serverResult, computedFootageMap]);

  return {
    isServerModeActive,
    isServerFetching,
    isInitialServerLoading: isServerModeActive && isServerFetching && !serverResult,
    serverError,
    serverResult,
    enrichedServerItems,
    retryServerQuery,
  };
}
