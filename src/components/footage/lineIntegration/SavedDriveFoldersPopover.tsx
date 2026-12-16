import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  ChevronDown,
  Folder,
  Loader2,
  Trash2,
} from 'lucide-react';
import { SavedDriveFolderPreset } from '../../../types/driveSync.types';

interface SavedDriveFoldersPopoverProps {
  savedFolders: SavedDriveFolderPreset[];
  activeFolderId: string | null;
  deletingFolderId: string | null;
  onSelectFolder: (preset: SavedDriveFolderPreset) => void;
  onDeleteFolder: (folderId: string) => void;
}

export const SavedDriveFoldersPopover: React.FC<
  SavedDriveFoldersPopoverProps
> = ({
  savedFolders,
  activeFolderId,
  deletingFolderId,
  onSelectFolder,
  onDeleteFolder,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [menuPos, setMenuPos] = useState<{
    top: number;
    left: number;
    width: number;
  }>({ top: 0, left: 0, width: 296 });

  const updateMenuPosition = () => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect || typeof window === 'undefined') return;
    const width = Math.min(320, Math.max(260, window.innerWidth - 24));
    const left = Math.max(
      12,
      Math.min(rect.right - width, window.innerWidth - width - 12)
    );
    const spaceBelow = window.innerHeight - rect.bottom;
    const top =
      spaceBelow < 220 && rect.top > 240
        ? Math.max(12, rect.top - 230)
        : rect.bottom + 6;
    setMenuPos({ top, left, width });
  };

  useEffect(() => {
    if (!isOpen) return;
    updateMenuPosition();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setIsOpen(false);
      }
    };

    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setIsOpen(false);
    };

    const handleReposition = () => updateMenuPosition();

    document.addEventListener('keydown', handleKeyDown, true);
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [isOpen]);

  const activePreset = savedFolders.find((f) => f.folderId === activeFolderId);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        title="เลือกหรือลบโฟลเดอร์ Google Drive ที่บันทึกไว้ใน Supabase"
        className={`w-[152px] px-2.5 py-1.5 text-xs font-semibold border rounded-xl cursor-pointer transition-colors shrink-0 flex items-center justify-between gap-1.5 min-w-0 ${
          isOpen
            ? 'bg-indigo-100/90 border-indigo-300 text-indigo-950'
            : 'bg-indigo-50/80 hover:bg-indigo-100/70 border-indigo-200/80 text-indigo-950'
        }`}
      >
        <span className="truncate">
          {activePreset
            ? activePreset.folderName
            : savedFolders.length > 0
            ? `โฟลเดอร์ที่บันทึก (${savedFolders.length})`
            : 'โฟลเดอร์ที่บันทึก'}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-indigo-600 shrink-0 transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {isOpen && (
              <motion.div
                ref={popoverRef}
                role="listbox"
                aria-label="รายการโฟลเดอร์ Google Drive ที่บันทึกไว้"
                initial={{ opacity: 0, y: -4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.98 }}
                transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
                style={{
                  position: 'fixed',
                  top: menuPos.top,
                  left: menuPos.left,
                  width: menuPos.width,
                }}
                className="z-60 bg-white border border-indigo-200/90 rounded-2xl shadow-xl overflow-hidden"
              >
                <div className="px-3 py-2 bg-gradient-to-r from-sky-50/80 via-white to-indigo-50/70 border-b border-indigo-100/90 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-700">
                    โฟลเดอร์ที่บันทึกบน Supabase
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-indigo-600 font-bold">
                    {savedFolders.length} รายการ
                  </span>
                </div>

                <div className="max-h-60 overflow-y-auto scrollbar-thin divide-y divide-indigo-50">
                  {savedFolders.length === 0 ? (
                    <div className="px-3 py-5 text-center text-xs text-slate-400">
                      ยังไม่มีโฟลเดอร์ที่บันทึก — วางลิงก์ด้านซ้ายเพื่อเพิ่มอัตโนมัติ
                    </div>
                  ) : (
                    savedFolders.map((folder) => {
                      const isActive = folder.folderId === activeFolderId;
                      const isDeleting = deletingFolderId === folder.folderId;

                      return (
                        <div
                          key={folder.folderId}
                          className={`flex items-center gap-1.5 px-2.5 py-2 transition-colors ${
                            isActive
                              ? 'bg-indigo-50/75'
                              : 'hover:bg-sky-50/60'
                          }`}
                        >
                          <button
                            type="button"
                            role="option"
                            aria-selected={isActive}
                            onClick={() => {
                              onSelectFolder(folder);
                              setIsOpen(false);
                            }}
                            className="flex-1 min-w-0 flex items-start gap-2 text-left cursor-pointer"
                          >
                            <div
                              className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                                isActive
                                  ? 'bg-indigo-600 text-white'
                                  : 'bg-sky-50 text-indigo-600 border border-indigo-100'
                              }`}
                            >
                              {isActive ? (
                                <Check className="w-3.5 h-3.5" />
                              ) : (
                                <Folder className="w-3.5 h-3.5" />
                              )}
                            </div>

                            <div className="min-w-0 flex-1">
                              <div
                                className={`text-xs font-bold truncate ${
                                  isActive
                                    ? 'text-indigo-950'
                                    : 'text-slate-800'
                                }`}
                                title={folder.folderName}
                              >
                                {folder.folderName}
                              </div>
                              <div className="text-[10px] font-mono tabular-nums text-slate-400 truncate">
                                {folder.folderId}
                              </div>
                            </div>
                          </button>

                          <button
                            type="button"
                            disabled={Boolean(deletingFolderId)}
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteFolder(folder.folderId);
                            }}
                            aria-label={`ลบโฟลเดอร์ ${folder.folderName}`}
                            title="ลบโฟลเดอร์นี้ออกจากรายการของทีม"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-40 transition-colors cursor-pointer shrink-0"
                          >
                            {isDeleting ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-500" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
};
