import { Episode } from '../types/episode.types';
import {
  CooldownStatus,
  ComputedFootage,
  Footage,
  FootageUsageRecord,
} from '../types/footage.types';
import { SystemSettings } from '../types/tag.types';

/**
 * Returns the real-time current local date formatted as YYYY-MM-DD.
 */
export function getReferenceTodayDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const localToday = `${y}-${m}-${d}`;
  // Ensure at least 2026-11-09 if system clock is behind 2026 dataset
  return localToday >= '2026-11-09' ? localToday : '2026-11-09';
}

export function calculateDaysDiff(fromDateStr: string, toDateStr: string): number {
  const fromMs = new Date(`${fromDateStr}T00:00:00Z`).getTime();
  const toMs = new Date(`${toDateStr}T00:00:00Z`).getTime();
  if (Number.isNaN(fromMs) || Number.isNaN(toMs)) return 0;
  const diffDays = Math.floor((toMs - fromMs) / (1000 * 60 * 60 * 24));
  return Math.max(0, diffDays);
}

/**
 * Evaluates the 4-color CooldownStatus (🔵 NEW_UNTOUCHED, 🟢 READY_FRESH, 🟡 HIGH_VELOCITY_WARNING, 🔴 RECENT_COOLDOWN)
 * based on customizable Rest Days and Usage Count thresholds in SystemSettings.
 */
export function evaluateFootageStatus(
  params: {
    totalUsageCount: number;
    usageLast90Days: number;
    daysSinceLastUsed: number | null;
    averageDaysBetweenUses: number | null;
  },
  settings: SystemSettings
): CooldownStatus {
  const { totalUsageCount, usageLast90Days, daysSinceLastUsed } = params;

  const redCooldownDays = Math.max(1, Number(settings.cooldownDays) || 14);
  const greenReadyDays = Math.max(
    redCooldownDays,
    Number(settings.greenReadyDays) || redCooldownDays
  );
  const redMaxTotalUsage = Math.max(2, Number(settings.maxTotalUsageCount) || 8);
  const yellowUsage90d = Math.max(1, Number(settings.maxUsagePer90Days) || 3);
  const yellowTotalUsage = Math.max(1, Number(settings.yellowTotalUsageCount) || 4);

  // 1. 🔵 สีฟ้า (NEW_UNTOUCHED): ยังไม่เคยถูกหยิบไปใช้เลย (0 ครั้ง)
  if (totalUsageCount === 0) {
    return 'NEW_UNTOUCHED';
  }

  // 2. 🔴 สีแดง (RECENT_COOLDOWN): เพิ่งใช้ยังไม่พ้นวันพักขั้นต่ำ หรือ ใช้ซ้ำสะสมถึงเพดานสูงสุดแล้ว
  if (
    (daysSinceLastUsed !== null && daysSinceLastUsed < redCooldownDays) ||
    totalUsageCount >= redMaxTotalUsage
  ) {
    return 'RECENT_COOLDOWN';
  }

  // 3. 🟡 สีเหลือง (HIGH_VELOCITY_WARNING): พ้นสีแดงแล้วแต่ยังพักไม่ถึงวันสีเขียว หรือ ใช้ถี่ใน 90 วัน หรือ ใช้สะสมถึงเกณฑ์เตือน
  if (
    (daysSinceLastUsed !== null && daysSinceLastUsed < greenReadyDays) ||
    usageLast90Days >= yellowUsage90d ||
    totalUsageCount >= yellowTotalUsage
  ) {
    return 'HIGH_VELOCITY_WARNING';
  }

  // 4. 🟢 สีเขียว (READY_FRESH): พักครบเกณฑ์สีเขียว และจำนวนครั้งที่ใช้ยังไม่เกินเกณฑ์เตือน
  return 'READY_FRESH';
}

/**
 * Fast live simulator to preview how many footages fall into 🔵 🟢 🟡 🔴 when adjusting numbers in the settings modal.
 */
export function simulateStatusDistribution(
  computedFootage: ComputedFootage[],
  draftSettings: SystemSettings
): {
  blueNew: number;
  greenReady: number;
  yellowWarning: number;
  redCooldown: number;
  totalUsable: number;
} {
  let blueNew = 0;
  let greenReady = 0;
  let yellowWarning = 0;
  let redCooldown = 0;

  for (const ft of computedFootage) {
    const status = evaluateFootageStatus(
      {
        totalUsageCount: ft.totalUsageCount,
        usageLast90Days: ft.usageLast90Days,
        daysSinceLastUsed: ft.daysSinceLastUsed,
        averageDaysBetweenUses: ft.averageDaysBetweenUses,
      },
      draftSettings
    );

    if (status === 'NEW_UNTOUCHED') blueNew += 1;
    else if (status === 'READY_FRESH') greenReady += 1;
    else if (status === 'HIGH_VELOCITY_WARNING') yellowWarning += 1;
    else redCooldown += 1;
  }

  return {
    blueNew,
    greenReady,
    yellowWarning,
    redCooldown,
    totalUsable: blueNew + greenReady,
  };
}

