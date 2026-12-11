import React from 'react';
import {
  AlertTriangle,
  Trash2,
  Layers,
  Tag,
  Film,
  ShieldAlert,
} from 'lucide-react';
import { isStagingGroupId, isStagingTagId } from '../../../services/seedData';
import { ComputedFootage } from '../../../types/footage.types';
import { CategoryGroup, CategoryTag } from '../../../types/tag.types';
import { BaseModal } from '../../ui/BaseModal';
import { CategoryGroupIcon } from '../../ui/CategoryGroupIcon';

interface ThreeTierConfirmModalsProps {
  showWipeConfirm: boolean;
  setShowWipeConfirm: (val: boolean) => void;
  onConfirmWipe: () => void;
  showDeleteGroupConfirm: string | null;
  setShowDeleteGroupConfirm: (val: string | null) => void;
  onConfirmDeleteGroup: (id: string) => void;
  showDeleteTagConfirm: string | null;
  setShowDeleteTagConfirm: (val: string | null) => void;
  onConfirmDeleteTag: (id: string) => void;
  showBatchDeleteConfirm?: boolean;
  setShowBatchDeleteConfirm?: (val: boolean) => void;
  onConfirmBatchDelete?: () => void;
  selectedTagIds?: string[];
  categoryGroups?: CategoryGroup[];
  tags?: CategoryTag[];
  computedFootage?: ComputedFootage[];
}

