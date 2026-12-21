import type {
  EntityFieldDiff,
  GuardedEntityKind,
  GuardedEntityRecord,
} from '../types/concurrency.types';
import type { Episode, EpisodeRankingSlot, EpisodeWorkflowStage, PublishSlot } from '../types/episode.types';
import type { Footage } from '../types/footage.types';
import type { RawSource } from '../types/source.types';
import type { CategoryTag } from '../types/tag.types';

const WORKFLOW_STAGE_LABELS: Record<EpisodeWorkflowStage, string> = {
  '1_MIXING': '1. ผสมฟุตเทจ',
  '2_MASCOT_SCRIPTING': '2. เขียนสคริปต์มาสคอต',
  '3_VIDEO_EDITING': '3. ตัดต่อวิดีโอ',
  '4_PUBLISHED': '4. เผยแพร่แล้ว',
};

const PUBLISH_SLOT_LABELS: Record<PublishSlot, string> = {
  MORNING_0600: 'รอบเช้า 06:00',
  EVENING_1800: 'รอบเย็น 18:00',
};

function cleanStr(val: unknown): string {
  if (val === null || val === undefined) return '';
  return String(val).trim();
}

function displayOrEmpty(val: string): string {
  return val.length > 0 ? val : '— (ว่าง)';
}

function formatTagIds(
  tagIds: string[] | undefined,
  tagMap?: Record<string, CategoryTag>
): string {
  const unique = Array.from(new Set((tagIds || []).filter(Boolean))).sort();
  if (unique.length === 0) return '— (ไม่มีแท็ก)';
  return unique
    .map((id) => (tagMap && tagMap[id]?.name ? tagMap[id].name : id))
    .join(', ');
}

function pushIfDifferent(
  diffs: EntityFieldDiff[],
  fieldKey: string,
  label: string,
  cloudRaw: string,
  localRaw: string
): void {
  if (cloudRaw === localRaw) return;
  diffs.push({
    fieldKey,
    label,
    cloudValue: displayOrEmpty(cloudRaw),
    localValue: displayOrEmpty(localRaw),
  });
}

function formatRankingSlot(slot: EpisodeRankingSlot | undefined): string {
  if (!slot || !slot.footageId) return '— (ยังไม่เลือกคลิป)';
  const parts: string[] = [slot.footageId];
  if (slot.rankTitle?.trim()) parts.push(`ชื่ออันดับ: ${slot.rankTitle.trim()}`);
  if (slot.punchlineNote?.trim()) parts.push(`คำสร้อย: ${slot.punchlineNote.trim()}`);
  if (slot.mascotScript?.trim()) parts.push(`บทพูด: ${slot.mascotScript.trim()}`);
  if (slot.isCustomOverride) parts.push('[ล็อกค่าเฉพาะ EP]');
  return parts.join(' · ');
}

function diffFootage(
  cloud: Footage,
  local: Footage,
  tagMap?: Record<string, CategoryTag>
): EntityFieldDiff[] {
  const diffs: EntityFieldDiff[] = [];

  pushIfDifferent(diffs, 'title', 'ชื่อฟุตเทจ', cleanStr(cloud.title), cleanStr(local.title));
  pushIfDifferent(
    diffs,
    'rankTitle',
    'ชื่อฟุตในสคริปต์',
    cleanStr(cloud.rankTitle),
    cleanStr(local.rankTitle)
  );
  pushIfDifferent(
    diffs,
    'punchlineNote',
    'คำสร้อยประจำฟุตเทจ',
    cleanStr(cloud.punchlineNote),
    cleanStr(local.punchlineNote)
  );
  pushIfDifferent(
    diffs,
    'mascotNotes',
    'โน้ตมาสคอต / มุกตลก',
    cleanStr(cloud.mascotNotes),
    cleanStr(local.mascotNotes)
  );
  pushIfDifferent(
    diffs,
    'tags',
    'แท็กหมวดหมู่',
    formatTagIds(cloud.tags, tagMap),
    formatTagIds(local.tags, tagMap)
  );
  pushIfDifferent(
    diffs,
    'driveFileUrl',
    'ลิงก์ Google Drive',
    cleanStr(cloud.driveFileUrl),
    cleanStr(local.driveFileUrl)
  );
  pushIfDifferent(
    diffs,
    'originalUrl',
    'ลิงก์ต้นทาง',
    cleanStr(cloud.originalUrl),
    cleanStr(local.originalUrl)
  );
  pushIfDifferent(
    diffs,
    'timestampRange',
    'ช่วงเวลาในไลฟ์',
    cleanStr(cloud.timestampRange),
    cleanStr(local.timestampRange)
  );

  return diffs;
}

