import React, { useMemo, useState } from 'react';
import {
  Check,
  Edit2,
  FolderKanban,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { ArchiveSeriesCategory } from '../../../../types/tag.types';
import { BaseModal } from '../../../ui/BaseModal';
import type {
  ArchiveCategorySummary,
  CategoryRankingItem,
} from '../hooks/useMasterArchiveMetrics';

interface ArchiveSeriesCategoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  archiveCategories: ArchiveSeriesCategory[];
  archiveCategoryStats: ArchiveCategorySummary[];
  seriesRanking: CategoryRankingItem[];
  onAssignSeriesToCategory: (seriesKey: string, categoryId: string) => void;
  onAddCategory: (name: string, color?: string) => void;
  onRenameCategory: (categoryId: string, newName: string) => void;
  onDeleteCategory: (categoryId: string) => void;
}

export const ArchiveSeriesCategoryModal: React.FC<
  ArchiveSeriesCategoryModalProps
> = ({
  isOpen,
  onClose,
  archiveCategories,
  archiveCategoryStats,
  seriesRanking,
  onAssignSeriesToCategory,
  onAddCategory,
  onRenameCategory,
  onDeleteCategory,
}) => {
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(
    null
  );
  const [editingNameValue, setEditingNameValue] = useState('');
  const [filterCatId, setFilterCatId] = useState<string>('ALL');
  const [seriesSearch, setSeriesSearch] = useState('');

  const filteredSeries = useMemo(() => {
    const q = seriesSearch.trim().toLowerCase();
    return seriesRanking.filter((item) => {
      if (filterCatId !== 'ALL' && item.archiveCategoryId !== filterCatId) {
        return false;
      }
      if (!q) return true;
      return (
        item.seriesName.toLowerCase().includes(q) ||
        item.fullSeriesTitle.toLowerCase().includes(q)
      );
    });
  }, [seriesRanking, filterCatId, seriesSearch]);

  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    onAddCategory(newCategoryName.trim());
    setNewCategoryName('');
  };

  const handleSaveRename = (catId: string) => {
    if (editingNameValue.trim()) {
      onRenameCategory(catId, editingNameValue.trim());
    }
    setEditingCategoryId(null);
    setEditingNameValue('');
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-5xl"
      icon={<FolderKanban className="w-5 h-5" />}
      title="จัดการหมวดหมู่คลังคลิปหลัก & จัดกลุ่มรายการ 5 อันดับ"
      subtitle={
        <span className="font-mono tabular-nums text-xs text-slate-500">
          รายการ 5 อันดับทั้งหมด {seriesRanking.length.toLocaleString()} รายการ
        </span>
      }
      bodyClassName="p-3.5 sm:p-4 bg-gradient-to-b from-white/80 via-sky-50/25 to-pink-50/25 space-y-4"
      footer={
        <div className="flex items-center justify-end gap-2 w-full">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-700 hover:to-sky-700 text-white text-xs font-bold transition-colors cursor-pointer"
          >
            เสร็จสิ้น
          </button>
        </div>
      }
    >
      {/* SECTION 1: Custom Archive Categories Management */}
      <div className="bg-white/95 border border-indigo-100/90 rounded-2xl p-4 space-y-3 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold text-slate-900">
              1. หมวดหมู่ของคลังคลิปหลัก ({archiveCategories.length} หมวด)
            </h3>
            <p className="text-[11px] text-slate-500">
              จัดระเบียบรายการ 5 อันดับในคลังคลิปหลัก แยกอิสระจากแท็กฟุตเทจย่อย
            </p>
          </div>

          <form
            onSubmit={handleCreateCategory}
            className="flex items-center gap-1.5"
          >
            <input
              type="text"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="ตั้งชื่อหมวดคลังคลิปใหม่..."
              className="px-3 py-1.5 rounded-xl bg-slate-50/80 focus:bg-white border border-indigo-100/90 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-indigo-400 w-48 sm:w-60"
            />
            <button
              type="submit"
              disabled={!newCategoryName.trim()}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>เพิ่มหมวดคลังคลิป</span>
            </button>
          </form>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {archiveCategoryStats.map(({ category, seriesCount, episodeCount }) => {
            const isEditing = editingCategoryId === category.id;
            const isFilterActive = filterCatId === category.id;

            return (
              <div
                key={category.id}
                className={`p-2.5 rounded-xl border transition-colors flex items-center justify-between gap-2 ${
                  isFilterActive
                    ? 'bg-indigo-50/80 border-indigo-300 ring-1 ring-indigo-200'
                    : 'bg-sky-50/35 border-indigo-100/80'
                }`}
              >
                {isEditing ? (
                  <div className="flex items-center gap-1 flex-1 min-w-0">
                    <input
                      type="text"
                      value={editingNameValue}
                      onChange={(e) => setEditingNameValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveRename(category.id);
                        if (e.key === 'Escape') setEditingCategoryId(null);
                      }}
                      autoFocus
                      className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-white border border-indigo-400 text-xs font-bold text-slate-900 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveRename(category.id)}
                      className="p-1 rounded-lg bg-indigo-600 text-white cursor-pointer"
                      title="บันทึกชื่อหมวด"
                      aria-label="บันทึกชื่อหมวด"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingCategoryId(null)}
                      className="p-1 rounded-lg bg-slate-100 text-slate-600 cursor-pointer"
                      aria-label="ยกเลิกแก้ไขชื่อ"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setFilterCatId(
                          isFilterActive ? 'ALL' : category.id
                        )
                      }
                      className="text-left min-w-0 flex-1 cursor-pointer"
                    >
                      <div className="text-xs font-bold text-slate-900 truncate">
                        {category.name}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                        {seriesCount} รายการ · {episodeCount} คลิป
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCategoryId(category.id);
                          setEditingNameValue(category.name);
                        }}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-700 hover:bg-white transition-colors cursor-pointer"
                        title="เปลี่ยนชื่อหมวดหมู่"
                        aria-label={`เปลี่ยนชื่อหมวด ${category.name}`}
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      {archiveCategories.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            if (filterCatId === category.id) {
                              setFilterCatId('ALL');
                            }
                            onDeleteCategory(category.id);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          title="ลบหมวดหมู่นี้ (รายการข้างในจะถูกย้ายไปหมวดแรกอัตโนมัติ)"
                          aria-label={`ลบหมวด ${category.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 2: Assign Series into Archive Categories */}
      <div className="bg-white/95 border border-indigo-100/90 rounded-2xl p-4 space-y-3 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-indigo-600" />
            <h3 className="text-xs font-bold text-slate-900">
              2. รายการ &ldquo;5 อันดับ...&rdquo; ({filteredSeries.length}/
              {seriesRanking.length} รายการ)
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {filterCatId !== 'ALL' && (
              <button
                type="button"
                onClick={() => setFilterCatId('ALL')}
                className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold cursor-pointer"
              >
                แสดงทุกรายการ ({seriesRanking.length})
              </button>
            )}

            <div className="relative w-60">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={seriesSearch}
                onChange={(e) => setSeriesSearch(e.target.value)}
                placeholder="ค้นหาชื่อรายการ 5 อันดับ..."
                className="w-full pl-8 pr-7 py-1.5 rounded-xl bg-slate-50/80 focus:bg-white border border-indigo-100/90 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-indigo-400"
              />
              {seriesSearch && (
                <button
                  type="button"
                  onClick={() => setSeriesSearch('')}
                  aria-label="ล้างคำค้นหา"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="max-h-96 overflow-y-auto scrollbar-thin divide-y divide-indigo-100/75 border border-indigo-100/90 rounded-xl bg-white">
          {filteredSeries.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              ไม่พบรายการ 5 อันดับตามคำค้นหา
            </div>
          ) : (
            filteredSeries.map((series, idx) => (
              <div
                key={series.seriesKey}
                className="p-3 hover:bg-sky-50/35 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-6 h-6 rounded-lg bg-indigo-50 text-indigo-700 font-mono text-[11px] font-bold flex items-center justify-center shrink-0 tabular-nums">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                        {series.fullSeriesTitle}
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-slate-500 shrink-0">
                        · {series.episodeCount} คลิป
                      </span>
                    </div>
                  </div>
                </div>

                {/* Category Selector Buttons */}
                <div className="flex flex-wrap items-center gap-1 shrink-0">
                  {archiveCategories.map((cat) => {
                    const isAssigned = series.archiveCategoryId === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() =>
                          onAssignSeriesToCategory(series.seriesKey, cat.id)
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer border ${
                          isAssigned
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                            : 'bg-white text-slate-600 border-indigo-100/90 hover:bg-indigo-50 hover:text-indigo-700'
                        }`}
                      >
                        {cat.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </BaseModal>
  );
};
