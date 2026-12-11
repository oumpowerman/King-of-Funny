import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, FolderPlus, X } from 'lucide-react';
import { EntitySubtype } from '../../../types/tag.types';
import { TagDuplicateConflict } from '../../../utils/tagDeduplicator';
import { COLOR_OPTIONS } from '../constants/tagPastelPalette';
import { TierThemeConfig } from '../constants/tierThemeConfigs';

interface TierInlineTagFormProps {
  theme: TierThemeConfig;
  subCategories: string[];
  // Add Sub-category Form State
  isAddingSubCat: boolean;
  setIsAddingSubCat: (val: boolean) => void;
  newSubCatName: string;
  setNewSubCatName: (val: string) => void;
  onSubmitNewSubCat: (e: React.FormEvent) => void;
  // Add / Edit Tag Form State
  activeTagFormSubCat: string | null;
  editingTagId: string | null;
  tagFormName: string;
  setTagFormName: (val: string) => void;
  tagFormSubCat: string;
  setTagFormSubCat: (val: string) => void;
  tagFormColor: string;
  setTagFormColor: (val: string) => void;
  tagFormEntity: EntitySubtype;
  setTagFormEntity: (val: EntitySubtype) => void;
  duplicateConflict?: TagDuplicateConflict | null;
  onSubmitTagForm: (e: React.FormEvent) => void;
  onCloseTagForm: () => void;
}

