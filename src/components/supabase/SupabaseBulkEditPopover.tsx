import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Check,
  CheckCheck,
  ChevronDown,
  Package,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  SUPABASE_CONTENT_STATUSES,
  SUPABASE_TARGET_PLATFORMS,
  SupabaseConnectionConfig,
} from '../../types/supabaseSync.types';

const CHANNEL_SELECT_PLACEHOLDER = '__SELECT_CHANNEL_PLACEHOLDER__';

interface SupabaseBulkEditPopoverProps {
  selectedCount: number;
  config: SupabaseConnectionConfig;
  savedDraftOverridesCount: number;
  onBatchSetStatus: (status: string) => void;
  onBatchSetChannel: (channelId: string) => void;
  onBatchTogglePlatform: (platformId: string) => void;
  onBatchToggleAssets: (include: boolean) => void;
  onBatchSetPillar: (include: boolean) => void;
  onBatchSetCategory: (include: boolean) => void;
  onResetAllRowDrafts: () => void;
  onBatchMarkAsSent?: () => void;
}

export const SupabaseBulkEditPopover: React.FC<SupabaseBulkEditPopoverProps> = ({
  selectedCount,
  config,
  savedDraftOverridesCount,
  onBatchSetStatus,
  onBatchSetChannel,
  onBatchTogglePlatform,
  onBatchToggleAssets,
  onBatchSetPillar,
  onBatchSetCategory,
  onResetAllRowDrafts,
  onBatchMarkAsSent,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion();

  const canOpen = selectedCount > 0 || savedDraftOverridesCount > 0;

  const updatePlacement = () => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const REQUIRED_HEIGHT = 420;

    if (spaceBelow < REQUIRED_HEIGHT && spaceAbove > spaceBelow) {
      setOpenUpward(true);
    } else {
      setOpenUpward(false);
    }
  };

  useLayoutEffect(() => {
    if (isOpen) {
      updatePlacement();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };

    const handleScrollOrResize = () => {
      updatePlacement();
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);

    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [isOpen]);

  return (
    <div className="relative shrink-0" ref={containerRef}>
      <button
        type="button"
        onClick={() => {
          if (canOpen) {
            updatePlacement();
            setIsOpen((prev) => !prev);
          }
        }}
        disabled={!canOpen}
        aria-expanded={isOpen}
        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-bold border transition-colors whitespace-nowrap shrink-0 ${
          !canOpen
            ? 'bg-slate-50 text-slate-400 border-slate-200 cursor-not-allowed'
            : isOpen
            ? 'bg-indigo-50 text-indigo-700 border-indigo-300 cursor-pointer'
            : 'bg-white hover:bg-indigo-50/60 text-indigo-700 border-indigo-200 cursor-pointer'
        }`}
        title="แก้ไขค่าส่งออกพร้อมกันทุกแถวที่เลือก"
      >
        <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-500" />
        <span>
          แก้ไขค่าที่เลือก (
          <span className="font-mono tabular-nums">
            {selectedCount.toLocaleString()}
          </span>
          )
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={
              shouldReduceMotion
                ? { opacity: 0 }
                : { opacity: 0, y: openUpward ? -6 : 6, scale: 0.98 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              shouldReduceMotion
                ? { opacity: 0 }
                : { opacity: 0, y: openUpward ? -4 : 4, scale: 0.98 }
            }
            transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
            className={`absolute right-0 w-80 sm:w-96 rounded-2xl bg-white border border-indigo-100 shadow-2xl z-40 text-left flex flex-col overflow-hidden ${
              openUpward
                ? 'bottom-full mb-2 origin-bottom-right'
                : 'top-full mt-2 origin-top-right'
            }`}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-indigo-100/80 bg-gradient-to-r from-sky-50/70 via-white to-pink-50/60 shrink-0">
              <h4 className="text-xs font-bold text-slate-800 truncate pr-2">
                แก้ไขพร้อมกัน{' '}
                <span className="font-mono tabular-nums text-indigo-600">
                  ({selectedCount.toLocaleString()})
                </span>
              </h4>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="w-6 h-6 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-indigo-50 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                title="ปิด"
                aria-label="ปิดเมนูแก้ไขกลุ่ม"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Body */}
            <div className="max-h-[min(420px,calc(100dvh-280px))] overflow-y-auto scrollbar-thin p-3.5 space-y-3 overscroll-contain">
              {selectedCount > 0 ? (
                <>
                  {/* Quick Mark as Sent */}
                  {onBatchMarkAsSent && (
                    <button
                      type="button"
                      onClick={() => {
                        onBatchMarkAsSent();
                        setIsOpen(false);
                      }}
                      className="w-full inline-flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-emerald-700 bg-emerald-50/70 hover:bg-emerald-100/70 border border-emerald-200/80 transition-colors cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
                        <span>
                          มาร์กส่งแล้ว ({selectedCount.toLocaleString()})
                        </span>
                      </span>
                      <span className="text-[10px] text-emerald-600 font-medium">
                        ปลดเลือกอัตโนมัติ
                      </span>
                    </button>
                  )}

                  {/* Status & Channel */}
                  <div
                    className={`grid gap-2 ${
                      config.channels.length > 1 ? 'grid-cols-2' : 'grid-cols-1'
                    }`}
                  >
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-slate-500 block">
                        สถานะงาน
                      </label>
                      <select
                        onChange={(e) => {
                          if (e.target.value) {
                            onBatchSetStatus(e.target.value);
                            e.target.value = '';
                          }
                        }}
                        defaultValue=""
                        className="w-full px-2.5 py-1.5 rounded-xl border border-indigo-100 bg-slate-50/70 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-200/70 cursor-pointer"
                      >
                        <option value="" disabled>
                          เลือกสถานะ...
                        </option>
                        {SUPABASE_CONTENT_STATUSES.map((statusVal) => (
                          <option key={statusVal} value={statusVal}>
                            {statusVal}
                          </option>
                        ))}
                      </select>
                    </div>

                    {config.channels.length > 1 && (
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-slate-500 block">
                          ช่องปลายทาง
                        </label>
                        <select
                          onChange={(e) => {
                            if (e.target.value !== CHANNEL_SELECT_PLACEHOLDER) {
                              onBatchSetChannel(e.target.value);
                              e.target.value = CHANNEL_SELECT_PLACEHOLDER;
                            }
                          }}
                          defaultValue={CHANNEL_SELECT_PLACEHOLDER}
                          className="w-full px-2.5 py-1.5 rounded-xl border border-indigo-100 bg-slate-50/70 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-200/70 cursor-pointer"
                        >
                          <option value={CHANNEL_SELECT_PLACEHOLDER} disabled>
                            เลือกช่อง...
                          </option>
                          {config.channels.map((ch) => (
                            <option
                              key={ch.id || '__default_ch__'}
                              value={ch.id}
                            >
                              {ch.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  {/* Platforms */}
                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-slate-500 block">
                      สลับแพลตฟอร์ม
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {SUPABASE_TARGET_PLATFORMS.map((plat) => (
                        <button
                          key={plat.id}
                          type="button"
                          onClick={() => onBatchTogglePlatform(plat.id)}
                          className="px-2.5 py-1.5 rounded-xl border border-indigo-100 bg-slate-50/60 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700 text-xs font-medium text-slate-700 transition-colors cursor-pointer flex items-center justify-between"
                        >
                          <span>{plat.label}</span>
                          <span className="text-[10px] text-slate-400">สลับ</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Attach Assets */}
                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-slate-500 block">
                      แนบฟุตเทจ 5 อันดับ
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => onBatchToggleAssets(true)}
                        className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100/70 text-xs font-semibold text-indigo-700 transition-colors cursor-pointer"
                      >
                        <Package className="w-3.5 h-3.5" />
                        <span>แนบฟุต</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onBatchToggleAssets(false)}
                        className="inline-flex items-center justify-center px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-600 transition-colors cursor-pointer"
                      >
                        <span>ไม่แนบ</span>
                      </button>
                    </div>
                  </div>

                  {/* Pillar & Category */}
                  <div className="pt-2.5 border-t border-slate-100 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-600 text-[11px] font-medium">
                        Pillar
                      </span>
                      <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-slate-50 border border-slate-200/80">
                        <button
                          type="button"
                          onClick={() => onBatchSetPillar(true)}
                          className="px-2 py-0.5 rounded-md text-[10.5px] font-semibold text-indigo-700 hover:bg-indigo-50 transition-colors cursor-pointer inline-flex items-center gap-1"
                        >
                          <Check className="w-3 h-3" />
                          <span>ส่งชื่อหมวด</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onBatchSetPillar(false)}
                          className="px-2 py-0.5 rounded-md text-[10.5px] font-medium text-slate-500 hover:bg-white transition-colors cursor-pointer"
                        >
                          เว้นว่าง
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-600 text-[11px] font-medium">
                        Category
                      </span>
                      <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-slate-50 border border-slate-200/80">
                        <button
                          type="button"
                          onClick={() => onBatchSetCategory(true)}
                          className="px-2 py-0.5 rounded-md text-[10.5px] font-semibold text-indigo-700 hover:bg-indigo-50 transition-colors cursor-pointer inline-flex items-center gap-1"
                        >
                          <Check className="w-3 h-3" />
                          <span>ส่งชื่อหมวด</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onBatchSetCategory(false)}
                          className="px-2 py-0.5 rounded-md text-[10.5px] font-medium text-slate-500 hover:bg-white transition-colors cursor-pointer"
                        >
                          เว้นว่าง
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <div className="py-2 text-xs text-slate-500">
                  ยังไม่ได้เลือกคลิปสำหรับแก้ไขพร้อมกัน
                </div>
              )}

              {savedDraftOverridesCount > 0 && (
                <div className="pt-2.5 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      onResetAllRowDrafts();
                      setIsOpen(false);
                    }}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-amber-50 hover:bg-amber-100/80 text-amber-800 border border-amber-200 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>
                      รีเซ็ตค่าปรับแต่งค้างไว้ (
                      <span className="font-mono tabular-nums">
                        {savedDraftOverridesCount.toLocaleString()}
                      </span>
                      )
                    </span>
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
