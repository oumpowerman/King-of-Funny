import React from 'react';
import { TagSelectorInput } from '../../tags/TagSelectorInput';
import { MessageSquareText } from 'lucide-react';

interface DirectStepTagsAndNotesProps {
  selectedTags: string[];
  setSelectedTags: (tags: string[]) => void;
  mascotNotes: string;
  setMascotNotes: (notes: string) => void;
}

export const DirectStepTagsAndNotes: React.FC<DirectStepTagsAndNotesProps> = ({
  selectedTags,
  setSelectedTags,
  mascotNotes,
  setMascotNotes,
}) => {
  return (
    <div className="space-y-3">
      {/* Tag Selector */}
      <div className="bg-gradient-to-br from-sky-50/55 via-white/90 to-pink-50/45 p-3 sm:p-3.5 rounded-2xl border border-indigo-100/90 shadow-2xs">
        <TagSelectorInput
          selectedTagIds={selectedTags}
          onChange={setSelectedTags}
          label="เลือกหมวดหมู่ 3 ชั้น"
          helperText="ข้ามได้ ระบบจะตั้งเป็นพื้นที่พักรอให้อัตโนมัติ"
        />
      </div>

      {/* Mascot Notes */}
      <div className="p-3 sm:p-3.5 rounded-2xl bg-white/85 border border-indigo-100/90 shadow-2xs">
        <label className="text-xs font-bold text-slate-800 mb-1.5 flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5">
            <MessageSquareText className="w-3.5 h-3.5 text-violet-500 shrink-0" />
            <span>โน้ตมุกมาสคอต</span>
          </span>
          <span className="text-[11px] text-slate-400 font-normal">ไม่บังคับ</span>
        </label>
        <textarea
          rows={2}
          value={mascotNotes}
          onChange={(e) => setMascotNotes(e.target.value)}
          placeholder="ระบุจังหวะตบมุก หรือจุดน่าสนใจ..."
          className="w-full px-3 py-2 text-sm bg-indigo-50/30 focus:bg-white border border-indigo-100/90 rounded-xl focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/20 transition-colors text-slate-900 placeholder:text-slate-400"
        />
      </div>
    </div>
  );
};
