import React, { useState, useMemo } from 'react';
import {
  BookOpen,
  Search,
  Sparkles,
  CheckCircle2,
  ShieldAlert,
  Layers,
  FileText,
  X,
  RefreshCw,
} from 'lucide-react';
import { BaseModal } from '../ui/BaseModal';
import {
  DATA_DICTIONARY_USE_CASES,
  STANDARD_DICTIONARY_TAGS,
  TAGGING_GOLDEN_RULES,
} from '../../utils/tagDictionaryRules';
import { CategoryTier } from '../../types/tag.types';

interface TagRulesDictionaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRunAutoReorganize?: () => Promise<{
    addedStandardTagsCount: number;
    updatedTagsCount: number;
    mergedAliasTagsCount: number;
    migratedFootagesCount: number;
    migratedSourcesCount: number;
    mergedExamples: string[];
  }>;
}

type DictionaryTabId = 'DICTIONARY' | 'GOLDEN_RULES' | 'USE_CASES';

export const TagRulesDictionaryModal: React.FC<
  TagRulesDictionaryModalProps
> = ({ isOpen, onClose, onRunAutoReorganize }) => {
  const [activeTab, setActiveTab] = useState<DictionaryTabId>('DICTIONARY');
  const [selectedTierFilter, setSelectedTierFilter] = useState<
    'ALL' | CategoryTier
  >('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [isReorganizing, setIsReorganizing] = useState(false);
  const [reorgReport, setReorgReport] = useState<{
    addedStandardTagsCount: number;
    updatedTagsCount: number;
    mergedAliasTagsCount: number;
    migratedFootagesCount: number;
    migratedSourcesCount: number;
    mergedExamples: string[];
  } | null>(null);

  const filteredSpecs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase().replace(/^#+/, '');
    return STANDARD_DICTIONARY_TAGS.filter((spec) => {
      if (selectedTierFilter !== 'ALL' && spec.tier !== selectedTierFilter) {
        return false;
      }
      if (!q) return true;
      const matchName = spec.name.toLowerCase().includes(q);
      const matchSub = spec.subCategory.toLowerCase().includes(q);
      const matchDesc = spec.description.toLowerCase().includes(q);
      const matchAlias = spec.aliases.some((a) => a.toLowerCase().includes(q));
      return matchName || matchSub || matchDesc || matchAlias;
    });
  }, [selectedTierFilter, searchQuery]);

  const groupedSpecs = useMemo(() => {
    const groups = new Map<
      string,
      { tier: CategoryTier; subCategory: string; items: typeof filteredSpecs }
    >();
    for (const spec of filteredSpecs) {
      const key = `${spec.tier}::${spec.subCategory}`;
      const existing = groups.get(key);
      if (existing) {
        existing.items.push(spec);
      } else {
        groups.set(key, {
          tier: spec.tier,
          subCategory: spec.subCategory,
          items: [spec],
        });
      }
    }
    return Array.from(groups.values());
  }, [filteredSpecs]);

  const handleTriggerReorganize = async () => {
    if (!onRunAutoReorganize || isReorganizing) return;
    setIsReorganizing(true);
    try {
      const stats = await onRunAutoReorganize();
      setReorgReport(stats);
    } finally {
      setIsReorganizing(false);
    }
  };

  const getTierBadgeStyle = (tier: CategoryTier) => {
    if (tier === 1) {
      return 'bg-sky-50 text-sky-700 border-sky-200';
    }
    if (tier === 2) {
      return 'bg-amber-50 text-amber-700 border-amber-200';
    }
    return 'bg-pink-50 text-pink-700 border-pink-200';
  };

  const getTierTitleText = (tier: CategoryTier) => {
    if (tier === 1) return 'Tier 1 · มิติปลายทาง (หมวดหมู่กว้าง)';
    if (tier === 2) return 'Tier 2 · บริบทและสไตล์คลิป';
    return 'Tier 3 · เฉพาะเจาะจง (ชื่อบุคคล / ชื่อรายการ)';
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={isReorganizing ? () => {} : onClose}
      maxWidthClass="max-w-5xl"
      heightClass="h-[90dvh] sm:h-[88vh]"
      icon={<BookOpen className="w-5 h-5 text-indigo-600" />}
      title="คลังข้อตกลงระบบ Tag 3 Tiers (Tagging Rules & Data Dictionary)"
      subtitle="แหล่งอ้างอิงหลัก (Source of Truth) สำหรับทีมงานและระบบจัดระเบียบป้ายกำกับอัตโนมัติ"
      bodyClassName="p-0 bg-gradient-to-b from-white/80 via-sky-50/25 to-pink-50/25 flex flex-col overflow-hidden"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3 w-full">
          <div className="text-xs text-slate-600">
            ระบบตัดคำว่า &ldquo;ฮา / ฮาๆ / สุดฮา&rdquo; และยุบรวมคำพ้องเข้าแท็กหลักตามตารางนี้ให้อัตโนมัติ
          </div>
          <div className="flex items-center gap-2">
            {onRunAutoReorganize && (
              <button
                type="button"
                disabled={isReorganizing}
                onClick={handleTriggerReorganize}
                className="px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
              >
                <RefreshCw
                  className={`w-4 h-4 ${isReorganizing ? 'animate-spin' : ''}`}
                />
                <span>
                  {isReorganizing
                    ? 'กำลังจัดระเบียบคลังแท็ก...'
                    : 'จัดระเบียบแท็กเดิม & ย้ายป้ายคลิปอัตโนมัติ'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-700 hover:to-sky-700 text-white text-xs sm:text-sm font-bold cursor-pointer transition-colors"
            >
              ปิดหน้าต่าง
            </button>
          </div>
        </div>
      }
    >
      {/* Top Action & Reorganization Report Banner */}
      {reorgReport && (
        <div className="mx-4 mt-3 p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex flex-col gap-1.5 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-extrabold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                จัดระเบียบแท็กตามโครงสร้าง Data Dictionary และย้ายป้ายในคลิปเรียบร้อยแล้ว!
              </span>
            </div>
            <button
              type="button"
              onClick={() => setReorgReport(null)}
              className="text-emerald-600 hover:text-emerald-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium">
            <span>
              • เพิ่ม/ซิงก์แท็กมาตรฐาน:{' '}
              <strong className="font-mono tabular-nums">
                {(
                  reorgReport.addedStandardTagsCount +
                  reorgReport.updatedTagsCount
                ).toLocaleString()}
              </strong>{' '}
              แท็ก
            </span>
            <span>
              • ยุบรวมคำพ้องเข้าแท็กหลัก:{' '}
              <strong className="font-mono tabular-nums">{reorgReport.mergedAliasTagsCount.toLocaleString()}</strong>{' '}
              แท็ก
            </span>
            <span>
              • ย้ายป้ายในคลิปฟุตเทจอัตโนมัติ:{' '}
              <strong className="font-mono tabular-nums">
                {reorgReport.migratedFootagesCount.toLocaleString()}
              </strong>{' '}
              คลิป
            </span>
          </div>
          {reorgReport.mergedExamples.length > 0 && (
            <div className="text-[11px] text-emerald-800 bg-white/80 px-2.5 py-1.5 rounded-xl border border-emerald-200">
              <span className="font-bold">ตัวอย่างการยุบรวม: </span>
              {reorgReport.mergedExamples.join(' · ')}
            </div>
          )}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="px-4 sm:px-6 pt-3 pb-2.5 bg-white/90 border-b border-indigo-100/90 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-indigo-50/80 border border-indigo-100/90">
          <button
            type="button"
            onClick={() => setActiveTab('DICTIONARY')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
              activeTab === 'DICTIONARY'
                ? 'bg-white text-indigo-700 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-indigo-600" />
            <span>ตาราง Data Dictionary ({STANDARD_DICTIONARY_TAGS.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('GOLDEN_RULES')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
              activeTab === 'GOLDEN_RULES'
                ? 'bg-white text-amber-700 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
            <span>กฎเหล็ก 5 ข้อ & คำศัพท์</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('USE_CASES')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
              activeTab === 'USE_CASES'
                ? 'bg-white text-sky-700 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-sky-600" />
            <span>ตัวอย่างการใช้งานจริง (4 เคส)</span>
          </button>
        </div>

        {activeTab === 'DICTIONARY' && (
          <div className="flex flex-wrap items-center gap-2">
            {/* Tier Filter */}
            <div className="flex items-center gap-1 bg-white px-1.5 py-1 rounded-xl border border-indigo-100/90 text-[11px] font-bold">
              {(['ALL', 1, 2, 3] as const).map((tierOpt) => (
                <button
                  key={String(tierOpt)}
                  type="button"
                  onClick={() => setSelectedTierFilter(tierOpt)}
                  className={`px-2 py-0.5 rounded-lg cursor-pointer transition-colors ${
                    selectedTierFilter === tierOpt
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 hover:bg-indigo-50/70'
                  }`}
                >
                  {tierOpt === 'ALL' ? 'ทั้งหมด' : `Tier ${tierOpt}`}
                </button>
              ))}
            </div>

            {/* Search Input */}
            <div className="relative w-56 sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาแท็ก, ความหมาย, คำพ้อง..."
                className="w-full pl-8 pr-7 py-1.5 rounded-xl bg-white border border-indigo-200/80 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Main Scrollable Body */}
      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin p-4 sm:p-6 space-y-5">
        {activeTab === 'DICTIONARY' && (
          <>
            {groupedSpecs.length === 0 ? (
              <div className="p-8 text-center rounded-2xl bg-white border border-indigo-100/90 text-sm text-slate-500">
                ไม่พบแท็กหรือคำพ้องที่ตรงกับ &ldquo;{searchQuery}&rdquo;
              </div>
            ) : (
              groupedSpecs.map((group) => (
                <div
                  key={`${group.tier}-${group.subCategory}`}
                  className="rounded-2xl bg-white border border-indigo-100/90 overflow-hidden shadow-2xs"
                >
                  <div className="px-4 py-2.5 bg-sky-50/60 border-b border-indigo-100/80 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-lg text-xs font-extrabold border ${getTierBadgeStyle(
                          group.tier
                        )}`}
                      >
                        {getTierTitleText(group.tier)}
                      </span>
                      <span className="text-xs font-bold text-slate-700">
                        หมวดย่อย: {group.subCategory}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500">
                      {group.items.length} แท็กหลัก
                    </span>
                  </div>

                  <div className="divide-y divide-indigo-50">
                    {group.items.map((spec) => (
                      <div
                        key={spec.id}
                        className="px-4 py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2.5 hover:bg-sky-50/30 transition-colors"
                      >
                        <div className="space-y-1 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-extrabold border ${getTierBadgeStyle(
                                spec.tier
                              )}`}
                            >
                              #{spec.name}
                            </span>
                            <span className="text-xs text-slate-700 font-medium">
                              {spec.description}
                            </span>
                          </div>
                        </div>

                        {spec.aliases.length > 0 && (
                          <div className="sm:max-w-xs md:max-w-sm shrink-0 flex flex-wrap items-center gap-1">
                            <span className="text-[10px] font-bold text-slate-500 mr-0.5">
                              แท็กย่อยที่สร้างแยกเดี่ยวได้:
                            </span>
                            {spec.aliases.map((alias) => (
                              <span
                                key={alias}
                                className="px-1.5 py-0.5 rounded-md bg-indigo-50/70 text-indigo-700 border border-indigo-100 text-[10px] font-mono"
                              >
                                #{alias}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </>
        )}

        {activeTab === 'GOLDEN_RULES' && (
          <div className="space-y-4">
            {/* Terminology Card */}
            <div className="p-4 rounded-2xl bg-white border border-indigo-100/90 space-y-3 shadow-2xs">
              <div className="flex items-center gap-2 text-sm font-extrabold text-slate-800">
                <Sparkles className="w-4 h-4 text-indigo-600" />
                <span>คำศัพท์ที่ต้องเข้าใจตรงกัน (Terminology)</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-sky-800 space-y-1">
                  <div className="font-extrabold">
                    1. ฟุตเทจ (Footage) = วัตถุดิบ
                  </div>
                  <p className="text-sky-700">
                    คลิปวิดีโอเหตุการณ์ตลก 1 เหตุการณ์ ที่สามารถติดป้ายกำกับผสมกันได้ทั้ง Tier 1, Tier 2 และ Tier 3 อย่างอิสระ
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 space-y-1">
                  <div className="font-extrabold">
                    2. คลิป (Clip / Episode) = ผลงานจัดอันดับ 5 อันดับ
                  </div>
                  <p className="text-emerald-700">
                    วิดีโอตัวเต็มที่นำ &ldquo;ฟุตเทจ&rdquo; จำนวน 5 อัน มาจัดอันดับและมัดรวมกัน เช่น &ldquo;5 อันดับสัมภาษณ์ข่าวพูดผิดสุดฮา&rdquo;
                  </p>
                </div>
              </div>
            </div>

            {/* 5 Golden Rules */}
            <div className="p-4 rounded-2xl bg-white border border-indigo-100/90 space-y-3 shadow-2xs">
              <div className="flex items-center gap-2 text-sm font-extrabold text-slate-800">
                <ShieldAlert className="w-4 h-4 text-amber-600" />
                <span>กฎเหล็กในการติด Tag ทั้ง 5 ข้อ (Tagging Rules)</span>
              </div>
              <div className="space-y-2.5">
                {TAGGING_GOLDEN_RULES.map((rule) => (
                  <div
                    key={rule.ruleNo}
                    className="p-3 rounded-xl bg-sky-50/40 border border-indigo-100/90 flex items-start gap-3"
                  >
                    <span className="w-6 h-6 rounded-lg bg-indigo-600 text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                      {rule.ruleNo}
                    </span>
                    <div className="space-y-0.5 text-xs">
                      <div className="font-extrabold text-slate-800">
                        {rule.title}
                      </div>
                      <div className="text-slate-600">{rule.description}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'USE_CASES' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {DATA_DICTIONARY_USE_CASES.map((uc) => (
              <div
                key={uc.id}
                className="p-4 rounded-2xl bg-white border border-indigo-100/90 space-y-3 shadow-2xs flex flex-col justify-between"
              >
                <div className="space-y-2.5">
                  <div className="text-sm font-extrabold text-slate-800">
                    {uc.title}
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-sky-700 w-14 shrink-0">
                        Tier 1:
                      </span>
                      {uc.tier1.map((t) => (
                        <span
                          key={t}
                          className="px-2 py-0.5 rounded-lg bg-sky-50 text-sky-700 border border-sky-200 font-bold"
                        >
                          {t}
                        </span>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-amber-700 w-14 shrink-0">
                        Tier 2:
                      </span>
                      {uc.tier2.map((t) => (
                        <span
                          key={t}
                          className="px-2 py-0.5 rounded-lg bg-amber-50 text-amber-700 border border-amber-200 font-bold"
                        >
                          {t}
                        </span>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-pink-700 w-14 shrink-0">
                        Tier 3:
                      </span>
                      {uc.tier3.length === 0 ? (
                        <span className="text-slate-400 italic">
                          (เว้นว่าง ไม่มีชื่อคนดัง/รายการ)
                        </span>
                      ) : (
                        uc.tier3.map((t) => (
                          <span
                            key={t}
                            className="px-2 py-0.5 rounded-lg bg-pink-50 text-pink-700 border border-pink-200 font-bold"
                          >
                            {t}
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-indigo-100/70 text-xs text-slate-600">
                  <strong className="text-indigo-700">การนำไปใช้จัดอันดับ: </strong>
                  {uc.rankingNote}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </BaseModal>
  );
};
