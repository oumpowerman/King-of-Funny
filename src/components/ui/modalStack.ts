export interface ModalStackEntry {
  id: string;
  zWeight: number;
  seq: number;
}

type StackListener = () => void;

let nextSeq = 0;
let activeStack: ModalStackEntry[] = [];
const listeners = new Set<StackListener>();

export function parseZIndexWeight(zIndexClass?: string): number {
  if (!zIndexClass) return 50;
  const bracketMatch = /z-\[(\d+)\]/.exec(zIndexClass);
  if (bracketMatch) return Number(bracketMatch[1]);
  const utilityMatch = /\bz-(\d+)\b/.exec(zIndexClass);
  if (utilityMatch) return Number(utilityMatch[1]);
  return 50;
}

function syncGlobalScrollLock(isLocked: boolean): void {
  if (typeof document === 'undefined') return;
  const mainEl = document.querySelector('main');
  if (isLocked) {
    document.body.style.overflow = 'hidden';
    if (mainEl) {
      mainEl.style.overflow = 'hidden';
    }
  } else {
    document.body.style.overflow = '';
    if (mainEl) {
      mainEl.style.overflow = '';
    }
  }
}

function emitStackChange(): void {
  syncGlobalScrollLock(activeStack.length > 0);
  listeners.forEach((listener) => listener());
}

export function registerModalInStack(id: string, zWeight: number): void {
  const existing = activeStack.find((entry) => entry.id === id);
  if (existing && existing.zWeight === zWeight) return;

  const seq = existing ? existing.seq : ++nextSeq;
  const filtered = activeStack.filter((entry) => entry.id !== id);
  activeStack = [...filtered, { id, zWeight, seq }].sort(
    (a, b) => a.zWeight - b.zWeight || a.seq - b.seq
  );
  emitStackChange();
}

export function unregisterModalFromStack(id: string): void {
  if (!activeStack.some((entry) => entry.id === id)) return;
  activeStack = activeStack.filter((entry) => entry.id !== id);
  emitStackChange();
}

export function subscribeModalStack(listener: StackListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getModalStackSnapshot(): ModalStackEntry[] {
  return activeStack;
}
