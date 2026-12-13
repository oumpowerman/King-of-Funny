import React from 'react';
import { Inbox } from 'lucide-react';
import { STAGING_TAG_ID } from '../../../services/seedData';
import { CategoryTag } from '../../../types/tag.types';
import { ParsedPastedItem } from './driveImport.types';

interface DriveManualPastePanelProps {
  pasteTargetTagId: string;
  onPasteTargetTagIdChange: (tagId: string) => void;
  selectableMainCategories: CategoryTag[];
  pastedText: string;
  onPastedTextChange: (text: string) => void;
  parsedPastedItems: ParsedPastedItem[];
}

export const DriveManualPastePanel: React.FC<DriveManualPastePanelProps> = ({
  pasteTargetTagId,
  onPasteTargetTagIdChange,
  selectableMainCategories,
  pastedText,
  onPastedTextChange,
  parsedPastedItems,
}) => {
  return (
    <div className="ios-glass-card border border-indigo-100/90 rounded-2xl p-3.5 sm:p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs pb-2.5 border-b border-indigo-100/70">
        <span className="font-bold text-slate-800 flex items-center gap-1.5">
          <Inbox className="w-4 h-4 text-amber-600 shrink-0" />
          <span>หมวดหมู่ปลายทาง:</span>
        </span>
        <select
          value={pasteTargetTagId}
          onChange={(e) => onPasteTargetTagIdChange(e.target.value)}
          className="px-3 py-1.5 rounded-xl border border-indigo-200/80 bg-white/90 font-bold text-slate-900 cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-400/30 max-w-full"
        >
          <option value={STAGING_TAG_ID}>
            พื้นที่พักรอจัดหมวดหมู่ (Staging Area - แนะนำ)
          </option>
          {selectableMainCategories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              #{cat.name}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <label
            htmlFor="drive-manual-paste-textarea"
            className="font-bold text-slate-800 truncate"
          >
            รายชื่อไฟล์ หรือ ลิงก์ Google Drive (1 บรรทัดต่อ 1 ไฟล์)
          </label>
          <span className="font-mono tabular-nums text-indigo-700 font-semibold shrink-0">
            {parsedPastedItems.length.toLocaleString()} รายการ
          </span>
        </div>
        <textarea
          id="drive-manual-paste-textarea"
          rows={7}
          value={pastedText}
          onChange={(e) => onPastedTextChange(e.target.value)}
          placeholder={`https://drive.google.com/file/d/1ABC.../view แมวส้มกระโดดพลาดตกโต๊ะ.mp4
https://drive.google.com/file/d/2XYZ.../view น้องหมาโกลเด้นร้องเพลง.mov
พี่แจ๊สตบมุกฮากลางรายการ.mp4`}
          className="w-full p-3 text-xs font-mono bg-white/90 border border-indigo-200/80 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-400/30"
        />
      </div>
    </div>
  );
};
