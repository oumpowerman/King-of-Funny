export interface SeasonalCelebrationEvent {
  episodeId: string;
  title: string;
  timestamp: number;
}

type CelebrationListener = (event: SeasonalCelebrationEvent) => void;

const listeners = new Set<CelebrationListener>();

export function emitSeasonalCelebration(
  payload: Omit<SeasonalCelebrationEvent, 'timestamp'>
): void {
  const event: SeasonalCelebrationEvent = {
    ...payload,
    timestamp: Date.now(),
  };
  listeners.forEach((listener) => {
    try {
      listener(event);
    } catch {
      // Never allow celebration UI errors to propagate into episode save handlers
    }
  });
}

export function subscribeSeasonalCelebration(
  listener: CelebrationListener
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
