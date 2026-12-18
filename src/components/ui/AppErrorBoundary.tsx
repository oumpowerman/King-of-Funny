import React from 'react';
import { AlertTriangle, Copy, Check, RotateCcw, Trash2 } from 'lucide-react';
import { hardReloadAndPurgeBrowserCaches } from '../../constants/appVersion';

interface AppErrorBoundaryProps {
  children: React.ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  errorStack: string;
  copied: boolean;
  isPurging: boolean;
}

export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      errorStack: '',
      copied: false,
      isPurging: false,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<AppErrorBoundaryState> {
    return {
      hasError: true,
      errorMessage: error?.message || 'เกิดข้อผิดพลาดที่ไม่คาดคิดระหว่างแสดงผล',
      errorStack: error?.stack || '',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[AppErrorBoundary] Uncaught render error:', error, info);
    if (info?.componentStack) {
      this.setState((prev) => ({
        errorStack: [prev.errorStack, info.componentStack]
          .filter(Boolean)
          .join('\n'),
      }));
    }
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  private handlePurgeAndReload = async (): Promise<void> => {
    this.setState({ isPurging: true });
    try {
      await hardReloadAndPurgeBrowserCaches();
    } catch {
      window.location.reload();
    }
  };

  private handleCopyError = async (): Promise<void> => {
    const payload = [
      `Error: ${this.state.errorMessage}`,
      this.state.errorStack,
    ]
      .filter(Boolean)
      .join('\n\n');
    try {
      await navigator.clipboard.writeText(payload);
      this.setState({ copied: true });
      window.setTimeout(() => {
        this.setState({ copied: false });
      }, 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const { errorMessage, errorStack, copied, isPurging } = this.state;

    return (
      <div className="min-h-dvh w-full bg-slate-50 text-slate-900 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-lg rounded-2xl bg-white border border-rose-200/90 shadow-sm p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="text-base font-bold text-slate-900">
                ไม่สามารถแสดงผลหน้านี้ได้ชั่วคราว
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                ข้อมูลบน Cloud ปลอดภัยครบถ้วน สามารถกดรีโหลดหรือล้างแคชเบราว์เซอร์เพื่อกู้คืนได้ทันที
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-slate-900 text-slate-100 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono text-rose-300 truncate">
                {errorMessage}
              </span>
              <button
                type="button"
                onClick={this.handleCopyError}
                title="คัดลอกรายละเอียดข้อผิดพลาด"
                aria-label="คัดลอกรายละเอียดข้อผิดพลาด"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 shrink-0 cursor-pointer"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copied ? 'คัดลอกแล้ว' : 'คัดลอก'}</span>
              </button>
            </div>
            {errorStack && (
              <pre className="text-[10.5px] font-mono text-slate-300 max-h-36 overflow-auto scrollbar-thin whitespace-pre-wrap break-words leading-relaxed">
                {errorStack}
              </pre>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={this.handlePurgeAndReload}
              disabled={isPurging}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 disabled:opacity-50 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5 text-amber-600" />
              <span>
                {isPurging
                  ? 'กำลังล้างแคช...'
                  : 'ล้างแคชเบราว์เซอร์ & รีโหลด'}
              </span>
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>รีโหลดหน้านี้</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
