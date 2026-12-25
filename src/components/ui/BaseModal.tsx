import React, { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { X } from 'lucide-react';
import {
  getModalStackSnapshot,
  parseZIndexWeight,
  registerModalInStack,
  subscribeModalStack,
  unregisterModalFromStack,
} from './modalStack';

export interface BaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  headerRight?: React.ReactNode;
  headerContent?: React.ReactNode;
  footer?: React.ReactNode;
  maxWidthClass?: string;
  heightClass?: string;
  fitWidthOnDesktop?: boolean;
  fullScreen?: boolean;
  bodyClassName?: string;
  closeOnBackdropClick?: boolean;
  closeOnEsc?: boolean;
  zIndexClass?: string;
  children: React.ReactNode;
}

export const BaseModal: React.FC<BaseModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  icon,
  badge,
  headerRight,
  headerContent,
  footer,
  maxWidthClass = 'max-w-4xl',
  heightClass = 'max-h-[90dvh] sm:max-h-[85dvh]',
  fitWidthOnDesktop = false,
  fullScreen = false,
  bodyClassName = 'p-3.5 sm:p-5 bg-white/55',
  closeOnBackdropClick = true,
  closeOnEsc = true,
  zIndexClass = 'z-50',
  children,
}) => {
  const modalId = useId();
  const zWeight = parseZIndexWeight(zIndexClass);
  const modalStack = useSyncExternalStore(
    subscribeModalStack,
    getModalStackSnapshot,
    getModalStackSnapshot
  );

  const stackIndex = modalStack.findIndex((entry) => entry.id === modalId);
  const isTopMost =
    isOpen && stackIndex !== -1 && stackIndex === modalStack.length - 1;

  const lastStackedRef = useRef(false);
  if (isOpen && stackIndex !== -1) {
    lastStackedRef.current = stackIndex > 0;
  }
  const useLightStackedBackdrop =
    stackIndex !== -1 ? stackIndex > 0 : lastStackedRef.current;

  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mql = window.matchMedia('(max-width: 639px)');
    const handleChange = (e: MediaQueryListEvent) => setIsMobileViewport(e.matches);
    setIsMobileViewport(mql.matches);
    mql.addEventListener('change', handleChange);
    return () => mql.removeEventListener('change', handleChange);
  }, []);

  // 1. Register / unregister in global ordered modal stack (governs scroll lock + layering)
  useEffect(() => {
    if (!isOpen) {
      unregisterModalFromStack(modalId);
      return;
    }

    registerModalInStack(modalId, zWeight);
    return () => {
      unregisterModalFromStack(modalId);
    };
  }, [isOpen, modalId, zWeight]);

  // 2. Topmost-only Escape key listener effect
  useEffect(() => {
    if (!isOpen || !closeOnEsc || !isTopMost) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, closeOnEsc, isTopMost]);

  if (typeof document === 'undefined') return null;

  const isBottomSheet = isMobileViewport && !fullScreen;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className={`fixed inset-0 ${zIndexClass} overscroll-contain ${
            useLightStackedBackdrop
              ? 'bg-indigo-950/12'
              : 'bg-indigo-950/28 backdrop-blur-xs'
          }`}
          onClick={closeOnBackdropClick ? onClose : undefined}
        />
      )}

      {isOpen && (
        <motion.div
          key="modal-surface"
          role="dialog"
          aria-modal="true"
          initial={
            isBottomSheet
              ? { y: '100%' }
              : { opacity: 0, scale: fullScreen ? 1 : 0.96, y: fullScreen ? 0 : 10 }
          }
          animate={
            isBottomSheet
              ? { y: 0 }
              : { opacity: 1, scale: 1, y: 0 }
          }
          exit={
            isBottomSheet
              ? { y: '100%' }
              : { opacity: 0, scale: fullScreen ? 1 : 0.96, y: fullScreen ? 0 : 8 }
          }
          transition={
            isBottomSheet
              ? { type: 'spring', stiffness: 400, damping: 36 }
              : { duration: 0.18, ease: [0.22, 1, 0.36, 1] }
          }
          className={`fixed inset-0 ${zIndexClass} flex pointer-events-none overscroll-contain ${
            fullScreen
              ? 'items-center justify-center p-0'
              : 'items-end sm:items-center justify-center p-0 sm:p-4'
          }`}
        >
          {/* Dialog Panel Surface */}
          <div
            onClick={(e) => e.stopPropagation()}
            className={`relative z-10 pointer-events-auto flex flex-col overflow-hidden ios-glass-modal border border-white/90 ${
              fullScreen
                ? 'w-screen h-dvh rounded-none'
                : `${fitWidthOnDesktop ? 'w-full lg:w-auto' : 'w-full'} ${maxWidthClass} ${heightClass} rounded-t-3xl sm:rounded-3xl`
            }`}
          >
            {/* Mobile Bottom Sheet Top Drag Pill Indicator */}
            {isBottomSheet && (
              <div className="pt-2 pb-1 flex justify-center bg-white/75 shrink-0 sm:hidden">
                <div className="w-10 h-1 rounded-full bg-indigo-200/90" />
              </div>
            )}

            {/* Slim Compact Header Section (Pinned shrink-0) */}
            {(title || headerContent || headerRight) && (
              <header className="bg-gradient-to-r from-sky-50/70 via-white/80 to-pink-50/70 border-b border-indigo-100/80 shrink-0">
                <div className="px-3.5 sm:px-4 py-2.5 flex items-center justify-between gap-2 min-w-0">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    {icon && (
                      <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-gradient-to-br from-sky-100/90 via-indigo-100/90 to-pink-100/80 border border-white/90 flex items-center justify-center text-indigo-600 shrink-0 shadow-2xs">
                        {icon}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {typeof title === 'string' ? (
                          <h2 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                            {title}
                          </h2>
                        ) : (
                          title
                        )}
                        {badge && <div className="shrink-0 flex items-center">{badge}</div>}
                      </div>
                      {subtitle && (
                        <div className="text-[11px] text-slate-500 truncate leading-tight mt-0.5">
                          {subtitle}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {headerRight}
                    <button
                      type="button"
                      onClick={onClose}
                      className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-white/80 hover:bg-indigo-50 text-slate-500 hover:text-indigo-700 border border-indigo-100/90 shadow-2xs flex items-center justify-center transition-colors cursor-pointer shrink-0"
                      aria-label="ปิดหน้าต่าง"
                      title="ปิดหน้าต่าง (Esc)"
                    >
                      <X className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </button>
                  </div>
                </div>

                {headerContent && (
                  <div className="px-3.5 sm:px-4 pb-2 pt-0">{headerContent}</div>
                )}
              </header>
            )}

            {/* Scrollable Body Content with Ultra-Slim Scrollbar */}
            <div
              className={`flex-1 min-h-0 ${
                bodyClassName.includes('overflow-')
                  ? ''
                  : 'overflow-y-auto overflow-x-hidden scrollbar-thin'
              } overscroll-contain ${bodyClassName}`}
            >
              {children}
            </div>

            {/* Slim Single-Row Pinned Footer */}
            {footer && (
              <footer className="px-3.5 sm:px-4 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] bg-white/75 border-t border-indigo-100/80 shrink-0">
                {footer}
              </footer>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
