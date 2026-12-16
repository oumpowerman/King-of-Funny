import React from 'react';
import { Code2, Copy, Check } from 'lucide-react';
import { BaseModal } from '../ui/BaseModal';
import { SupabaseContentPayload } from '../../types/supabaseSync.types';

interface SupabasePayloadPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  payload: SupabaseContentPayload | null;
  title: string;
}

export const SupabasePayloadPreviewModal: React.FC<
  SupabasePayloadPreviewModalProps
> = ({ isOpen, onClose, payload, title }) => {
  const [copied, setCopied] = React.useState(false);

  if (!payload) return null;

  const jsonString = JSON.stringify(payload, null, 2);

  const handleCopy = () => {
    void navigator.clipboard.writeText(jsonString);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      icon={<Code2 className="w-4 h-4 text-sky-600" />}
      title="JSON Payload · public.contents"
      subtitle={title}
      footer={
        <div className="flex items-center justify-between w-full">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-sky-50 hover:bg-sky-100/80 text-sky-700 border border-sky-200/80 transition-colors cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-emerald-700">คัดลอกแล้ว</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>คัดลอก JSON</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white transition-colors cursor-pointer"
          >
            ปิด
          </button>
        </div>
      }
    >
      <div className="p-4 bg-slate-900 text-sky-100 font-mono text-xs overflow-x-auto max-h-[60dvh] scrollbar-thin rounded-xl border border-indigo-200/30">
        <pre>{jsonString}</pre>
      </div>
    </BaseModal>
  );
};
