export type PublishSlot = 'MORNING_0600' | 'EVENING_1800';

export type EpisodeWorkflowStage =
  | '1_MIXING'
  | '2_MASCOT_SCRIPTING'
  | '3_VIDEO_EDITING'
  | '4_PUBLISHED';

export interface EpisodeRankingSlot {
  rank: 5 | 4 | 3 | 2 | 1;
  footageId: string | null;
  rankTitle?: string; // Col C: ชื่ออันดับในคลิป (เช่น "จอมยุทธ์เสก", "อยากเก่งแบบพี่เสก")
  punchlineNote?: string; // Col D: คำสร้อย/มุกตลกประจำอันดับ (เช่น "ไทยแท้แน่นอน", "คิดดีไม่ได้เลย")
  isCustomOverride?: boolean; // true = ล็อกคำสร้อย/ชื่อฟุตเฉพาะ EP นี้, false/undefined = ดึงแบบ Realtime จากตัวฟุตเทจหลัก
  mascotScript: string; // บทพูดมาสคอตของอันดับนั้น
  snapshotNote?: string; // บันทึกสถานะฟุตตอนนำมาผสม หรือสรุปชื่ออันดับ/คำสร้อย
  isCallbackSlot?: boolean; // true = ตั้งใจดึงจากประวัติซีรีส์ (ข้ามกฎกันซ้ำ/คำเตือนวันพักเฉพาะช่องนี้)
  callbackSourceLabel?: string; // เช่น "EP.12 · อันดับ 1"
}

export interface MasterVideoInfo {
  masterFileName: string; // e.g., EP-0012_2026-10-28_MORNING_5อันดับคนไทยเป็นคนตลก.mp4
  masterDriveUrl: string; // ลิงก์ไฟล์วิดีโอตัวเต็มใน Google Drive (ที่รวม 5 ฟุต + มาสคอตเรียบร้อยแล้ว)
  youtubeUrl: string;
  facebookUrl: string;
  tiktokUrl?: string;
  instagramUrl?: string;
  viewsCount: number;
  performanceNote: string;
  coverImageUrl?: string; // ลิงก์รูปปกคลิป (Google Drive หรือ URL รูปภาพ)
  coverDriveFileId?: string; // Google Drive File ID ของรูปปกคลิป
  coverFileName?: string; // ชื่อไฟล์รูปปกมาตรฐานที่อัปโหลดเข้า Drive
  coverChannelId?: string; // รหัสช่องทาง (Channel ID) ที่ผูกกับปกคลิปนี้
  coverChannelName?: string; // ชื่อช่องทางที่แสดงคู่กับปกคลิป
  coverUpdatedAt?: string; // ISO 8601 timestamp อัปเดตปกคลิปล่าสุด
  voiceoverUrl?: string; // ลิงก์ไฟล์เสียงพากย์จริง (Google Drive หรือ URL)
  voiceoverDriveFileId?: string; // Google Drive File ID ของไฟล์เสียงพากย์จริง
  voiceoverFileName?: string; // ชื่อไฟล์เสียงพากย์มาตรฐานที่อัปโหลดเข้า Drive
  voiceoverSizeBytes?: number; // ขนาดไฟล์เสียงพากย์ (bytes)
  voiceoverUpdatedAt?: string; // ISO 8601 timestamp อัปเดตไฟล์เสียงพากย์ล่าสุด
  introVideoUrl?: string; // ลิงก์ไฟล์ Intro เปิดคลิป MP4 (Google Drive หรือ URL)
  introDriveFileId?: string; // Google Drive File ID ของไฟล์ Intro MP4
  introFileName?: string; // ชื่อไฟล์ Intro มาตรฐานที่อัปโหลดเข้า Drive
  introSizeBytes?: number; // ขนาดไฟล์ Intro (bytes)
  introUpdatedAt?: string; // ISO 8601 timestamp อัปเดตไฟล์ Intro ล่าสุด
  masterDriveFileId?: string; // Google Drive File ID ของคลิปหลังตัดเสร็จ (Master MP4)
  masterVideoFileName?: string; // ชื่อไฟล์คลิปหลังตัดเสร็จจริงที่อัปโหลดเข้า Drive
  masterSizeBytes?: number; // ขนาดไฟล์คลิปหลังตัดเสร็จ (bytes)
  masterUpdatedAt?: string; // ISO 8601 timestamp อัปเดตคลิปหลังตัดเสร็จล่าสุด
  [key: string]: unknown;
}

export type EpisodeProductionTarget = 'MAIN_CATEGORY_VARIETY' | 'SINGLE_SUBCATEGORY_SPECIAL';

export interface EpisodeSupabaseSyncInfo {
  recordId: string; // UUID ของคอนเทนต์บน Kontent OS (Supabase public.contents) หรือ MANUAL_STAMP
  syncedAt: string; // ISO 8601 timestamp ที่ส่งสำเร็จล่าสุด
  channelId?: string;
  status?: string;
  isManuallyMarked?: boolean;
}

export interface Episode {
  id: string; // e.g., EP-0001
  title: string; // e.g., "5 อันดับคนไทยเป็นคนตลก #12"
  categoryEpisodeNo?: number; // ลำดับตอนเฉพาะหมวดหมู่นี้ เช่น 1, 2, 3...
  categoryEpisodeScope?: 'MAIN_CATEGORY' | 'SUBCATEGORY'; // ระดับการรันเลขตอน (หมวดหลัก Tier 1 หรือ หมวดย่อย Tier 2)
  seriesId?: string; // Tag ID ของซีรีส์ที่ใช้อ้างอิง (อาจเป็น mainCategoryTagId หรือ targetSubcategoryId)
  seriesTitle?: string; // e.g., "5 อันดับ คนไทยเป็นคนตลก"
  categoryGroupId?: string; // Primary Category Group ID (Tier 0, e.g., GRP-PERSON)
  mainCategoryTagId: string; // Primary Tag ID (Tier 1)
  productionTarget?: EpisodeProductionTarget; // 'MAIN_CATEGORY_VARIETY' (รวมหลายดารา) or 'SINGLE_SUBCATEGORY_SPECIAL' (เจาะจงดาราคนเดียว)
  targetSubcategoryId?: string | null; // Tier 2 subcategory ID if SINGLE_SUBCATEGORY_SPECIAL
  publishDate: string; // YYYY-MM-DD
  publishSlot: PublishSlot;
  workflowStage: EpisodeWorkflowStage;
  introMascotScript: string;
  outroMascotScript: string;
  rankings: EpisodeRankingSlot[]; // Ordered [Rank 5, Rank 4, Rank 3, Rank 2, Rank 1]
  masterVideoInfo: MasterVideoInfo;
  createdAt: string;
  supabaseSyncInfo?: EpisodeSupabaseSyncInfo;
  isPublished?: boolean;
  publishedAt?: string;
  publishedByName?: string;
  version?: number;
  updatedAt?: string;
  updatedByName?: string;
  updatedByEmail?: string;
}
