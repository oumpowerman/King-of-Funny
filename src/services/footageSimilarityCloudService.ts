import {
  getCmsSupabaseClient,
  isCmsSupabaseConfigured,
} from '../firebase/cmsSupabaseConfig';
import { ComputedFootage } from '../types/footage.types';
import {
  SimilarFootageCandidate,
  SimilarityLevel,
  SimilarityReason,
} from '../utils/footageSimilarityIndex';

interface CloudSimilarFootageRow {
  id: string;
  title: string | null;
  original_url: string | null;
  drive_file_url: string | null;
  duration_sec: number | null;
  tags: string[] | null;
  thumbnail_url: string | null;
  punchline_note: string | null;
  created_at: string | null;
  created_by_name: string | null;
  similarity_score: number | null;
  match_kind: string | null;
}

export interface CloudSimilaritySearchOutcome {
  candidates: SimilarFootageCandidate[];
  rpcAvailable: boolean;
  errorMessage: string | null;
}

function buildFallbackComputedFootage(row: CloudSimilarFootageRow): ComputedFootage {
  const createdAt = row.created_at ? row.created_at.slice(0, 10) : '';
  return {
    id: row.id,
    title: row.title || row.id,
    ingestionFlow: 'DIRECT_1_TO_1',
    sourceId: null,
    originalUrl: row.original_url || '',
    timestampRange: null,
    durationSec: row.duration_sec ?? undefined,
    tags: Array.isArray(row.tags) ? row.tags : [],
    driveFileUrl: row.drive_file_url || '',
    thumbnailUrl: row.thumbnail_url || undefined,
    standardFileName: `${row.id}_${row.title || 'clip'}.mp4`,
    punchlineNote: row.punchline_note || undefined,
    mascotNotes: '',
    createdAt,
    createdByName: row.created_by_name || undefined,
    totalUsageCount: 0,
    usageCount: 0,
    usageLast30Days: 0,
    usageLast90Days: 0,
    daysSinceLastUsed: null,
    daysSinceLastUse: null,
    daysSinceCreated: 0,
    averageDaysBetweenUses: null,
    lastUsedDate: null,
    usageHistory: [],
    coUsedWithMap: {},
    cooldownStatus: 'NEW_UNTOUCHED',
    velocitySummaryText: 'ข้อมูลจากฐานข้อมูลกลาง (Cloud)',
  };
}

/**
 * Invokes Supabase PostgreSQL pg_trgm RPC (`search_similar_footages`)
 * so teams with 10,000–100,000+ clips can verify duplicates directly
 * against the server database without fetching the entire table.
 */
export async function searchSimilarFootagesInCloud(params: {
  title: string;
  originalUrl?: string;
  driveFileUrl?: string;
  limit?: number;
  localLookupById: Map<string, ComputedFootage>;
}): Promise<CloudSimilaritySearchOutcome> {
  if (!isCmsSupabaseConfigured()) {
    return {
      candidates: [],
      rpcAvailable: false,
      errorMessage: 'ยังไม่ได้เชื่อมต่อฐานข้อมูล Supabase',
    };
  }

  const client = getCmsSupabaseClient();
  if (!client) {
    return {
      candidates: [],
      rpcAvailable: false,
      errorMessage: 'ไม่พบการเชื่อมต่อ Supabase Client',
    };
  }

  const { data, error } = await client.rpc('search_similar_footages', {
    p_title: (params.title || '').trim(),
    p_original_url: (params.originalUrl || '').trim(),
    p_drive_url: (params.driveFileUrl || '').trim(),
    p_limit: Math.min(30, Math.max(1, params.limit ?? 25)),
  });

  if (error) {
    const isMissingRpc =
      error.code === '42883' ||
      error.code === 'PGRST202' ||
      /search_similar_footages/i.test(error.message || '');
    return {
      candidates: [],
      rpcAvailable: !isMissingRpc,
      errorMessage: isMissingRpc
        ? 'ยังไม่ได้รันสคริปต์ SQL เพิ่มฟังก์ชัน search_similar_footages บน Supabase (กำลังใช้ดัชนีค้นหาในเครื่อง)'
        : error.message || 'ไม่สามารถค้นหาบนฐานข้อมูลกลางได้',
    };
  }

  const rows = Array.isArray(data) ? (data as CloudSimilarFootageRow[]) : [];
  const candidates: SimilarFootageCandidate[] = rows.map((row) => {
    const hydrated =
      params.localLookupById.get(row.id) || buildFallbackComputedFootage(row);
    const rawScore = Number(row.similarity_score ?? 0);
    const score = Math.min(100, Math.max(1, Math.round(rawScore)));
    const matchKind = (row.match_kind || '').toUpperCase();

    const reasons: SimilarityReason[] = [];
    let level: SimilarityLevel = 'MODERATE_SIMILARITY';

    if (matchKind === 'DRIVE_LINK') {
      reasons.push('DRIVE_ID');
      level = 'EXACT_MEDIA';
    } else if (matchKind === 'ORIGINAL_LINK') {
      reasons.push('URL_EXACT');
      level = 'EXACT_MEDIA';
    } else if (matchKind === 'TITLE_EXACT') {
      reasons.push('TITLE_EXACT');
      level = 'HIGH_SIMILARITY';
    } else {
      reasons.push('TITLE_SIMILAR');
      level = score >= 70 ? 'HIGH_SIMILARITY' : 'MODERATE_SIMILARITY';
    }

    return {
      footage: hydrated,
      score,
      level,
      reasons,
      matchedFragments: [],
      source: 'CLOUD_RPC',
    };
  });

  return {
    candidates,
    rpcAvailable: true,
    errorMessage: null,
  };
}
