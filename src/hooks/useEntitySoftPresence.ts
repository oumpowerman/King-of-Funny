import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  EntityPresenceHandle,
  subscribeEntityPresence,
} from '../services/entityPresenceService';
import type {
  EntityPresenceMember,
  GuardedEntityKind,
} from '../types/concurrency.types';

interface UseEntitySoftPresenceParams {
  entityKind: GuardedEntityKind;
  entityId: string | null | undefined;
  mode?: 'VIEWING' | 'EDITING';
  enabled?: boolean;
}

export function useEntitySoftPresence({
  entityKind,
  entityId,
  mode = 'EDITING',
  enabled = true,
}: UseEntitySoftPresenceParams) {
  const { studioMember, currentUser } = useAuth();
  const [peers, setPeers] = useState<EntityPresenceMember[]>([]);
  const handleRef = useRef<EntityPresenceHandle | null>(null);

  const userId = studioMember?.userId || currentUser?.uid || '';
  const displayName =
    studioMember?.displayName ||
    currentUser?.displayName ||
    studioMember?.email ||
    currentUser?.email ||
    'สมาชิกทีม';
  const email = studioMember?.email || currentUser?.email || '';

  useEffect(() => {
    if (!enabled || !entityId || !userId) {
      setPeers([]);
      return;
    }

    const handle = subscribeEntityPresence({
      entityKind,
      entityId,
      userId,
      displayName,
      email,
      mode,
      onPeersChange: setPeers,
    });
    handleRef.current = handle;

    return () => {
      handle.unsubscribe();
      if (handleRef.current === handle) {
        handleRef.current = null;
      }
      setPeers([]);
    };
    // mode changes are pushed via updateMode without reconnecting the channel
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, entityKind, entityId, userId, displayName, email]);

  useEffect(() => {
    handleRef.current?.updateMode(mode);
  }, [mode]);

  const otherTeammates = useMemo(
    () => peers.filter((peer) => !peer.isSameUserOtherTab),
    [peers]
  );

  const selfOtherTabs = useMemo(
    () => peers.filter((peer) => peer.isSameUserOtherTab),
    [peers]
  );

  return {
    peers,
    otherTeammates,
    selfOtherTabs,
  };
}