function diffEpisode(cloud: Episode, local: Episode): EntityFieldDiff[] {
  const diffs: EntityFieldDiff[] = [];

  pushIfDifferent(diffs, 'title', 'ชื่อตอน (EP)', cleanStr(cloud.title), cleanStr(local.title));
  pushIfDifferent(
    diffs,
    'seriesTitle',
    'ชื่อซีรีส์',
    cleanStr(cloud.seriesTitle),
    cleanStr(local.seriesTitle)
  );
  pushIfDifferent(
    diffs,
    'publishDate',
    'วันที่เผยแพร่',
    cleanStr(cloud.publishDate),
    cleanStr(local.publishDate)
  );
  pushIfDifferent(
    diffs,
    'publishSlot',
    'รอบเวลาเผยแพร่',
    PUBLISH_SLOT_LABELS[cloud.publishSlot] || cleanStr(cloud.publishSlot),
    PUBLISH_SLOT_LABELS[local.publishSlot] || cleanStr(local.publishSlot)
  );
  pushIfDifferent(
    diffs,
    'workflowStage',
    'สถานะขั้นตอนงาน',
    WORKFLOW_STAGE_LABELS[cloud.workflowStage] || cleanStr(cloud.workflowStage),
    WORKFLOW_STAGE_LABELS[local.workflowStage] || cleanStr(local.workflowStage)
  );
  pushIfDifferent(
    diffs,
    'isPublished',
    'สถานะการลงคลิป',
    cloud.isPublished ? 'ลงแล้ว' : 'ยังไม่ลง',
    local.isPublished ? 'ลงแล้ว' : 'ยังไม่ลง'
  );
  pushIfDifferent(
    diffs,
    'introMascotScript',
    'สคริปต์เปิดคลิป (Intro)',
    cleanStr(cloud.introMascotScript),
    cleanStr(local.introMascotScript)
  );
  pushIfDifferent(
    diffs,
    'outroMascotScript',
    'สคริปต์ปิดคลิป (Outro)',
    cleanStr(cloud.outroMascotScript),
    cleanStr(local.outroMascotScript)
  );

  const ranks: Array<5 | 4 | 3 | 2 | 1> = [5, 4, 3, 2, 1];
  for (const rank of ranks) {
    const cloudSlot = (cloud.rankings || []).find((s) => s.rank === rank);
    const localSlot = (local.rankings || []).find((s) => s.rank === rank);
    pushIfDifferent(
      diffs,
      `rank_${rank}`,
      `อันดับที่ ${rank}`,
      formatRankingSlot(cloudSlot),
      formatRankingSlot(localSlot)
    );
  }

  const cMaster = cloud.masterVideoInfo;
  const lMaster = local.masterVideoInfo;
  pushIfDifferent(
    diffs,
    'masterDriveUrl',
    'ลิงก์ Master Google Drive',
    cleanStr(cMaster?.masterDriveUrl),
    cleanStr(lMaster?.masterDriveUrl)
  );
  pushIfDifferent(
    diffs,
    'youtubeUrl',
    'ลิงก์ YouTube',
    cleanStr(cMaster?.youtubeUrl),
    cleanStr(lMaster?.youtubeUrl)
  );
  pushIfDifferent(
    diffs,
    'facebookUrl',
    'ลิงก์ Facebook',
    cleanStr(cMaster?.facebookUrl),
    cleanStr(lMaster?.facebookUrl)
  );
  pushIfDifferent(
    diffs,
    'tiktokUrl',
    'ลิงก์ TikTok',
    cleanStr(cMaster?.tiktokUrl),
    cleanStr(lMaster?.tiktokUrl)
  );
  pushIfDifferent(
    diffs,
    'instagramUrl',
    'ลิงก์ Instagram',
    cleanStr(cMaster?.instagramUrl),
    cleanStr(lMaster?.instagramUrl)
  );
  pushIfDifferent(
    diffs,
    'performanceNote',
    'บันทึกผลตอบรับ / โน้ต',
    cleanStr(cMaster?.performanceNote),
    cleanStr(lMaster?.performanceNote)
  );
  pushIfDifferent(
    diffs,
    'coverImageUrl',
    'ไฟล์ปกคลิป',
    cleanStr(cMaster?.coverFileName || cMaster?.coverImageUrl),
    cleanStr(lMaster?.coverFileName || lMaster?.coverImageUrl)
  );
  pushIfDifferent(
    diffs,
    'voiceoverUrl',
    'ไฟล์เสียงพากย์',
    cleanStr(cMaster?.voiceoverFileName || cMaster?.voiceoverUrl),
    cleanStr(lMaster?.voiceoverFileName || lMaster?.voiceoverUrl)
  );
  pushIfDifferent(
    diffs,
    'introVideoUrl',
    'ไฟล์อินโทร (Intro)',
    cleanStr(cMaster?.introFileName || cMaster?.introVideoUrl),
    cleanStr(lMaster?.introFileName || lMaster?.introVideoUrl)
  );

  return diffs;
}

