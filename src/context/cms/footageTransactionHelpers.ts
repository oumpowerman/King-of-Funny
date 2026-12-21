import { Footage } from '../../types/footage.types';
import { CategoryTag } from '../../types/tag.types';
import {
  FootageActorSnapshot,
  FootageTransactionInput,
} from '../../types/transaction.types';

export function buildCreatorFields(
  actor?: FootageActorSnapshot | null
): Partial<
  Pick<
    Footage,
    'createdByUserId' | 'createdByName' | 'createdByEmail' | 'createdByAvatarUrl'
  >
> {
  if (!actor || !actor.displayName.trim()) return {};
  return {
    ...(actor.userId ? { createdByUserId: actor.userId } : {}),
    createdByName: actor.displayName.trim(),
    ...(actor.email ? { createdByEmail: actor.email.trim() } : {}),
    ...(actor.avatarUrl ? { createdByAvatarUrl: actor.avatarUrl.trim() } : {}),
  };
}

export function formatTagNameList(
  tagIds: string[],
  tagMap: Record<string, CategoryTag>,
  maxItems = 3
): string {
  if (!tagIds || tagIds.length === 0) return 'ยังไม่ระบุหมวด';
  const names = tagIds
    .map((id) => tagMap[id]?.name || id)
    .filter((n) => n.trim().length > 0);
  if (names.length === 0) return 'ยังไม่ระบุหมวด';
  if (names.length <= maxItems) {
    return names.map((n) => `#${n}`).join(', ');
  }
  return `${names
    .slice(0, maxItems)
    .map((n) => `#${n}`)
    .join(', ')} +${names.length - maxItems}`;
}

function sameStringArray(a: string[] = [], b: string[] = []): boolean {
  if (a.length !== b.length) return false;
  const sortedA = [...a].sort();
  const sortedB = [...b].sort();
  for (let i = 0; i < sortedA.length; i += 1) {
    if (sortedA[i] !== sortedB[i]) return false;
  }
  return true;
}

export function buildFootageUpdateTransaction(
  prev: Footage,
  next: Footage,
  tagMap: Record<string, CategoryTag>
): FootageTransactionInput | null {
  const tagsChanged = !sameStringArray(prev.tags, next.tags);
  const changedFieldLabels: string[] = [];
  const changedFieldsMeta: Record<string, unknown> = {};

  if (prev.title !== next.title) {
    changedFieldLabels.push('ชื่อคลิป');
    changedFieldsMeta.title = { from: prev.title, to: next.title };
  }
  if ((prev.rankTitle || '') !== (next.rankTitle || '')) {
    changedFieldLabels.push('ชื่อในสคริปต์');
  }
  if ((prev.punchlineNote || '') !== (next.punchlineNote || '')) {
    changedFieldLabels.push('คำสร้อย');
  }
  if ((prev.mascotNotes || '') !== (next.mascotNotes || '')) {
    changedFieldLabels.push('โน้ตมาสคอต');
  }
  if (prev.originalUrl !== next.originalUrl) {
    changedFieldLabels.push('ลิงก์ต้นทาง');
  }
  if (prev.driveFileUrl !== next.driveFileUrl) {
    changedFieldLabels.push('ลิงก์ Drive');
  }
  if ((prev.timestampRange || '') !== (next.timestampRange || '')) {
    changedFieldLabels.push('ช่วงเวลา');
  }
  if (prev.createdAt !== next.createdAt) {
    changedFieldLabels.push('วันที่สร้าง');
  }
  if (prev.durationSec !== next.durationSec) {
    changedFieldLabels.push('ความยาวคลิป');
  }
  if ((prev.thumbnailUrl || '') !== (next.thumbnailUrl || '')) {
    changedFieldLabels.push('รูปปก');
  }

  if (tagsChanged) {
    changedFieldsMeta.tags = {
      from: prev.tags,
      to: next.tags,
      toNames: next.tags.map((id) => tagMap[id]?.name || id),
    };
  }

  if (!tagsChanged && changedFieldLabels.length === 0) {
    return null;
  }

  if (tagsChanged && changedFieldLabels.length === 0) {
    return {
      footageId: next.id,
      footageTitle: next.title,
      actionType: 'TAG_MOVE',
      sourceFlow: 'DETAIL_EDIT',
      summary: `ย้ายหมวดหมู่เป็น ${formatTagNameList(next.tags, tagMap)}`,
      changes: changedFieldsMeta,
    };
  }

  const allLabels = tagsChanged
    ? [...changedFieldLabels, 'หมวดหมู่']
    : changedFieldLabels;

  return {
    footageId: next.id,
    footageTitle: next.title,
    actionType: 'UPDATE',
    sourceFlow: 'DETAIL_EDIT',
    summary: `แก้ไข ${allLabels.join(', ')}`,
    changes: {
      fields: allLabels,
      ...changedFieldsMeta,
    },
  };
}
