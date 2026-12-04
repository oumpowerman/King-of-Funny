import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Download,
  FileJson,
  GitMerge,
  Loader2,
  Search,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import { useCMS } from '../../context/CMSContext';
import { firestoreDatabaseId } from '../../firebase/config';
import {
  commitSafeMergedRecovery,
  downloadSnapshotAsJson,
  DualCloudInspectionResult,
  fetchFullFirestoreSnapshot,
  fetchFullSupabaseSnapshot,
  FullCmsDataSnapshot,
  inspectDualCloudSources,
  mergeSnapshotsNonDestructively,
  parseBackupJsonText,
} from '../../services/cloudRecoveryService';

export const CloudRecoveryPanel: React.FC = () => {
  const {
    computedFootage,
    episodes,
    sources,
    tags,
    categoryGroups,
    settings,
    manualFullPullFromCloud,
  } = useCMS();

  const [isExpanded, setIsExpanded] = useState(true);
  const [customFirestoreDbId, setCustomFirestoreDbId] = useState<string>(
    firestoreDatabaseId === '(default)' ? '' : firestoreDatabaseId
  );
  const [isScanning, setIsScanning] = useState(false);
  const [isWorking, setIsWorking] = useState(false);
  const [inspection, setInspection] = useState<DualCloudInspectionResult | null>(
    null
  );
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const buildLocalSnapshot = (): FullCmsDataSnapshot => ({
    exportedAt: new Date().toISOString(),
    source: 'local',
    footages: computedFootage.map((item) => {
      const {
        totalUsageCount: _a,
        usageCount: _b,
        usageLast30Days: _c,
        usageLast90Days: _d,
        daysSinceLastUsed: _e,
        daysSinceLastUse: _f,
        daysSinceCreated: _g,
        averageDaysBetweenUses: _h,
        lastUsedDate: _i,
        usageHistory: _j,
        coUsedWithMap: _k,
        cooldownStatus: _l,
        velocitySummaryText: _m,
        ...rawFootage
      } = item;
      return rawFootage;
    }),
    episodes,
    sources,
    categories: tags,
    categoryGroups,
  });

  const handleScanBothClouds = async () => {
    setIsScanning(true);
    setNotice(null);
    try {
      const result = await inspectDualCloudSources(customFirestoreDbId);
      setInspection(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err || '');
      setNotice({ ok: false, text: `ตรวจสอบไม่สำเร็จ: ${msg}` });
    } finally {
      setIsScanning(false);
    }
  };

  const handleExportLocalJson = () => {
    const filename = downloadSnapshotAsJson(buildLocalSnapshot());
    setNotice({
      ok: true,
      text: `ดาวน์โหลดไฟล์สำรองในเครื่องแล้ว (${filename} · ฟุตเทจ ${computedFootage.length.toLocaleString('th-TH')} คลิป)`,
    });
  };

  const handleExportCloudJson = async (source: 'firestore' | 'supabase') => {
    setIsWorking(true);
    setNotice(null);
    try {
      const snapshot =
        source === 'firestore'
          ? await fetchFullFirestoreSnapshot(customFirestoreDbId)
          : await fetchFullSupabaseSnapshot();
      const filename = downloadSnapshotAsJson(snapshot);
      setNotice({
        ok: true,
        text: `สำรองไฟล์ JSON จาก ${
          source === 'firestore' ? 'Cloud Firestore' : 'Supabase'
        } สำเร็จ (${filename} · ฟุตเทจ ${snapshot.footages.length.toLocaleString(
          'th-TH'
        )} คลิป)`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err || '');
      setNotice({ ok: false, text: `ดึงไฟล์สำรองไม่สำเร็จ: ${msg}` });
    } finally {
      setIsWorking(false);
    }
  };

  const handleSafeMergeFromCloud = async (source: 'firestore' | 'supabase') => {
    setIsWorking(true);
    setNotice(null);
    try {
      const incoming =
        source === 'firestore'
          ? await fetchFullFirestoreSnapshot(customFirestoreDbId)
          : await fetchFullSupabaseSnapshot();

      const mergeResult = mergeSnapshotsNonDestructively(
        buildLocalSnapshot(),
        incoming
      );

      await commitSafeMergedRecovery(mergeResult.merged, settings);
      await manualFullPullFromCloud();

      setNotice({
        ok: true,
        text: `กู้คืนแบบ Merge (ไม่ลบของเดิม) สำเร็จ! ได้ฟุตเทจเพิ่ม +${mergeResult.addedFootages.toLocaleString(
          'th-TH'
        )}, EP +${mergeResult.addedEpisodes.toLocaleString(
          'th-TH'
        )}, ต้นฉบับ +${mergeResult.addedSources.toLocaleString(
          'th-TH'
        )} (รวมฟุตเทจทั้งหมด ${mergeResult.merged.footages.length.toLocaleString(
          'th-TH'
        )} คลิป)`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err || '');
      setNotice({ ok: false, text: `กู้คืนข้อมูลไม่สำเร็จ: ${msg}` });
    } finally {
      setIsWorking(false);
    }
  };

  const handleImportJsonFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsWorking(true);
    setNotice(null);
    try {
      const text = await file.text();
      const incoming = parseBackupJsonText(text);
      const mergeResult = mergeSnapshotsNonDestructively(
        buildLocalSnapshot(),
        incoming
      );
      await commitSafeMergedRecovery(mergeResult.merged, settings);
      await manualFullPullFromCloud();
      setNotice({
        ok: true,
        text: `นำเข้าและรวมไฟล์สำรอง JSON สำเร็จ! ได้ฟุตเทจเพิ่ม +${mergeResult.addedFootages.toLocaleString(
          'th-TH'
        )}, EP +${mergeResult.addedEpisodes.toLocaleString(
          'th-TH'
        )} (รวมทั้งหมด ${mergeResult.merged.footages.length.toLocaleString(
          'th-TH'
        )} คลิป)`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err || '');
      setNotice({ ok: false, text: `นำเข้าไฟล์ JSON ไม่สำเร็จ: ${msg}` });
    } finally {
      setIsWorking(false);
    }
  };

  const firestoreCounts = inspection?.firestore.counts;
  const supabaseCounts = inspection?.supabase.counts;

  return (
    <div className="ios-glass-card border border-amber-200/90 rounded-2xl overflow-hidden shadow-2xs">
      <button
        type="button"
        onClick={() => setIsExpanded((prev) => !prev)}
        className="w-full px-4 py-2.5 bg-gradient-to-r from-amber-50/85 via-orange-50/55 to-rose-50/55 border-b border-amber-100/90 flex items-center justify-between gap-2 text-left cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
          <span className="text-xs font-extrabold text-amber-950 truncate">
            ตรวจสอบ &amp; กู้คืนข้อมูลคลัง (Firestore ↔ Supabase / ไฟล์ JSON)
          </span>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-amber-700 shrink-0 ${
            isExpanded ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isExpanded && (
        <div className="p-3.5 space-y-3 bg-white/70">
          <div className="rounded-xl bg-amber-50/80 border border-amber-200/80 px-3 py-2 text-[11px] text-amber-950 leading-relaxed">
            <strong>สำคัญ:</strong> หากมีเครื่องหรือเบราว์เซอร์อื่นที่ยังไม่ได้เปิดเว็บช่วงที่ข้อมูลหาย ให้<strong>ปิดเน็ตเครื่องนั้นก่อน</strong>แล้วค่อยเปิดเว็บกด <strong>สำรอง JSON ในเครื่อง</strong> เพื่อกันแคชเดิมถูกทับครับ
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <label className="text-[11px] font-bold text-slate-700 shrink-0">
              Firestore Database ID (ถ้าไม่ใช่ default):
            </label>
            <input
              type="text"
              value={customFirestoreDbId}
              onChange={(e) => setCustomFirestoreDbId(e.target.value)}
              placeholder="เช่น ai-studio-xxxxxxxx-xxxx-... (ดูได้จาก Firebase Console → Firestore)"
              className="flex-1 min-w-0 px-3 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-xl text-slate-800 placeholder:text-slate-400 focus:outline-hidden focus:border-indigo-400"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleScanBothClouds}
              disabled={isScanning || isWorking}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
            >
              {isScanning ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <Search className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>
                {isScanning
                  ? 'กำลังตรวจ Firestore & Supabase...'
                  : 'สแกนเทียบ Cloud Firestore vs Supabase (อ่านอย่างเดียว)'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleExportLocalJson}
              disabled={isWorking}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
            >
              <FileJson className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>สำรอง JSON ในเครื่อง</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isWorking}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-bold cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 shrink-0" />
              <span>นำเข้า JSON (Merge)</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportJsonFile}
              className="hidden"
            />
          </div>

          {inspection && (
            <div className="rounded-xl border border-slate-200/90 bg-white overflow-hidden">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/80 text-slate-500">
                    <th className="text-left font-semibold px-3 py-2">หมวดข้อมูล</th>
                    <th className="text-right font-semibold px-3 py-2">ในเครื่องนี้</th>
                    <th className="text-right font-semibold px-3 py-2">Cloud Firestore</th>
                    <th className="text-right font-semibold px-3 py-2">Supabase CMS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="px-3 py-2 font-semibold text-slate-800">ฟุตเทจ</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums font-bold text-slate-900">
                      {computedFootage.length.toLocaleString('th-TH')}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums font-bold text-indigo-700">
                      {firestoreCounts
                        ? firestoreCounts.footages.toLocaleString('th-TH')
                        : '—'}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums font-bold text-emerald-700">
                      {supabaseCounts
                        ? supabaseCounts.footages.toLocaleString('th-TH')
                        : '—'}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium text-slate-700">ตอน 5 อันดับ (EP)</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">
                      {episodes.length.toLocaleString('th-TH')}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">
                      {firestoreCounts
                        ? firestoreCounts.episodes.toLocaleString('th-TH')
                        : '—'}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">
                      {supabaseCounts
                        ? supabaseCounts.episodes.toLocaleString('th-TH')
                        : '—'}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium text-slate-700">ต้นฉบับ / แท็ก</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">
                      {sources.length} / {tags.length}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">
                      {firestoreCounts
                        ? `${firestoreCounts.sources} / ${firestoreCounts.categories}`
                        : '—'}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">
                      {supabaseCounts
                        ? `${supabaseCounts.sources} / ${supabaseCounts.categories}`
                        : '—'}
                    </td>
                  </tr>
                </tbody>
              </table>

              {(inspection.firestore.error || inspection.supabase.error) && (
                <div className="px-3 py-2 bg-slate-50 border-t border-slate-100 text-[11px] text-slate-600 space-y-0.5">
                  {inspection.firestore.error && (
                    <div>Firestore: {inspection.firestore.error}</div>
                  )}
                  {inspection.supabase.error && (
                    <div>Supabase: {inspection.supabase.error}</div>
                  )}
                </div>
              )}

              <div className="px-3 py-2.5 bg-slate-50/70 border-t border-slate-100 flex flex-wrap items-center gap-2">
                {firestoreCounts && firestoreCounts.footages > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleSafeMergeFromCloud('firestore')}
                      disabled={isWorking}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                    >
                      {isWorking ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                      ) : (
                        <GitMerge className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>
                        กู้คืนจาก Firestore มารวมเข้าคลัง ({firestoreCounts.footages.toLocaleString('th-TH')})
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleExportCloudJson('firestore')}
                      disabled={isWorking}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 shrink-0" />
                      <span>โหลด JSON Firestore</span>
                    </button>
                  </>
                )}

                {supabaseCounts && supabaseCounts.footages > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleSafeMergeFromCloud('supabase')}
                      disabled={isWorking}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                    >
                      <GitMerge className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        กู้คืนจาก Supabase มารวม ({supabaseCounts.footages.toLocaleString('th-TH')})
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleExportCloudJson('supabase')}
                      disabled={isWorking}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 shrink-0" />
                      <span>โหลด JSON Supabase</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {notice && (
            <div
              className={`rounded-xl px-3 py-2 border flex items-start gap-2 text-xs ${
                notice.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              {notice.ok ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              )}
              <span className="font-semibold leading-snug">{notice.text}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
