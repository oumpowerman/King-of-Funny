import {
  getCmsSupabaseClient,
  isCmsSupabaseConfigured,
} from '../firebase/cmsSupabaseConfig';
import type {
  EntityPresenceMember,
  GuardedEntityKind,
} from '../types/concurrency.types';

const TAB_SESSION_ID =
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;

interface RawPresenceMeta {
  sessionId?: string;
  userId?: string;
  displayName?: string;
  email?: string;
  entityKind?: GuardedEntityKind;
  entityId?: string;
  mode?: 'VIEWING' | 'EDITING';
  joinedAt?: string;
}

export interface EntityPresenceSubscriptionParams {
  entityKind: GuardedEntityKind;
  entityId: string;
  userId: string;
  displayName: string;
  email: string;
  mode: 'VIEWING' | 'EDITING';
  onPeersChange: (peers: EntityPresenceMember[]) => void;
}

export interface EntityPresenceHandle {
  updateMode: (mode: 'VIEWING' | 'EDITING') => void;
  unsubscribe: () => void;
}

/**
 * Joins a real-time Supabase Presence WebSocket channel scoped to a single
 * Footage, Episode, or RawSource record. Uses ephemeral WebSocket presence
 * (zero database writes) and cleans up automatically when tabs close or disconnect.
 */
export function subscribeEntityPresence(
  params: EntityPresenceSubscriptionParams
): EntityPresenceHandle {
  const {
    entityKind,
    entityId,
    userId,
    displayName,
    email,
    onPeersChange,
  } = params;

  let currentMode: 'VIEWING' | 'EDITING' = params.mode;
  let isSubscribed = false;
  let isClosed = false;
  const joinedAt = new Date().toISOString();

  if (!isCmsSupabaseConfigured() || !entityId) {
    onPeersChange([]);
    return {
      updateMode: () => {},
      unsubscribe: () => {},
    };
  }

  const client = getCmsSupabaseClient();
  if (!client) {
    onPeersChange([]);
    return {
      updateMode: () => {},
      unsubscribe: () => {},
    };
  }

  const safeId = entityId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const channelName = `cms_presence:${entityKind}:${safeId}`;
  const channel = client.channel(channelName, {
    config: {
      presence: {
        key: TAB_SESSION_ID,
      },
    },
  });

  const buildPayload = () => ({
    sessionId: TAB_SESSION_ID,
    userId,
    displayName,
    email,
    entityKind,
    entityId,
    mode: currentMode,
    joinedAt,
  });

  const emitSnapshot = () => {
    if (isClosed) return;
    const rawState = channel.presenceState<RawPresenceMeta>();
    const bySession = new Map<string, EntityPresenceMember>();

    Object.entries(rawState).forEach(([key, metas]) => {
      if (!Array.isArray(metas)) return;
      metas.forEach((meta) => {
        const sessionId =
          typeof meta.sessionId === 'string' && meta.sessionId
            ? meta.sessionId
            : key;
        if (sessionId === TAB_SESSION_ID) return;

        const peerUserId = typeof meta.userId === 'string' ? meta.userId : '';
        const peerEmail = typeof meta.email === 'string' ? meta.email : '';
        const peerName =
          typeof meta.displayName === 'string' && meta.displayName.trim()
            ? meta.displayName.trim()
            : peerEmail || 'เพื่อนร่วมทีม';

        bySession.set(sessionId, {
          sessionId,
          userId: peerUserId,
          displayName: peerName,
          email: peerEmail,
          entityKind,
          entityId,
          mode: meta.mode === 'EDITING' ? 'EDITING' : 'VIEWING',
          joinedAt:
            typeof meta.joinedAt === 'string' && meta.joinedAt
              ? meta.joinedAt
              : new Date().toISOString(),
          isSameUserOtherTab: Boolean(userId && peerUserId === userId),
        });
      });
    });

    const sorted = Array.from(bySession.values()).sort((a, b) => {
      if (a.isSameUserOtherTab !== b.isSameUserOtherTab) {
        return a.isSameUserOtherTab ? 1 : -1;
      }
      if (a.mode !== b.mode) {
        return a.mode === 'EDITING' ? -1 : 1;
      }
      return a.joinedAt.localeCompare(b.joinedAt);
    });

    onPeersChange(sorted);
  };

  channel
    .on('presence', { event: 'sync' }, emitSnapshot)
    .on('presence', { event: 'join' }, emitSnapshot)
    .on('presence', { event: 'leave' }, emitSnapshot)
    .subscribe((status) => {
      if (isClosed) return;
      if (status === 'SUBSCRIBED') {
        isSubscribed = true;
        void channel.track(buildPayload());
      } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR') {
        isSubscribed = false;
      }
    });

  return {
    updateMode(nextMode: 'VIEWING' | 'EDITING') {
      if (isClosed || currentMode === nextMode) return;
      currentMode = nextMode;
      if (isSubscribed) {
        void channel.track(buildPayload());
      }
    },
    unsubscribe() {
      if (isClosed) return;
      isClosed = true;
      isSubscribed = false;
      void channel.untrack().catch(() => {});
      void client.removeChannel(channel);
    },
  };
}