function diffSource(
  cloud: RawSource,
  local: RawSource,
  tagMap?: Record<string, CategoryTag>
): EntityFieldDiff[] {
  const diffs: EntityFieldDiff[] = [];

  pushIfDifferent(diffs, 'title', 'ชื่อต้นฉบับไลฟ์', cleanStr(cloud.title), cleanStr(local.title));
  pushIfDifferent(
    diffs,
    'channelOrCreator',
    'ช่อง / ครีเอเตอร์',
    cleanStr(cloud.channelOrCreator),
    cleanStr(local.channelOrCreator)
  );
  pushIfDifferent(
    diffs,
    'platform',
    'แพลตฟอร์ม',
    cleanStr(cloud.platform),
    cleanStr(local.platform)
  );
  pushIfDifferent(
    diffs,
    'originalUrl',
    'ลิงก์ต้นฉบับ',
    cleanStr(cloud.originalUrl),
    cleanStr(local.originalUrl)
  );
  pushIfDifferent(
    diffs,
    'driveFolderUrl',
    'ลิงก์โฟลเดอร์ Google Drive',
    cleanStr(cloud.driveFolderUrl),
    cleanStr(local.driveFolderUrl)
  );
  pushIfDifferent(
    diffs,
    'totalDuration',
    'ความยาวรวม',
    cleanStr(cloud.totalDuration),
    cleanStr(local.totalDuration)
  );
  pushIfDifferent(
    diffs,
    'tags',
    'แท็กหมวดหมู่',
    formatTagIds(cloud.tags, tagMap),
    formatTagIds(local.tags, tagMap)
  );
  pushIfDifferent(diffs, 'notes', 'บันทึกเพิ่มเติม', cleanStr(cloud.notes), cleanStr(local.notes));

  const cloudSplits = (cloud.splitFootageIds || []).join(', ');
  const localSplits = (local.splitFootageIds || []).join(', ');
  pushIfDifferent(
    diffs,
    'splitFootageIds',
    `รายการช็อตที่หั่นแล้ว`,
    cloudSplits ? `${cloud.splitFootageIds.length} ช็อต (${cloudSplits})` : '0 ช็อต',
    localSplits ? `${local.splitFootageIds.length} ช็อต (${localSplits})` : '0 ช็อต'
  );

  return diffs;
}

/**
 * Computes human-readable Thai field diffs showing ONLY fields that differ
 * between the latest Cloud record and the user's local conflicting draft.
 */
export function computeEntityFieldDiffs(
  entityKind: GuardedEntityKind,
  cloudRecord: GuardedEntityRecord,
  localRecord: GuardedEntityRecord,
  tagMap?: Record<string, CategoryTag>
): EntityFieldDiff[] {
  if (entityKind === 'footage') {
    return diffFootage(cloudRecord as Footage, localRecord as Footage, tagMap);
  }
  if (entityKind === 'episode') {
    return diffEpisode(cloudRecord as Episode, localRecord as Episode);
  }
  return diffSource(cloudRecord as RawSource, localRecord as RawSource, tagMap);
}