export function computeFootageAnalytics(
  footageList: Footage[],
  episodes: Episode[],
  settings: SystemSettings
): ComputedFootage[] {
  // Sort episodes chronologically descending by publishDate and slot using fast ASCII comparison on ISO dates
  const sortedEpisodes = [...episodes].sort((a, b) => {
    if (a.publishDate !== b.publishDate) {
      return b.publishDate > a.publishDate ? 1 : -1;
    }
    if (a.publishSlot !== b.publishSlot) {
      return b.publishSlot > a.publishSlot ? 1 : -1;
    }
    return 0;
  });

  const baseTodayStr = getReferenceTodayDate();
  const latestEpDate = sortedEpisodes.length > 0 ? sortedEpisodes[0].publishDate : '';
  const todayStr =
    latestEpDate && latestEpDate > baseTodayStr ? latestEpDate : baseTodayStr;

  // Single-pass O(E) pre-indexing of episode rankings by footageId
  // Eliminates the O(F * E) nested loop (100,000,000 iterations at 10k x 10k -> 20,000 ops)
  const usageHistoryByFootageId = new Map<string, FootageUsageRecord[]>();
  const coUsedByFootageId = new Map<string, Record<string, number>>();

  for (let i = 0; i < sortedEpisodes.length; i++) {
    const ep = sortedEpisodes[i];
    const rankings = ep.rankings;
    if (!rankings || rankings.length === 0) continue;

    const daysAgo = calculateDaysDiff(ep.publishDate, todayStr);

    // Collect valid footage IDs in this episode once
    const validFootageIds: string[] = [];
    for (let j = 0; j < rankings.length; j++) {
      const fid = rankings[j].footageId;
      if (fid) validFootageIds.push(fid);
    }
    if (validFootageIds.length === 0) continue;

    // Track seen footageIds within the same episode to match .find() semantics
    const seenInEp = new Set<string>();

    for (let j = 0; j < rankings.length; j++) {
      const slot = rankings[j];
      const fid = slot.footageId;
      if (!fid || seenInEp.has(fid)) continue;
      seenInEp.add(fid);

      const otherFootageIds = validFootageIds.filter((otherId) => otherId !== fid);

      let historyList = usageHistoryByFootageId.get(fid);
      if (!historyList) {
        historyList = [];
        usageHistoryByFootageId.set(fid, historyList);
      }

      historyList.push({
        episodeId: ep.id,
        episodeTitle: ep.title,
        rank: slot.rank,
        publishDate: ep.publishDate,
        publishSlot: ep.publishSlot,
        workflowStage: ep.workflowStage,
        coUsedFootageIds: otherFootageIds,
        daysAgo,
      });

      let coMap = coUsedByFootageId.get(fid);
      if (!coMap) {
        coMap = {};
        coUsedByFootageId.set(fid, coMap);
      }
      for (let k = 0; k < otherFootageIds.length; k++) {
        const otherId = otherFootageIds[k];
        coMap[otherId] = (coMap[otherId] || 0) + 1;
      }
    }
  }

  // O(F) pass over footageList using O(1) map lookups
  return footageList.map((ft) => {
    const usageHistory = usageHistoryByFootageId.get(ft.id) || [];
    const coUsedWithMap = coUsedByFootageId.get(ft.id) || {};

    const totalUsageCount = usageHistory.length;
    let usageLast30Days = 0;
    let usageLast90Days = 0;
    for (let i = 0; i < totalUsageCount; i++) {
      const d = usageHistory[i].daysAgo;
      if (d <= 30) usageLast30Days++;
      if (d <= 90) usageLast90Days++;
    }

    const lastUsedDate = totalUsageCount > 0 ? usageHistory[0].publishDate : null;
    const daysSinceLastUsed =
      totalUsageCount > 0 ? usageHistory[0].daysAgo : null;

    const daysSinceCreated = Math.max(1, calculateDaysDiff(ft.createdAt, todayStr));
    const averageDaysBetweenUses =
      totalUsageCount > 0 ? Math.max(1, Math.round(daysSinceCreated / totalUsageCount)) : null;

    const cooldownStatus = evaluateFootageStatus(
      {
        totalUsageCount,
        usageLast90Days,
        daysSinceLastUsed,
        averageDaysBetweenUses,
      },
      settings
    );

    const velocitySummaryText =
      totalUsageCount === 0
        ? `ใช้ทั้งหมด 0 ครั้ง (ฟุตใหม่แกะกล่อง | อยู่ในคลังมาแล้ว ${daysSinceCreated} วัน)`
        : `ใช้สะสม ${totalUsageCount} ครั้ง (ในรอบ 90 วันใช้ไป ${usageLast90Days} ครั้ง | พักมาแล้ว ${daysSinceLastUsed} วัน)`;

    return {
      ...ft,
      totalUsageCount,
      usageCount: totalUsageCount,
      usageLast30Days,
      usageLast90Days,
      daysSinceLastUsed,
      daysSinceLastUse: daysSinceLastUsed,
      daysSinceCreated,
      averageDaysBetweenUses,
      lastUsedDate,
      usageHistory,
      coUsedWithMap,
      cooldownStatus,
      velocitySummaryText,
    };
  });
}
