import React, { useState } from 'react';
import {
  Activity,
  MessageSquare,
  Play,
  Send,
  Sparkles,
} from 'lucide-react';
import { useCMS } from '../../../context/CMSContext';
import { STAGING_TAG_ID } from '../../../services/seedData';
import { BaseModal } from '../../ui/BaseModal';
import { parseLineFootageCommand } from './lineAppsScriptTemplate';
import { LineConnectionStatusPanel } from './LineConnectionStatusPanel';

interface LineOaIntegrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenQuickDriveLinker?: () => void;
}

interface SimChatMessage {
  id: string;
  sender: 'USER' | 'BOT';
  text: string;
  timestamp: string;
}

export const LineOaIntegrationModal: React.FC<LineOaIntegrationModalProps> = ({
  isOpen,
  onClose,
  onOpenQuickDriveLinker,
}) => {
  const { batchAddDirectFootage, computedFootage, missingDriveFootages } =
    useCMS();

  const [activeTab, setActiveTab] = useState<'STATUS_AND_SETUP' | 'SIMULATOR'>(
    'STATUS_AND_SETUP'
  );

  // Simulator state
  const [simInput, setSimInput] = useState(
    '#ฟุต คลิปฮาจังหวะหันมามอง https://vt.tiktok.com/ZS8example/ โน้ต: ขยี้ตอนจบ'
  );
  const [isSendingSim, setIsSendingSim] = useState(false);
  const [simMessages, setSimMessages] = useState<SimChatMessage[]>([
    {
      id: 'welcome-msg',
      sender: 'BOT',
      text:
        'ทดสอบพิมพ์คำสั่งเหมือนส่งในแชท LINE OA ได้เลยครับ:\n' +
        '• #ฟุต ชื่อคลิป https://vt.tiktok.com/xxx\n' +
        '• #ฟุต https://youtube.com/shorts/xxx\n' +
        '• #เช็คฟุต (เช็คคลิปที่ยังไม่มีลิงก์ Drive)',
      timestamp: 'พร้อมใช้งาน',
    },
  ]);

  const handleSendSimulation = async (
    e?: React.FormEvent,
    customText?: string
  ) => {
    if (e) e.preventDefault();
    const raw = (customText !== undefined ? customText : simInput).trim();
    if (!raw || isSendingSim) return;

    const nowTime = new Date().toLocaleTimeString('th-TH', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const userMsg: SimChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'USER',
      text: raw,
      timestamp: nowTime,
    };

    setSimMessages((prev) => [...prev, userMsg]);
    if (customText === undefined) {
      setSimInput('');
    }

    const parsed = parseLineFootageCommand(raw);

    if (parsed.type === 'IGNORE') {
      setSimMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          sender: 'BOT',
          text: 'ข้อความทั่วไปที่ไม่ได้ขึ้นต้นด้วย #ฟุต หรือ #เช็คฟุต บอทจะข้ามไม่บันทึกครับ',
          timestamp: nowTime,
        },
      ]);
      return;
    }

    if (parsed.type === 'HELP') {
      setSimMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          sender: 'BOT',
          text:
            'กรุณาใส่ลิงก์คลิปด้วยครับ ตัวอย่าง:\n' +
            '#ฟุต ชื่อคลิป https://vt.tiktok.com/xxx\n' +
            'หรือพิมพ์ #เช็คฟุต เพื่อดูคลิปค้างอัปโหลด Drive',
          timestamp: nowTime,
        },
      ]);
      return;
    }

    if (parsed.type === 'CHECK_QUEUE') {
      const socialOnlyList = missingDriveFootages.filter((ft) =>
        Boolean(ft.originalUrl?.trim())
      );
      const targetList =
        socialOnlyList.length > 0 ? socialOnlyList : missingDriveFootages;

      if (targetList.length === 0) {
        setSimMessages((prev) => [
          ...prev,
          {
            id: `b-${Date.now()}`,
            sender: 'BOT',
            text: 'คลิปทั้งหมดในคลังมีลิงก์ Google Drive ครบถ้วนแล้วครับ!',
            timestamp: nowTime,
          },
        ]);
      } else {
        const lines = targetList
          .slice(0, 6)
          .map((ft) => `• ${ft.id}: ${ft.title}`)
          .join('\n');
        const more =
          targetList.length > 6
            ? `\n...และอีก ${targetList.length - 6} รายการ`
            : '';
        setSimMessages((prev) => [
          ...prev,
          {
            id: `b-${Date.now()}`,
            sender: 'BOT',
            text: `มีฟุตเทจที่ยังไม่มีลิงก์ Google Drive จำนวน ${targetList.length} รายการ:\n${lines}${more}`,
            timestamp: nowTime,
          },
        ]);
      }
      return;
    }

    setIsSendingSim(true);
    try {
      const createdList = await batchAddDirectFootage(
        [
          {
            title: parsed.title || 'คลิปจาก LINE รอตั้งชื่อ',
            originalUrl: parsed.originalUrl || '',
            driveFileUrl: '',
            mascotNotes:
              parsed.mascotNotes ||
              'ส่งลิงก์ผ่าน LINE OA (รอโหลดไฟล์ขึ้น Google Drive)',
            tags: [STAGING_TAG_ID],
            durationSec: 25,
          },
        ],
        'CLP'
      );

      const created = createdList[0];
      if (created) {
        setSimMessages((prev) => [
          ...prev,
          {
            id: `b-${Date.now()}`,
            sender: 'BOT',
            text:
              `บันทึกฟุตเทจเข้าคลังเรียบร้อย!\n` +
              `รหัส: ${created.id}\n` +
              `ชื่อ: ${created.title}\n` +
              `ชื่อไฟล์มาตรฐาน: ${created.standardFileName}\n` +
              `สถานะ: รออัปโหลดไฟล์ลง Google Drive`,
            timestamp: nowTime,
          },
        ]);
      }
    } finally {
      setIsSendingSim(false);
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="เชื่อม LINE OA ส่งคลิปเข้าคลังอัตโนมัติ"
      subtitle="Webhook ตรงบนเว็บแอป · พิมพ์ #ฟุต ตามด้วยลิงก์เพื่อบันทึกเข้าคลังทันที"
      icon={<MessageSquare className="w-4 h-4" />}
      maxWidthClass="max-w-4xl"
      bodyClassName="p-3.5 sm:p-5 bg-gradient-to-b from-sky-50/40 via-white/75 to-pink-50/35"
      headerContent={
        <div className="grid grid-cols-2 gap-1 p-1 bg-indigo-100/60 rounded-xl border border-white/80">
          <button
            type="button"
            onClick={() => setActiveTab('STATUS_AND_SETUP')}
            className={`py-1.5 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'STATUS_AND_SETUP'
                ? 'bg-white text-indigo-950 shadow-2xs'
                : 'text-slate-600 hover:text-indigo-900'
            }`}
          >
            <Activity className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span className="truncate">1. สถานะ & เชื่อม Webhook</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('SIMULATOR')}
            className={`py-1.5 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'SIMULATOR'
                ? 'bg-white text-indigo-950 shadow-2xs'
                : 'text-slate-600 hover:text-indigo-900'
            }`}
          >
            <Play className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span className="truncate">2. ทดสอบคำสั่ง LINE</span>
          </button>
        </div>
      }
      footer={
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="text-slate-500 text-[11px] sm:text-xs truncate">
            คลิปจาก LINE OA จะเข้าคิวไม่มีหมวดหมู่และแจ้งเตือนรอใส่ Drive อัตโนมัติ
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs shrink-0 transition-colors cursor-pointer"
          >
            ปิด
          </button>
        </div>
      }
    >
      {activeTab === 'STATUS_AND_SETUP' ? (
        <div className="space-y-3.5">
          {/* Command Quick Cheat Sheet */}
          <div className="ios-glass-card border border-emerald-200/80 bg-gradient-to-r from-emerald-50/75 via-white/90 to-sky-50/75 rounded-2xl p-3.5 space-y-2">
            <div className="text-xs font-extrabold text-emerald-950 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>คำสั่งที่ใช้พิมพ์ในแชท LINE OA</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs divide-y md:divide-y-0 md:divide-x divide-emerald-100/90">
              <div className="pt-1 md:pt-0 md:pr-2">
                <div className="font-bold text-slate-700">1. ส่งเฉพาะลิงก์ด่วน</div>
                <code className="text-[11px] font-mono text-emerald-800 break-all">
                  #ฟุต https://vt.tiktok.com/xxx
                </code>
              </div>
              <div className="pt-2 md:pt-0 md:px-2">
                <div className="font-bold text-slate-700">
                  2. ส่งพร้อมชื่อ & โน้ตพากย์
                </div>
                <code className="text-[11px] font-mono text-emerald-800 break-all">
                  #ฟุต ชื่อคลิป https://... โน้ต: ขยี้ตอนจบ
                </code>
              </div>
              <div className="pt-2 md:pt-0 md:pl-2">
                <div className="font-bold text-slate-700">3. เช็คคิวรอใส่ Drive</div>
                <code className="text-[11px] font-mono text-emerald-800">
                  #เช็คฟุต
                </code>
              </div>
            </div>
          </div>

          <LineConnectionStatusPanel
            isOpen={isOpen}
            computedFootage={computedFootage}
            missingDriveCount={missingDriveFootages.length}
            onOpenQuickDriveLinker={onOpenQuickDriveLinker}
            onCloseModal={onClose}
          />
        </div>
      ) : (
        <div className="space-y-3 flex flex-col">
          <div className="ios-glass-card border border-indigo-200/85 bg-gradient-to-r from-indigo-50/80 via-white/90 to-pink-50/75 rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="text-indigo-950 font-medium">
              <span className="font-bold">ทดสอบส่งคำสั่ง LINE:</span> กดส่งด้วย{' '}
              <code className="font-mono font-bold">#ฟุต</code>{' '}
              เพื่อทดสอบสร้างฟุตเทจเข้าฐานข้อมูลจริงทันที
            </div>

            {onOpenQuickDriveLinker && missingDriveFootages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenQuickDriveLinker();
                }}
                className="px-3 py-1 rounded-xl bg-amber-100 hover:bg-amber-200/80 text-amber-900 border border-amber-200 font-bold text-xs font-mono tabular-nums transition-colors cursor-pointer shrink-0"
              >
                คิววางลิงก์ Drive ({missingDriveFootages.length.toLocaleString()})
              </button>
            )}
          </div>

          {/* Quick Preset Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            <span className="text-[11px] font-bold text-slate-500 shrink-0">
              ลองส่งด่วน:
            </span>
            <button
              type="button"
              onClick={() =>
                void handleSendSimulation(
                  undefined,
                  '#ฟุต คลิปฮาจังหวะหันมามอง https://vt.tiktok.com/ZS8example/ โน้ต: ขยี้ตอนจบ'
                )
              }
              className="px-2.5 py-1 rounded-lg bg-white/90 hover:bg-indigo-50 border border-indigo-100 hover:border-indigo-300 text-[11px] font-semibold text-slate-700 shrink-0 cursor-pointer transition-colors"
            >
              + TikTok พร้อมชื่อ & โน้ต
            </button>
            <button
              type="button"
              onClick={() =>
                void handleSendSimulation(
                  undefined,
                  '#ฟุต https://www.youtube.com/shorts/dQw4w9WgXcQ'
                )
              }
              className="px-2.5 py-1 rounded-lg bg-white/90 hover:bg-indigo-50 border border-indigo-100 hover:border-indigo-300 text-[11px] font-semibold text-slate-700 shrink-0 cursor-pointer transition-colors"
            >
              + ลิงก์ YouTube Shorts
            </button>
            <button
              type="button"
              onClick={() => void handleSendSimulation(undefined, '#เช็คฟุต')}
              className="px-2.5 py-1 rounded-lg bg-white/90 hover:bg-indigo-50 border border-indigo-100 hover:border-indigo-300 text-[11px] font-semibold text-slate-700 shrink-0 cursor-pointer transition-colors"
            >
              พิมพ์ #เช็คฟุต
            </button>
          </div>

          {/* Pastel Chat Window */}
          <div className="min-h-[240px] max-h-[340px] bg-gradient-to-br from-sky-100/55 via-indigo-50/55 to-pink-100/45 border border-indigo-100/85 rounded-2xl p-3.5 overflow-y-auto scrollbar-thin space-y-2.5">
            {simMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.sender === 'USER' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-3.5 py-2.5 text-xs whitespace-pre-wrap leading-relaxed shadow-2xs ${
                    msg.sender === 'USER'
                      ? 'ios-primary-btn text-white font-semibold rounded-br-xs'
                      : 'bg-white/95 text-slate-800 border border-indigo-100/90 rounded-bl-xs'
                  }`}
                >
                  {msg.text}
                </div>
                <span className="text-[10px] text-slate-500 mt-0.5 px-1 font-mono tabular-nums">
                  {msg.sender === 'USER' ? 'คุณ' : 'LINE OA Bot'} · {msg.timestamp}
                </span>
              </div>
            ))}
          </div>

          {/* Chat Input Bar */}
          <form
            onSubmit={(e) => void handleSendSimulation(e)}
            className="flex items-center gap-2 pt-1"
          >
            <input
              type="text"
              value={simInput}
              onChange={(e) => setSimInput(e.target.value)}
              placeholder="พิมพ์คำสั่ง เช่น #ฟุต ชื่อคลิป https://vt.tiktok.com/xxx ..."
              className="flex-1 min-w-0 px-3.5 py-2 text-xs sm:text-sm bg-white/90 border border-indigo-200/85 rounded-xl focus:outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              disabled={!simInput.trim() || isSendingSim}
              className="px-4 py-2 rounded-xl ios-primary-btn disabled:opacity-50 text-white font-bold text-xs flex items-center gap-1.5 transition-opacity cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>ส่งเข้าคลัง</span>
            </button>
          </form>
        </div>
      )}
    </BaseModal>
  );
};