export const TierInlineTagForm: React.FC<TierInlineTagFormProps> = ({
  theme,
  subCategories,
  isAddingSubCat,
  setIsAddingSubCat,
  newSubCatName,
  setNewSubCatName,
  onSubmitNewSubCat,
  activeTagFormSubCat,
  editingTagId,
  tagFormName,
  setTagFormName,
  tagFormSubCat,
  setTagFormSubCat,
  tagFormColor,
  setTagFormColor,
  tagFormEntity,
  setTagFormEntity,
  duplicateConflict = null,
  onSubmitTagForm,
  onCloseTagForm,
}) => {
  const hasDuplicateError = Boolean(duplicateConflict);

  return (
    <>
      {/* Inline Add New Sub-category Form */}
      <AnimatePresence initial={false}>
        {isAddingSubCat && (
          <motion.form
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            onSubmit={onSubmitNewSubCat}
            className="overflow-hidden"
          >
            <div className="p-2.5 rounded-xl bg-white/95 border border-indigo-200/80 flex items-center gap-2 shadow-2xs">
              <FolderPlus className="w-4 h-4 text-indigo-500 shrink-0" />
              <input
                type="text"
                value={newSubCatName}
                onChange={(e) => setNewSubCatName(e.target.value)}
                placeholder="ตั้งชื่อหมวดหมู่ย่อยใหม่ (เช่น สถานการณ์, สไตล์คลิป)..."
                autoFocus
                className="flex-1 min-w-0 h-8 text-xs px-2.5 rounded-lg border border-indigo-200/80 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-indigo-400"
              />
              <button
                type="submit"
                disabled={!newSubCatName.trim()}
                className={`h-8 px-3 rounded-lg text-xs font-bold text-white disabled:opacity-50 ${theme.accentBtnBg} ${theme.accentBtnHover} inline-flex items-center justify-center shrink-0 cursor-pointer`}
              >
                บันทึกหมวดย่อย
              </button>
              <button
                type="button"
                onClick={() => setIsAddingSubCat(false)}
                className="h-8 px-2.5 rounded-lg text-xs font-semibold text-slate-500 hover:text-slate-800 hover:bg-indigo-50 inline-flex items-center justify-center shrink-0 cursor-pointer"
              >
                ยกเลิก
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Inline Create / Edit Tag Form */}
      <AnimatePresence initial={false}>
        {activeTagFormSubCat !== null && (
          <motion.form
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            onSubmit={onSubmitTagForm}
            className="overflow-hidden"
          >
            <div
              className={`p-3.5 rounded-xl bg-white/95 border space-y-3 shadow-xs ${
                hasDuplicateError ? 'border-rose-300' : 'border-indigo-200/90'
              }`}
            >
              {/* Form Header */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-slate-900 truncate">
                  {editingTagId
                    ? 'แก้ไขป้ายแท็ก'
                    : `เพิ่มป้ายแท็กใหม่ใน ${theme.badgeText}`}
                </span>
                <button
                  type="button"
                  onClick={onCloseTagForm}
                  aria-label="ปิดฟอร์ม"
                  className="w-6 h-6 rounded-md flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-indigo-50 transition-colors cursor-pointer shrink-0"
                  title="ปิดฟอร์ม"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Row 1: Tag Name + Sub-category */}
              <div className="space-y-1.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-end">
                  <div className="min-w-0">
                    <label className="block text-[11px] font-bold text-slate-600 leading-4 mb-1 truncate whitespace-nowrap">
                      ชื่อป้ายแท็ก (ไม่ต้องพิมพ์ #)
                    </label>
                    <input
                      type="text"
                      value={tagFormName}
                      onChange={(e) => setTagFormName(e.target.value)}
                      placeholder={theme.examplesPlaceholder}
                      autoFocus
                      aria-invalid={hasDuplicateError}
                      className={`w-full h-9 px-2.5 rounded-lg border text-xs font-bold placeholder:font-normal focus:outline-none ${
                        hasDuplicateError
                          ? 'border-rose-400 bg-rose-50/70 text-rose-900 placeholder:text-rose-300 focus:border-rose-500'
                          : 'border-indigo-200/80 bg-white text-slate-900 placeholder:text-slate-400 focus:border-indigo-400'
                      }`}
                    />
                  </div>

                  <div className="min-w-0">
                    <label
                      className="block text-[11px] font-bold text-slate-600 leading-4 mb-1 truncate whitespace-nowrap"
                      title="อยู่ในหมวดหมู่ย่อย (Sub-category)"
                    >
                      หมวดหมู่ย่อย (Sub-category)
                    </label>
                    <select
                      value={tagFormSubCat}
                      onChange={(e) => setTagFormSubCat(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-lg border border-indigo-200/80 bg-indigo-50/35 text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-400 cursor-pointer"
                    >
                      {subCategories.map((sc) => (
                        <option key={sc} value={sc}>
                          {sc}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {duplicateConflict && (
                  <div
                    role="alert"
                    aria-live="polite"
                    className="flex items-start gap-1.5 px-2.5 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-[11px] font-semibold text-rose-800"
                  >
                    <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                    <span className="leading-snug">{duplicateConflict.message}</span>
                  </div>
                )}
              </div>

              {/* Row 2: Color Swatches + Entity Type */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-end">
                <div className="min-w-0">
                  <label className="block text-[11px] font-bold text-slate-600 leading-4 mb-1 truncate whitespace-nowrap">
                    โทนสีป้ายแท็ก
                  </label>
                  <div className="w-full h-9 px-2.5 rounded-lg border border-indigo-200/80 bg-indigo-50/35 flex items-center justify-between gap-1">
                    {COLOR_OPTIONS.map((c) => (
                      <button
                        key={c.value}
                        type="button"
                        onClick={() => setTagFormColor(c.value)}
                        className={`w-4 h-4 rounded-full flex items-center justify-center border transition-transform cursor-pointer shrink-0 ${
                          tagFormColor === c.value
                            ? 'scale-120 ring-2 ring-indigo-600 border-white'
                            : 'border-black/10 opacity-75 hover:opacity-100'
                        }`}
                        title={c.label}
                      >
                        <span className={`w-3 h-3 rounded-full ${c.swatchBg}`} />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="min-w-0">
                  <label className="block text-[11px] font-bold text-slate-600 leading-4 mb-1 truncate whitespace-nowrap">
                    ประเภทไอคอน (Entity)
                  </label>
                  <select
                    value={tagFormEntity}
                    onChange={(e) => setTagFormEntity(e.target.value as EntitySubtype)}
                    className="w-full h-9 px-2.5 rounded-lg border border-indigo-200/80 bg-indigo-50/35 text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-400 cursor-pointer"
                  >
                    <option value="TOPIC">🎯 หมวด/ประเด็น</option>
                    <option value="ACTION">⚡ สถานการณ์/สไตล์</option>
                    <option value="PERSON">👤 บุคคล/รายการ</option>
                    <option value="ANIMAL">🐾 สัตว์</option>
                    <option value="GENERAL">🏷️ ทั่วไป</option>
                  </select>
                </div>
              </div>

              {/* Row 3: Action Buttons Footer */}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-indigo-100/80">
                <button
                  type="button"
                  onClick={onCloseTagForm}
                  className="h-8 px-3.5 rounded-lg text-xs font-bold text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-200 inline-flex items-center justify-center transition-colors cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={!tagFormName.trim() || hasDuplicateError}
                  className={`h-8 px-4 rounded-lg text-xs font-bold text-white disabled:opacity-45 disabled:cursor-not-allowed ${theme.accentBtnBg} ${theme.accentBtnHover} inline-flex items-center justify-center transition-colors cursor-pointer shadow-2xs`}
                >
                  {editingTagId ? 'บันทึกการแก้ไข' : 'สร้างป้ายแท็ก'}
                </button>
              </div>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </>
  );
};