export const ThreeTierConfirmModals: React.FC<ThreeTierConfirmModalsProps> = ({
  showWipeConfirm,
  setShowWipeConfirm,
  onConfirmWipe,
  showDeleteGroupConfirm,
  setShowDeleteGroupConfirm,
  onConfirmDeleteGroup,
  showDeleteTagConfirm,
  setShowDeleteTagConfirm,
  onConfirmDeleteTag,
  showBatchDeleteConfirm = false,
  setShowBatchDeleteConfirm,
  onConfirmBatchDelete,
  selectedTagIds = [],
  categoryGroups = [],
  tags = [],
  computedFootage = [],
}) => {
  const totalGroupsCount = categoryGroups.length;
  const totalMainCatsCount = tags.filter(
    (t) => t.tier === 1 || (!t.parentId && !t.tier)
  ).length;
  const totalSubCatsCount = tags.filter(
    (t) => t.tier === 2 || Boolean(t.parentId)
  ).length;

  const targetGroup = showDeleteGroupConfirm
    ? categoryGroups.find((g) => g.id === showDeleteGroupConfirm)
    : null;
  const isTargetGroupStaging = showDeleteGroupConfirm
    ? isStagingGroupId(showDeleteGroupConfirm)
    : false;
  const linkedMainCats = targetGroup
    ? tags.filter(
        (t) =>
          t.tier !== 2 &&
          (t.groupId === targetGroup.id ||
            t.groupType === targetGroup.id.replace('GRP-', ''))
      )
    : [];

  const targetTag = showDeleteTagConfirm
    ? tags.find((t) => t.id === showDeleteTagConfirm)
    : null;
  const isTargetTagStaging = showDeleteTagConfirm
    ? isStagingTagId(showDeleteTagConfirm)
    : false;
  const isMainCategory = Boolean(
    targetTag && (targetTag.tier === 1 || !targetTag.parentId)
  );

  const childSubcategories =
    targetTag && isMainCategory
      ? tags.filter((t) => t.tier === 2 && t.parentId === targetTag.id)
      : [];

  const affectedFootages = targetTag
    ? computedFootage.filter((f) => {
        if (f.tags.includes(targetTag.id)) return true;
        if (
          isMainCategory &&
          childSubcategories.some((sub) => f.tags.includes(sub.id))
        ) {
          return true;
        }
        return false;
      })
    : [];

  const parentMainCat =
    targetTag && targetTag.parentId
      ? tags.find((t) => t.id === targetTag.parentId)
      : null;

  return (
    <>
      {/* 1. Wipe All Safeguard Modal */}
      <BaseModal
        isOpen={showWipeConfirm}
        onClose={() => setShowWipeConfirm(false)}
        maxWidthClass="max-w-md"
        icon={<AlertTriangle className="w-5 h-5 text-rose-600" />}
        title="ยืนยันการล้างข้อมูลหมวดหมู่ทั้งหมด?"
        subtitle="ระบบความปลอดภัยป้องกันการลบผิดพลาด"
        bodyClassName="p-5 bg-white/60 space-y-4"
        footer={
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowWipeConfirm(false)}
              className="px-3.5 py-2 text-xs font-semibold text-slate-600 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl cursor-pointer transition-colors"
            >
              ยกเลิก
            </button>
            <button
              type="button"
              onClick={onConfirmWipe}
              className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-2xs flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="tabular-nums">
                ยืนยันลบทั้งหมด (
                {totalGroupsCount + totalMainCatsCount + totalSubCatsCount}{' '}
                รายการ)
              </span>
            </button>
          </div>
        }
      >
        <div className="text-xs text-slate-700 leading-relaxed bg-rose-50/85 p-3.5 rounded-xl border border-rose-200 space-y-2.5">
          <p>
            การกระทำนี้จะ{' '}
            <strong className="text-rose-800 font-bold">
              ลบกลุ่มหมวดหมู่, หมวดหมู่หลัก, และหมวดหมู่ย่อยทั้งหมด
            </strong>{' '}
            ออกจากฐานข้อมูล เพื่อเริ่มต้นจัดโครงสร้างแท็กใหม่ทั้งหมด
          </p>
          <div className="pt-2 border-t border-rose-200/80 grid grid-cols-3 gap-2 text-center">
            <div className="bg-white/90 p-2 rounded-lg border border-rose-200/75">
              <span className="text-[10px] text-slate-500 block">กลุ่ม</span>
              <span className="text-sm font-extrabold text-rose-700 font-mono tabular-nums">
                {totalGroupsCount}
              </span>
            </div>
            <div className="bg-white/90 p-2 rounded-lg border border-rose-200/75">
              <span className="text-[10px] text-slate-500 block">หมวดหลัก</span>
              <span className="text-sm font-extrabold text-rose-700 font-mono tabular-nums">
                {totalMainCatsCount}
              </span>
            </div>
            <div className="bg-white/90 p-2 rounded-lg border border-rose-200/75">
              <span className="text-[10px] text-slate-500 block">หมวดย่อย</span>
              <span className="text-sm font-extrabold text-rose-700 font-mono tabular-nums">
                {totalSubCatsCount}
              </span>
            </div>
          </div>
        </div>
      </BaseModal>

      {/* 2. Delete Group Confirm Modal */}
      <BaseModal
        isOpen={Boolean(showDeleteGroupConfirm)}
        onClose={() => setShowDeleteGroupConfirm(null)}
        maxWidthClass="max-w-md"
        icon={<Trash2 className="w-5 h-5 text-rose-600" />}
        title={
          isTargetGroupStaging
            ? 'ไม่อนุญาตให้ลบกลุ่มระบบ'
            : 'ยืนยันการลบกลุ่มหมวดหมู่?'
        }
        subtitle="ระดับกลุ่มหมวดหมู่ (Category Cluster)"
        bodyClassName="p-5 bg-white/60 space-y-3.5"
        footer={
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowDeleteGroupConfirm(null)}
              className="px-3.5 py-2 text-xs font-semibold text-slate-600 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl cursor-pointer transition-colors"
            >
              {isTargetGroupStaging ? 'รับทราบ' : 'ยกเลิก'}
            </button>
            {!isTargetGroupStaging && showDeleteGroupConfirm && (
              <button
                type="button"
                onClick={() => onConfirmDeleteGroup(showDeleteGroupConfirm)}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-2xs flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>ยืนยันลบกลุ่มนี้</span>
              </button>
            )}
          </div>
        }
      >
        {isTargetGroupStaging ? (
          <div className="bg-amber-50/90 p-3.5 rounded-xl border border-amber-200 text-xs text-amber-900 space-y-1.5">
            <div className="flex items-center gap-1.5 font-bold">
              <ShieldAlert className="w-4 h-4 text-amber-600" />
              <span>พื้นที่พักรอจัดหมวดหมู่ (Staging Group)</span>
            </div>
            <p className="text-[11px] text-amber-800">
              กลุ่มนี้เป็นโครงสร้างระบบสำหรับพักคลิปฟุตเทจที่เพิ่งนำเข้าและยังไม่ระบุหมวดหมู่
              จึงไม่สามารถลบออกจากระบบได้
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {targetGroup && (
              <div className="bg-white/95 p-3 rounded-xl border border-indigo-100 flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
                  <CategoryGroupIcon
                    icon={targetGroup.icon}
                    className="w-4 h-4"
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 truncate">
                    {targetGroup.name}
                  </div>
                  {targetGroup.description && (
                    <div className="text-[11px] text-slate-500 truncate">
                      {targetGroup.description}
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="bg-amber-50/85 p-3.5 rounded-xl border border-amber-200 text-xs text-slate-700 space-y-1.5">
              <div className="flex items-center gap-1.5 font-bold text-amber-900">
                <Layers className="w-3.5 h-3.5 text-amber-600" />
                <span>ผลกระทบที่จะเกิดขึ้น:</span>
              </div>
              <p className="text-[11px] text-amber-900/80">
                หมวดหมู่หลักในกลุ่มนี้จะไม่ถูกลบ แต่จะถูก{' '}
                <strong className="font-semibold">ปลดออกจากกลุ่ม</strong>
              </p>
              {linkedMainCats.length > 0 && (
                <div className="pt-1.5 border-t border-amber-200/80 text-[11px]">
                  <span className="font-semibold text-amber-900">
                    หมวดหลักที่สังกัดอยู่ ({linkedMainCats.length}):{' '}
                  </span>
                  <span className="text-amber-800">
                    {linkedMainCats
                      .map((c) => `#${c.name}`)
                      .slice(0, 4)
                      .join(', ')}
                    {linkedMainCats.length > 4
                      ? ` และอีก ${linkedMainCats.length - 4}`
                      : ''}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}
      </BaseModal>

      {/* 3. Delete Tag Confirm Modal */}
      <BaseModal
        isOpen={Boolean(showDeleteTagConfirm)}
        onClose={() => setShowDeleteTagConfirm(null)}
        maxWidthClass="max-w-md"
        icon={<Trash2 className="w-5 h-5 text-rose-600" />}
        title={
          isTargetTagStaging
            ? 'ไม่อนุญาตให้ลบหมวดหมู่ระบบ'
            : isMainCategory
            ? 'ยืนยันการลบหมวดหมู่หลัก?'
            : 'ยืนยันการลบป้ายแท็ก?'
        }
        subtitle={
          isMainCategory
            ? 'Tier 1 (Main Category)'
            : 'Tag / Sub-entity'
        }
        bodyClassName="p-5 bg-white/60 space-y-3.5"
        footer={
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowDeleteTagConfirm(null)}
              className="px-3.5 py-2 text-xs font-semibold text-slate-600 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl cursor-pointer transition-colors"
            >
              {isTargetTagStaging ? 'รับทราบ' : 'ยกเลิก'}
            </button>
            {!isTargetTagStaging && showDeleteTagConfirm && (
              <button
                type="button"
                onClick={() => onConfirmDeleteTag(showDeleteTagConfirm)}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-2xs flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>ยืนยันลบรายการนี้</span>
              </button>
            )}
          </div>
        }
      >
        {isTargetTagStaging ? (
          <div className="bg-amber-50/90 p-3.5 rounded-xl border border-amber-200 text-xs text-amber-900 space-y-1.5">
            <div className="flex items-center gap-1.5 font-bold">
              <ShieldAlert className="w-4 h-4 text-amber-600" />
              <span>พื้นที่พักรอจัดหมวดหมู่ (Staging Tag)</span>
            </div>
            <p className="text-[11px] text-amber-800">
              หมวดหมู่นี้เป็นค่าเริ่มต้นของระบบสำหรับรองรับคลิปนำเข้าใหม่ ไม่สามารถลบได้
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {targetTag && (
              <div className="bg-white/95 p-3 rounded-xl border border-indigo-100 space-y-1">
                <div className="flex items-center gap-2">
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                      isMainCategory
                        ? 'bg-sky-50 text-sky-800 border-sky-200'
                        : 'bg-indigo-50 text-indigo-800 border-indigo-200'
                    }`}
                  >
                    {isMainCategory ? 'Tier 1' : 'Tag'}
                  </span>
                  <span className="text-xs font-extrabold text-slate-900">
                    #{targetTag.name}
                  </span>
                </div>
                {parentMainCat && (
                  <div className="text-[11px] text-slate-500">
                    สังกัดอยู่ใต้หมวดหลัก:{' '}
                    <span className="font-semibold text-slate-800">
                      #{parentMainCat.name}
                    </span>
                  </div>
                )}
              </div>
            )}

            <div className="bg-rose-50/85 p-3.5 rounded-xl border border-rose-200 text-xs text-slate-700 space-y-2">
              <div className="flex items-center gap-1.5 font-bold text-rose-800">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                <span>ผลกระทบที่จะเกิดขึ้น:</span>
              </div>

              {isMainCategory ? (
                <div className="space-y-1.5 text-[11px]">
                  <div className="flex items-center justify-between bg-white/90 px-2.5 py-1.5 rounded-lg border border-rose-200/75">
                    <span className="flex items-center gap-1 text-slate-600">
                      <Tag className="w-3 h-3 text-rose-600" />
                      <span>แท็กย่อยด้านในที่จะถูกลบด้วย:</span>
                    </span>
                    <span className="font-bold font-mono text-rose-700 tabular-nums">
                      {childSubcategories.length}
                    </span>
                  </div>

                  <div className="flex items-center justify-between bg-white/90 px-2.5 py-1.5 rounded-lg border border-rose-200/75">
                    <span className="flex items-center gap-1 text-slate-600">
                      <Film className="w-3 h-3 text-rose-600" />
                      <span>คลิปฟุตเทจที่จะถูกปลดป้ายนี้:</span>
                    </span>
                    <span className="font-bold font-mono text-rose-700 tabular-nums">
                      {affectedFootages.length} คลิป
                    </span>
                  </div>

                  {childSubcategories.length > 0 && (
                    <p className="text-[10px] text-slate-500 pt-1">
                      รายการที่จะถูกลบ:{' '}
                      {childSubcategories
                        .map((s) => s.name)
                        .slice(0, 4)
                        .join(', ')}
                      {childSubcategories.length > 4
                        ? ` และอีก ${childSubcategories.length - 4} รายการ`
                        : ''}
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-1 text-[11px]">
                  <div className="flex items-center justify-between bg-white/90 px-2.5 py-1.5 rounded-lg border border-rose-200/75">
                    <span className="flex items-center gap-1 text-slate-600">
                      <Film className="w-3 h-3 text-rose-600" />
                      <span>คลิปฟุตเทจที่ติดป้ายนี้อยู่:</span>
                    </span>
                    <span className="font-bold font-mono text-rose-700 tabular-nums">
                      {affectedFootages.length} คลิป
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-500 pt-1">
                    คลิปฟุตเทจจะไม่สูญหาย แต่ป้ายแท็กนี้จะถูกปลดออกจากคลิปดังกล่าว
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </BaseModal>

      {/* 4. Batch Delete Selected Tags Confirm Modal */}
      {setShowBatchDeleteConfirm && onConfirmBatchDelete && (
        <BaseModal
          isOpen={showBatchDeleteConfirm}
          onClose={() => setShowBatchDeleteConfirm(false)}
          maxWidthClass="max-w-md"
          icon={<Trash2 className="w-5 h-5 text-rose-600" />}
          title={`ยืนยันการลบแท็กที่เลือก (${selectedTagIds.length} รายการ)?`}
          subtitle="ลบหลายรายการพร้อมกันและซิงก์ขึ้น Cloud ทันที"
          bodyClassName="p-5 bg-white/60 space-y-3.5"
          footer={
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowBatchDeleteConfirm(false)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-600 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl cursor-pointer transition-colors"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={onConfirmBatchDelete}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-2xs flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>ยืนยันลบทั้ง {selectedTagIds.length} แท็ก</span>
              </button>
            </div>
          }
        >
          {(() => {
            const selectedSet = new Set(
              selectedTagIds.filter((id) => !isStagingTagId(id))
            );
            const selectedTagsList = tags.filter((t) => selectedSet.has(t.id));
            const cascadedSubtags = tags.filter(
              (t) =>
                t.parentId &&
                selectedSet.has(t.parentId) &&
                !selectedSet.has(t.id)
            );
            const allRemoveSet = new Set([
              ...Array.from(selectedSet),
              ...cascadedSubtags.map((s) => s.id),
            ]);
            const batchAffectedClipsCount = computedFootage.filter((f) =>
              f.tags.some((tid) => allRemoveSet.has(tid))
            ).length;

            return (
              <div className="space-y-3">
                <div className="bg-white/95 p-3 rounded-xl border border-indigo-100 space-y-1.5">
                  <div className="text-[11px] font-bold text-slate-700 tabular-nums">
                    รายการแท็กที่เลือก ({selectedTagsList.length} แท็ก):
                  </div>
                  <div className="flex flex-wrap gap-1 max-h-28 overflow-y-auto scrollbar-thin">
                    {selectedTagsList.slice(0, 18).map((t) => (
                      <span
                        key={t.id}
                        className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-indigo-50/75 text-slate-800 border border-indigo-100"
                      >
                        #{t.name}
                      </span>
                    ))}
                    {selectedTagsList.length > 18 && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 text-slate-500">
                        และอีก {selectedTagsList.length - 18} แท็ก...
                      </span>
                    )}
                  </div>
                </div>

                <div className="bg-rose-50/85 p-3.5 rounded-xl border border-rose-200 text-xs text-slate-700 space-y-2">
                  <div className="flex items-center gap-1.5 font-bold text-rose-800">
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                    <span>ผลกระทบที่จะเกิดขึ้น:</span>
                  </div>
                  <div className="space-y-1.5 text-[11px]">
                    {cascadedSubtags.length > 0 && (
                      <div className="flex items-center justify-between bg-white/90 px-2.5 py-1.5 rounded-lg border border-rose-200/75">
                        <span className="flex items-center gap-1 text-slate-600">
                          <Tag className="w-3 h-3 text-rose-600" />
                          <span>แท็กย่อยด้านในที่จะถูกลบพ่วงด้วย:</span>
                        </span>
                        <span className="font-bold font-mono text-rose-700 tabular-nums">
                          {cascadedSubtags.length} แท็กย่อย
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between bg-white/90 px-2.5 py-1.5 rounded-lg border border-rose-200/75">
                      <span className="flex items-center gap-1 text-slate-600">
                        <Film className="w-3 h-3 text-rose-600" />
                        <span>คลิปฟุตเทจที่จะถูกปลดป้ายแท็กเหล่านี้:</span>
                      </span>
                      <span className="font-bold font-mono text-rose-700 tabular-nums">
                        {batchAffectedClipsCount} คลิป
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </BaseModal>
      )}
    </>
  );
};
