import React from 'react';
import { FolderOpen, Inbox, Layers, Tag } from 'lucide-react';
import { CategoryTag } from '../../../types/tag.types';
import { ReconciledCategoryResult } from '../../../utils/tagReconciler';
import { DriveCategoryStrategy } from './driveImport.types';

interface DriveSubfolderMappingPanelProps {
  categoryStrategy: DriveCategoryStrategy;
  folderCategoryMap: Map<string, ReconciledCategoryResult>;
  activeNewTagsToCreate: CategoryTag[];
  isFolderRoutedToStaging: (folderName: string) => boolean;
  onToggleSubfolderStaging: (folderName: string) => void;
  onStageOnlyUnmatchedFolders: () => void;
}

export const DriveSubfolderMappingPanel: React.FC<DriveSubfolderMappingPanelProps> = ({
  categoryStrategy,
  folderCategoryMap,
  activeNewTagsToCreate,
  isFolderRoutedToStaging,
  onToggleSubfolderStaging,
  onStageOnlyUnmatchedFolders,
}) => {
  return (
    <div
      className={`ios-glass-card border rounded-2xl p-3.5 space-y-2.5 transition-colors ${
        categoryStrategy === 'ALL_TO_STAGING'
          ? 'bg-amber-50/75 border-amber-200/90'
          : 'border-indigo-100/90'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {categoryStrategy === 'ALL_TO_STAGING' ? (
            <Inbox className="w-4 h-4 text-amber-600 shrink-0" />
          ) : (
            <Layers className="w-4 h-4 text-indigo-600 shrink-0" />
          )}
          <span className="text-xs font-bold text-slate-900 truncate">
            {categoryStrategy === 'ALL_TO_STAGING'
              ? `ส่งทุก Subfolder (${folderCategoryMap.size}) เข้าพื้นที่พัก`
              : `จับคู่ Subfolder (${folderCategoryMap.size}) · คลิกเพื่อสลับเข้าพื้นที่พัก`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {categoryStrategy === 'SUBFOLDER_TO_CATEGORY' && (
            <button
              type="button"
              onClick={onStageOnlyUnmatchedFolders}
              className="text-xs font-bold px-2.5 py-1 rounded-xl bg-amber-50/90 hover:bg-amber-100 text-amber-900 border border-amber-200/90 transition-colors cursor-pointer"
              title="โฟลเดอร์ที่มีหมวดตรงอยู่แล้วให้เข้าหมวดเดิม ส่วนโฟลเดอร์ใหม่ที่ยังไม่มีหมวดให้ส่งเข้าพื้นที่พักแทน"
            >
              ส่งโฟลเดอร์ไม่มีหมวดเข้าพื้นที่พัก
            </button>
          )}

          <span
            className={`font-mono tabular-nums font-semibold ${
              activeNewTagsToCreate.length > 0 ? 'text-emerald-700' : 'text-slate-500'
            }`}
          >
            {activeNewTagsToCreate.length > 0
              ? `สร้างหมวดใหม่ ${activeNewTagsToCreate.length}`
              : 'ไม่สร้างหมวดใหม่'}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pt-0.5">
        {Array.from(folderCategoryMap.values()).map((reconciled, i) => {
          const isStaged = isFolderRoutedToStaging(reconciled.folderName);
          return (
            <button
              key={i}
              type="button"
              onClick={() => onToggleSubfolderStaging(reconciled.folderName)}
              title="คลิกเพื่อสลับโฟลเดอร์นี้ระหว่างใช้หมวดหมู่หรือส่งเข้าพื้นที่พัก"
              className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-xl border transition-colors cursor-pointer ${
                isStaged
                  ? 'bg-amber-50/95 text-amber-950 border-amber-200/90 font-semibold'
                  : reconciled.isNew
                  ? 'bg-emerald-50/90 text-emerald-950 border-emerald-200/90 font-semibold hover:bg-emerald-100/80'
                  : 'bg-white/85 text-slate-700 border-indigo-100/90 hover:border-indigo-300'
              }`}
            >
              <FolderOpen className="w-3 h-3 text-slate-400 shrink-0" />
              <span className="font-mono text-xs text-slate-600">
                {reconciled.folderName}
              </span>
              <span className="text-slate-400">➔</span>
              {isStaged ? (
                <>
                  <Inbox className="w-3 h-3 text-amber-600 shrink-0" />
                  <span className="text-amber-900">พื้นที่พัก</span>
                </>
              ) : (
                <>
                  <Tag className="w-3 h-3 text-indigo-600 shrink-0" />
                  <span>#{reconciled.cleanedCategoryName}</span>
                  {reconciled.isNew && (
                    <span className="text-xs font-mono text-emerald-700 font-bold">
                      +ใหม่
                    </span>
                  )}
                </>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
