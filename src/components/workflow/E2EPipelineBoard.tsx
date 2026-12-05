import React, { useMemo, useState } from 'react';
import { CategoryMatrixStat, useCMS } from '../../context/CMSContext';
import { ComputedFootage } from '../../types/footage.types';
import { PaginationBar } from '../ui/PaginationBar';
import {
  Col1ReadinessFilter,
  FootageSortMode,
  sortUsableFootages,
} from './pipeline/pipeline.types';
import { PipelineHeaderBanner } from './pipeline/PipelineHeaderBanner';
import { PipelineCategoryFilterBar } from './pipeline/PipelineCategoryFilterBar';
import { PipelineIncompleteFootageList } from './pipeline/PipelineIncompleteFootageList';
import { PipelineCategoryCapacityCard } from './pipeline/PipelineCategoryCapacityCard';
import { PipelineInProductionColumn } from './pipeline/PipelineInProductionColumn';
import { PipelinePublishedColumn } from './pipeline/PipelinePublishedColumn';

export const E2EPipelineBoard: React.FC = () => {
  const {
    categoryMatrix,
    untaggedFootages,
    missingDriveFootages,
    episodes,
    settings,
    setActiveTab,
    setSelectedTagFilter,
    setTraceabilityFootageId,
    setSelectedEpisodeDetailId,
    updateEpisodeWorkflowStage,
    launchEpisodeBuilderForCategory,
  } = useCMS();

  // Column 1 Filter, Sort & Pagination State
  const [col1Filter, setCol1Filter] = useState<Col1ReadinessFilter>('ALL_CATEGORIES');
  const [footageSortMode, setFootageSortMode] = useState<FootageSortMode>('REST_DAYS_DESC');
  const [expandedTagId, setExpandedTagId] = useState<string | null>(
    categoryMatrix[0]?.tag.id || null
  );
  const [col1Page, setCol1Page] = useState(1);
  const [col1PageSize, setCol1PageSize] = useState(5);

  // Inner Category Footage Drawer Pagination
  const [drawerPageMap, setDrawerPageMap] = useState<Record<string, number>>({});

  // Column 2 & Column 3 Pagination State
  const [col2Page, setCol2Page] = useState(1);
  const [col2PageSize, setCol2PageSize] = useState(4);
  const [col3Page, setCol3Page] = useState(1);
  const [col3PageSize, setCol3PageSize] = useState(5);

  // Overall Category Readiness Summary
  const readyCategoriesCount = useMemo(
    () => categoryMatrix.filter((c) => c.usableCount >= 5).length,
    [categoryMatrix]
  );

  const totalProducibleEpisodes = useMemo(
    () => categoryMatrix.reduce((sum, c) => sum + c.producibleEpisodesCount, 0),
    [categoryMatrix]
  );

  const incompleteFootages = useMemo(() => {
    const map = new Map<string, ComputedFootage>();
    for (const ft of untaggedFootages) map.set(ft.id, ft);
    for (const ft of missingDriveFootages) map.set(ft.id, ft);
    return sortUsableFootages(Array.from(map.values()), footageSortMode);
  }, [untaggedFootages, missingDriveFootages, footageSortMode]);

  // Filtered & Sorted Categories for Column 1
  const filteredCategories = useMemo<CategoryMatrixStat[]>(() => {
    if (col1Filter === 'INCOMPLETE_FOOTAGE') return [];

    const filtered = categoryMatrix.filter((stat) => {
      // Show only Tier 1 Main categories in Column 1 primary cards
      if (stat.tag.tier === 2 && stat.tag.parentId) return false;
      if (col1Filter === 'READY_5_PLUS') return stat.usableCount >= 5;
      if (col1Filter === 'RECIPE_ALL_NEW') return stat.canMakeAllNew5;
      if (col1Filter === 'RECIPE_SMART_MIX') return stat.canMakeMix2New3Fresh;
      if (col1Filter === 'ACCUMULATING_UNDER_5') return stat.usableCount < 5;
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (b.producibleEpisodesCount !== a.producibleEpisodesCount) {
        return b.producibleEpisodesCount - a.producibleEpisodesCount;
      }
      return b.usableCount - a.usableCount;
    });
  }, [categoryMatrix, col1Filter]);

  const paginatedCategories = useMemo(() => {
    const start = (col1Page - 1) * col1PageSize;
    return filteredCategories.slice(start, start + col1PageSize);
  }, [filteredCategories, col1Page, col1PageSize]);

  const paginatedIncompleteFootages = useMemo(() => {
    const start = (col1Page - 1) * col1PageSize;
    return incompleteFootages.slice(start, start + col1PageSize);
  }, [incompleteFootages, col1Page, col1PageSize]);

  // Column 2: In-Production Episodes
  const inProductionEpisodes = useMemo(
    () => episodes.filter((ep) => ep.workflowStage !== '4_PUBLISHED'),
    [episodes]
  );

  const paginatedInProduction = useMemo(() => {
    const start = (col2Page - 1) * col2PageSize;
    return inProductionEpisodes.slice(start, start + col2PageSize);
  }, [inProductionEpisodes, col2Page, col2PageSize]);

  // Column 3: Published Episodes
  const publishedEpisodes = useMemo(
    () =>
      [...episodes]
        .filter((ep) => ep.workflowStage === '4_PUBLISHED')
        .sort((a, b) => b.publishDate.localeCompare(a.publishDate)),
    [episodes]
  );

  const paginatedPublished = useMemo(() => {
    const start = (col3Page - 1) * col3PageSize;
    return publishedEpisodes.slice(start, start + col3PageSize);
  }, [publishedEpisodes, col3Page, col3PageSize]);

  const handleCol1FilterChange = (nextFilter: Col1ReadinessFilter) => {
    setCol1Filter(nextFilter);
    setCol1Page(1);
  };

  const handleToggleIncompleteFilter = () => {
    handleCol1FilterChange(
      col1Filter === 'INCOMPLETE_FOOTAGE' ? 'ALL_CATEGORIES' : 'INCOMPLETE_FOOTAGE'
    );
  };

  const handleCreateNewEpisode = () => {
    setActiveTab('EPISODE_BUILDER');
  };

  const handleToggleExpand = (tagId: string) => {
    setExpandedTagId((prev) => (prev === tagId ? null : tagId));
  };

  const handleDrawerPageChange = (tagId: string, page: number) => {
    setDrawerPageMap((prev) => ({
      ...prev,
      [tagId]: page,
    }));
  };

  const handleOpenVaultForTag = (tagId: string) => {
    setSelectedTagFilter([tagId]);
    setActiveTab('FOOTAGE_LIBRARY');
  };

  return (
    <div className="space-y-5">
      {/* Header + Real-Time Category Quota Summary Banner */}
      <PipelineHeaderBanner
        col1Filter={col1Filter}
        untaggedCount={untaggedFootages.length}
        missingDriveCount={missingDriveFootages.length}
        readyCategoriesCount={readyCategoriesCount}
        totalCategoriesCount={categoryMatrix.length}
        totalProducibleEpisodes={totalProducibleEpisodes}
        inProductionCount={inProductionEpisodes.length}
        onToggleIncompleteFilter={handleToggleIncompleteFilter}
        onCreateNewEpisode={handleCreateNewEpisode}
      />

      {/* 3-Column E2E Kanban Board */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        {/* Column 1: Category-Grouped Ready Footage Capacity (5 Clips = 1 EP) */}
        <div className="studio-card border border-slate-200/90 rounded-2xl p-4 space-y-3.5">
          <PipelineCategoryFilterBar
            categoryMatrix={categoryMatrix}
            readyCategoriesCount={readyCategoriesCount}
            totalProducibleEpisodes={totalProducibleEpisodes}
            incompleteCount={incompleteFootages.length}
            col1Filter={col1Filter}
            footageSortMode={footageSortMode}
            onFilterChange={handleCol1FilterChange}
            onSortModeChange={setFootageSortMode}
          />

          {col1Filter === 'INCOMPLETE_FOOTAGE' ? (
            <PipelineIncompleteFootageList
              paginatedIncompleteFootages={paginatedIncompleteFootages}
              totalIncompleteCount={incompleteFootages.length}
              currentPage={col1Page}
              pageSize={col1PageSize}
              onPageChange={setCol1Page}
              onPageSizeChange={setCol1PageSize}
              onOpenTraceability={setTraceabilityFootageId}
            />
          ) : (
            <div className="space-y-3">
              {paginatedCategories.length === 0 ? (
                <div className="p-6 text-center bg-white border border-slate-200 rounded-xl text-xs text-slate-500">
                  ไม่พบหมวดหมู่ที่ตรงกับตัวกรองนี้
                </div>
              ) : (
                paginatedCategories.map((stat) => (
                  <PipelineCategoryCapacityCard
                    key={stat.tag.id}
                    stat={stat}
                    settings={settings}
                    footageSortMode={footageSortMode}
                    isExpanded={expandedTagId === stat.tag.id}
                    drawerPage={drawerPageMap[stat.tag.id] || 1}
                    onToggleExpand={handleToggleExpand}
                    onDrawerPageChange={handleDrawerPageChange}
                    onOpenVaultForTag={handleOpenVaultForTag}
                    onLaunchBuilder={launchEpisodeBuilderForCategory}
                    onOpenTraceability={setTraceabilityFootageId}
                  />
                ))
              )}

              <PaginationBar
                currentPage={col1Page}
                totalItems={filteredCategories.length}
                pageSize={col1PageSize}
                onPageChange={setCol1Page}
                onPageSizeChange={setCol1PageSize}
                pageSizeOptions={[4, 5, 8]}
                itemLabel="หมวดหมู่"
                compact
              />
            </div>
          )}
        </div>

        {/* Column 2: In-Production Episodes */}
        <PipelineInProductionColumn
          paginatedInProduction={paginatedInProduction}
          totalInProductionCount={inProductionEpisodes.length}
          currentPage={col2Page}
          pageSize={col2PageSize}
          onPageChange={setCol2Page}
          onPageSizeChange={setCol2PageSize}
          onCreateNewEpisode={handleCreateNewEpisode}
          onOpenEpisodeDetail={setSelectedEpisodeDetailId}
          onAdvanceStage={updateEpisodeWorkflowStage}
        />

        {/* Column 3: Completed Master Episode Archive */}
        <PipelinePublishedColumn
          paginatedPublished={paginatedPublished}
          totalPublishedCount={publishedEpisodes.length}
          currentPage={col3Page}
          pageSize={col3PageSize}
          onPageChange={setCol3Page}
          onPageSizeChange={setCol3PageSize}
          onOpenEpisodeDetail={setSelectedEpisodeDetailId}
        />
      </div>
    </div>
  );
};
