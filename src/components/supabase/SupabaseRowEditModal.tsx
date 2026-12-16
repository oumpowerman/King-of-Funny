import React, { useEffect, useState } from 'react';
import { FileText, Save } from 'lucide-react';
import { BaseModal } from '../ui/BaseModal';
import { SupabaseSyncRowState } from '../../types/supabaseSync.types';

interface SupabaseRowEditModalProps {
  row: SupabaseSyncRowState | null;
  displayCategory: string | null;
  onClose: () => void;
  onSave: (
    episodeId: string,
    updates: Partial<SupabaseSyncRowState>
  ) => void;
}

export const SupabaseRowEditModal: React.FC<SupabaseRowEditModalProps> = ({
  row,
  displayCategory,
  onClose,
  onSave,
}) => {
  const [description, setDescription] = useState('');
  const [includePillar, setIncludePillar] = useState(false);
  const [includeCategory, setIncludeCategory] = useState(false);

  useEffect(() => {
    if (!row) return;
    setDescription(row.description || '');
    setIncludePillar(row.includePillar);
    setIncludeCategory(row.includeCategory);
  }, [row]);

  const handleSave = () => {
    if (!row) return;
    onSave(row.episode.id, {
      description,
      includePillar,
      includeCategory,
    });
    onClose();
  };

  return (
    <BaseModal
      isOpen={Boolean(row)}
      onClose={onClose}
      maxWidthClass="max-w-lg"
      icon={<FileText className="w-4 h-4 text-indigo-600" />}
      title="คำบรรยาย & หมวดเสริม"
      subtitle={row?.episode.title}
      footer={
        <div className="flex items-center justify-end gap-2 w-full">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            ยกเลิก
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-indigo-500 to-sky-500 hover:from-indigo-600 hover:to-sky-600 text-white shadow-xs transition-colors cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>บันทึก</span>
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700 block">
            คำบรรยาย (Description)
          </label>
          <textarea
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="เว้นว่างไว้เพื่อใช้ค่าอัตโนมัติ"
            className="w-full p-3 text-xs rounded-xl border border-indigo-100 bg-white text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-200/70 focus:border-indigo-300"
          />
        </div>

        <div className="pt-3 border-t border-indigo-100/80 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700">หมวดหมู่เสริม</span>
            <span className="text-[11px] text-slate-500">
              ตรวจพบ:{' '}
              <strong className="text-indigo-700">
                {displayCategory || 'ไม่มี'}
              </strong>
            </span>
          </div>

          <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50/70 border border-indigo-100/80 cursor-pointer hover:bg-indigo-50/40 transition-colors">
            <div>
              <div className="text-xs font-semibold text-slate-800">
                ส่งค่า Pillar
              </div>
              <div className="text-[11px] text-slate-500">
                {includePillar ? displayCategory || 'ตามหมวดหมู่' : 'เว้นว่าง'}
              </div>
            </div>
            <input
              type="checkbox"
              checked={includePillar}
              onChange={(e) => setIncludePillar(e.target.checked)}
              className="w-4 h-4 rounded accent-indigo-600 border-indigo-200 focus:ring-indigo-300 cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50/70 border border-indigo-100/80 cursor-pointer hover:bg-indigo-50/40 transition-colors">
            <div>
              <div className="text-xs font-semibold text-slate-800">
                ส่งค่า Category
              </div>
              <div className="text-[11px] text-slate-500">
                {includeCategory ? displayCategory || 'ตามหมวดหมู่' : 'เว้นว่าง'}
              </div>
            </div>
            <input
              type="checkbox"
              checked={includeCategory}
              onChange={(e) => setIncludeCategory(e.target.checked)}
              className="w-4 h-4 rounded accent-indigo-600 border-indigo-200 focus:ring-indigo-300 cursor-pointer"
            />
          </label>
        </div>
      </div>
    </BaseModal>
  );
};
