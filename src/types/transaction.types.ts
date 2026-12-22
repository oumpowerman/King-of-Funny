export type FootageTransactionAction = 'CREATE' | 'UPDATE' | 'TAG_MOVE' | 'DELETE';

export type FootageTransactionSourceFlow =
  | 'DIRECT_1_TO_1'
  | 'SPLIT_1_TO_N'
  | 'BATCH_IMPORT'
  | 'QUICK_SORT'
  | 'UNDO_QUICK_SORT'
  | 'BATCH_TAG'
  | 'SHEET_TAG_SYNC'
  | 'DETAIL_EDIT'
  | 'TITLE_CLEANUP'
  | 'PUNCHLINE_CLEANUP'
  | 'DATE_SYNC'
  | 'SINGLE_DELETE'
  | 'BATCH_DELETE';

export interface FootageActorSnapshot {
  userId?: string | null;
  displayName: string;
  email?: string | null;
  avatarUrl?: string | null;
}

export interface FootageTransactionInput {
  footageId: string;
  footageTitle: string;
  actionType: FootageTransactionAction;
  sourceFlow?: FootageTransactionSourceFlow;
  summary: string;
  changes?: Record<string, unknown>;
}

export interface FootageTransactionRecord {
  id: string;
  footageId: string;
  footageTitle: string;
  actionType: FootageTransactionAction;
  sourceFlow: string | null;
  actorUserId: string | null;
  actorDisplayName: string;
  actorEmail: string | null;
  actorAvatarUrl?: string | null;
  summary: string;
  changes: Record<string, unknown>;
  createdAt: string;
}

export interface FootageFinderSummaryRow {
  actorDisplayName: string;
  actorAvatarUrl?: string | null;
  seatEmails: string[];
  createdCount: number;
  updatedCount: number;
  tagMoveCount: number;
  deletedCount: number;
  lastActivityAt: string | null;
}

export interface SeatHandoverRecord {
  id: string;
  seatUserId: string;
  seatEmail: string;
  previousHolderName: string;
  newHolderName: string;
  previousHolderAvatarUrl?: string | null;
  newHolderAvatarUrl?: string | null;
  performedBy: string | null;
  performedByName: string | null;
  note: string | null;
  createdAt: string;
}
