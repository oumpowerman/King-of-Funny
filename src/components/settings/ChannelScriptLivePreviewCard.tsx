import React, { useMemo, useState } from 'react';
import { Mic, Scissors } from 'lucide-react';
import { ChannelScriptTemplate } from '../../types/channelBrand.types';
import { generateSamplePreviewScripts } from '../../utils/episodeScriptGenerator';

interface ChannelScriptLivePreviewCardProps {
  template: ChannelScriptTemplate;
}

export const ChannelScriptLivePreviewCard: React.FC<
  ChannelScriptLivePreviewCardProps
> = ({ template }) => {
  const [previewMode, setPreviewMode] = useState<'EDITOR' | 'VOICEOVER'>('EDITOR');

  const preview = useMemo(
    () => generateSamplePreviewScripts(template),
    [template]
  );

  const activeText =
    previewMode === 'EDITOR' ? preview.editorPreview : preview.voiceoverPreview;

  return (
    <section className="rounded-2xl bg-[#FFFDF9] border border-stone-200/90 p-3.5 sm:p-4 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-xs font-bold text-stone-800">
            ตัวอย่างสคริปต์สด (จำลอง 2 อันดับ)
          </h3>
          <p className="text-[11px] text-stone-500 font-mono tabular-nums mt-0.5">
            วันที่ตัวอย่าง: {preview.shortDate} ({template.dateEra === 'AD' ? 'ค.ศ.' : 'พ.ศ.'})
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-0.5 rounded-xl bg-stone-100/90 border border-stone-200/80">
          <button
            type="button"
            onClick={() => setPreviewMode('EDITOR')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
              previewMode === 'EDITOR'
                ? 'bg-white text-emerald-800 border border-stone-200/80'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Scissors className="w-3 h-3 shrink-0" />
            <span>สคริปต์ตัดต่อ</span>
          </button>
          <button
            type="button"
            onClick={() => setPreviewMode('VOICEOVER')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
              previewMode === 'VOICEOVER'
                ? 'bg-white text-amber-800 border border-stone-200/80'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Mic className="w-3 h-3 shrink-0" />
            <span>สคริปต์เจนเสียง</span>
          </button>
        </div>
      </div>

      <pre className="p-3 rounded-xl bg-[#FAF8F5] border border-stone-200/80 text-[11px] font-mono text-stone-800 leading-relaxed whitespace-pre-wrap overflow-x-auto max-h-56">
        {activeText}
      </pre>
    </section>
  );
};
