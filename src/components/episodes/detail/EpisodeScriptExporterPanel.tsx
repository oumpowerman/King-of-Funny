import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Mic,
  RotateCcw,
  Scissors,
} from 'lucide-react';
import { Episode } from '../../../types/episode.types';
import { ComputedFootage } from '../../../types/footage.types';
import { CategoryTag } from '../../../types/tag.types';
import {
  downloadScriptTextFile,
  formatThaiShortDateDDMMYY,
  generateEditorTemplateScript,
  generateVoiceoverTemplateScript,
} from '../../../utils/episodeScriptGenerator';
import { copyTextToClipboard } from '../../../utils/episodeShareUrl';
import { useChannelBrand } from '../../../hooks/useChannelBrand';

export type ScriptTemplateMode = 'EDITOR_SCRIPT' | 'VOICEOVER_TTS';

interface EpisodeScriptExporterPanelProps {
  episode: Episode;
  computedFootageMap: Record<string, ComputedFootage>;
  tagMap: Record<string, CategoryTag>;
  compact?: boolean;
}

export const EpisodeScriptExporterPanel: React.FC<
  EpisodeScriptExporterPanelProps
> = ({ episode, computedFootageMap, tagMap, compact = false }) => {
  const [activeMode, setActiveMode] =
    useState<ScriptTemplateMode>('EDITOR_SCRIPT');
  const [copiedMode, setCopiedMode] = useState<ScriptTemplateMode | null>(null);
  const [downloadedNotice, setDownloadedNotice] = useState<string | null>(null);

  const { scriptTemplate } = useChannelBrand();

  const shortDate = useMemo(
    () => formatThaiShortDateDDMMYY(episode.publishDate, scriptTemplate.dateEra),
    [episode.publishDate, scriptTemplate.dateEra]
  );

  const autoEditorScript = useMemo(
    () =>
      generateEditorTemplateScript(
        episode,
        computedFootageMap,
        tagMap,
        scriptTemplate
      ),
    [episode, computedFootageMap, tagMap, scriptTemplate]
  );

  const autoVoiceoverScript = useMemo(
    () =>
      generateVoiceoverTemplateScript(
        episode,
        computedFootageMap,
        tagMap,
        scriptTemplate
      ),
    [episode, computedFootageMap, tagMap, scriptTemplate]
  );

  const [customEditorScript, setCustomEditorScript] =
    useState(autoEditorScript);
  const [customVoiceoverScript, setCustomVoiceoverScript] =
    useState(autoVoiceoverScript);

  useEffect(() => {
    setCustomEditorScript(autoEditorScript);
  }, [autoEditorScript]);

  useEffect(() => {
    setCustomVoiceoverScript(autoVoiceoverScript);
  }, [autoVoiceoverScript]);

  const currentScriptText =
    activeMode === 'EDITOR_SCRIPT' ? customEditorScript : customVoiceoverScript;

  const isEdited =
    activeMode === 'EDITOR_SCRIPT'
      ? customEditorScript !== autoEditorScript
      : customVoiceoverScript !== autoVoiceoverScript;

  const epNo = episode.categoryEpisodeNo || 1;
  const editorFileName = `Template_Script_${shortDate}_EP${epNo}.txt`;
  const voiceoverFileName = `${scriptTemplate.editorScriptHeaderPrefix} ${shortDate} .txt`;
  const currentFileName =
    activeMode === 'EDITOR_SCRIPT' ? editorFileName : voiceoverFileName;

  const handleCopyCurrent = async () => {
    const ok = await copyTextToClipboard(currentScriptText);
    if (!ok) return;
    setCopiedMode(activeMode);
    setTimeout(() => setCopiedMode(null), 1800);
  };

  const handleDownloadCurrent = () => {
    downloadScriptTextFile(currentFileName, currentScriptText);
    setDownloadedNotice(`ดาวน์โหลด ${currentFileName} แล้ว`);
    setTimeout(() => setDownloadedNotice(null), 2200);
  };

  const handleDownloadBoth = () => {
    downloadScriptTextFile(editorFileName, customEditorScript);
    setTimeout(() => {
      downloadScriptTextFile(voiceoverFileName, customVoiceoverScript);
    }, 180);
    setDownloadedNotice('ดาวน์โหลดครบทั้ง 2 ไฟล์แล้ว');
    setTimeout(() => setDownloadedNotice(null), 2400);
  };

  const handleResetToAuto = () => {
    if (activeMode === 'EDITOR_SCRIPT') {
      setCustomEditorScript(autoEditorScript);
    } else {
      setCustomVoiceoverScript(autoVoiceoverScript);
    }
  };

  return (
    <div className="bg-white/95 border border-indigo-100/90 rounded-2xl p-3.5 sm:p-4 space-y-3 shadow-2xs">
      {/* Top Toolbar: Segmented Mode Switch + Download Both */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100/90 border border-indigo-100/80">
          <button
            type="button"
            onClick={() => setActiveMode('EDITOR_SCRIPT')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              activeMode === 'EDITOR_SCRIPT'
                ? 'bg-white text-indigo-700 shadow-2xs border border-indigo-100/90'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Scissors className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
            <span>สคริปต์ตัดต่อ</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveMode('VOICEOVER_TTS')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              activeMode === 'VOICEOVER_TTS'
                ? 'bg-white text-pink-700 shadow-2xs border border-pink-100/90'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Mic className="w-3.5 h-3.5 text-pink-500 shrink-0" />
            <span>สคริปต์เจนเสียง</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleDownloadBoth}
          title="ดาวน์โหลดไฟล์ .txt ทั้งสคริปต์ตัดต่อและเจนเสียงพร้อมกัน"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-indigo-50/70 text-slate-700 hover:text-indigo-700 border border-indigo-200/80 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
          <span>โหลดทั้ง 2 ไฟล์</span>
        </button>
      </div>

      {/* File Name Row + Optional Reset */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
          <span className="font-mono font-semibold truncate text-slate-600">
            {currentFileName}
          </span>
          {isEdited && (
            <button
              type="button"
              onClick={handleResetToAuto}
              aria-label="รีเซ็ตสคริปต์กลับเป็นค่าอัตโนมัติ"
              title="รีเซ็ตกลับเป็นข้อความอัตโนมัติ"
              className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
              <span>รีเซ็ต</span>
            </button>
          )}
        </div>

        <textarea
          rows={compact ? 8 : 12}
          value={currentScriptText}
          onChange={(e) => {
            if (activeMode === 'EDITOR_SCRIPT') {
              setCustomEditorScript(e.target.value);
            } else {
              setCustomVoiceoverScript(e.target.value);
            }
          }}
          className="w-full p-3.5 rounded-xl bg-slate-50/70 focus:bg-white border border-indigo-100/90 text-xs font-mono text-slate-800 leading-relaxed focus:outline-hidden focus:border-indigo-400 focus:ring-2 focus:ring-indigo-200/50 resize-y"
          spellCheck={false}
        />
      </div>

      {/* Action Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div className="text-[11px] min-h-4">
          {downloadedNotice && (
            <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
              <Check className="w-3.5 h-3.5 text-emerald-600" />
              <span>{downloadedNotice}</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          <button
            type="button"
            onClick={() => void handleCopyCurrent()}
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              copiedMode === activeMode
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-white hover:bg-indigo-50/70 text-slate-700 border-indigo-200/80'
            }`}
          >
            {copiedMode === activeMode ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span>คัดลอกแล้ว</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-slate-500" />
                <span>คัดลอก</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadCurrent}
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shadow-2xs ${
              activeMode === 'EDITOR_SCRIPT'
                ? 'bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-700 hover:to-sky-700'
                : 'bg-gradient-to-r from-pink-500 to-indigo-600 hover:from-pink-600 hover:to-indigo-700'
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>ดาวน์โหลด .txt</span>
          </button>
        </div>
      </div>
    </div>
  );
};
