import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileJson,
  GitMerge,
  Info,
  Loader2,
  Search,
  Settings2,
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

  const [showDbIdInput, setShowDbIdInput] = useState(false);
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
      text: `สำรองแล้ว: ${filename} (ฟุตเทจ ${computedFootage.length.toLocaleString('th-TH')})`,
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
        text: `สำรอง ${source === 'firestore' ? 'Firestore' : 'Supabase'}: ${filename} (${snapshot.footages.length.toLocaleString('th-TH')} คลิป)`,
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
        text: `รวมข้อมูลสำเร็จ: ฟุตเทจ +${mergeResult.addedFootages.toLocaleString(
          'th-TH'
        )}, EP +${mergeResult.addedEpisodes.toLocaleString(
          'th-TH'
        )}, ต้นฉบับ +${mergeResult.addedSources.toLocaleString(
          'th-TH'
        )} (รวม ${mergeResult.merged.footages.length.toLocaleString('th-TH')})`,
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
        text: `นำเข้า JSON สำเร็จ: ฟุตเทจ +${mergeResult.addedFootages.toLocaleString(
          'th-TH'
        )}, EP +${mergeResult.addedEpisodes.toLocaleString(
          'th-TH'
        )} (รวม ${mergeResult.merged.footages.length.toLocaleString('th-TH')})`,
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
    <div className="bg-white/85 border border-slate-200/90 rounded-2xl overflow-hidden">
      {/* Compact Header */}
      <div className="px-3.5 py-2.5 border-b border-slate-100 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-xs font-bold text-slate-800 truncate">
            สำรอง &amp; กู้คืนข้อมูล
          </span>
          <span
            title="หากมีเครื่องอื่นที่ยังไม่ซิงก์ช่วงข้อมูลหาย ให้ปิดเน็ตเครื่องนั้นก่อนเปิดเว็บแล้วกดสำรอง JSON"
            aria-label="คำแนะนำการสำรองข้อมูลจากเครื่องอื่น"
            className="text-slate-400 hover:text-slate-600 cursor-help shrink-0"
          >
            <Info className="w-3.5 h-3.5" />
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowDbIdInput((prev) => !prev)}
          title="ระบุ Firestore Database ID (กรณีไม่ใช้ค่าเริ่มต้น)"
          aria-label="ตั้งค่า Firestore Database ID"
          className={`p-1.5 rounded-lg border transition-colors cursor-pointer shrink-0 ${
            showDbIdInput
              ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
              : 'bg-white border-slate-200 text-slate-500 hover:text-slate-800'
          }`}
        >
          <Settings2 className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="p-3.5 space-y-3">
        {/* Collapsed-by-default Developer DB ID Input */}
        {showDbIdInput && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 pb-1">
            <label className="text-[11px] font-semibold text-slate-600 shrink-0">
              Firestore DB ID:
            </label>
            <input
              type="text"
              value={customFirestoreDbId}
              onChange={(e) => setCustomFirestoreDbId(e.target.value)}
              placeholder="(default)"
              className="flex-1 min-w-0 px-3 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-xl text-slate-800 placeholder:text-slate-400 focus:outline-hidden focus:border-indigo-400"
            />
          </div>
        )}

        {/* Primary Recovery Toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleScanBothClouds()}
            disabled={isScanning || isWorking}
            title="สแกนเทียบยอดข้อมูลใน Firestore และ Supabase แบบอ่านอย่างเดียว"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold transition-colors cursor-pointer"
          >
            {isScanning ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            ) : (
              <Search className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{isScanning ? 'กำลังสแกน...' : 'สแกนเทียบ Cloud'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportLocalJson}
            disabled={isWorking}
            title="ดาวน์โหลดข้อมูลในเครื่องเป็นไฟล์ JSON"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
          >
            <FileJson className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>สำรอง JSON</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isWorking}
            title="นำเข้าไฟล์ JSON มารวมเข้าคลังแบบไม่ลบของเดิม"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-indigo-50 border border-slate-200 text-slate-700 hover:text-indigo-800 text-xs font-semibold transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 shrink-0" />
            <span>นำเข้า JSON</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportJsonFile}
            className="hidden"
          />
        </div>

        {/* Scan Results Table (Shown Only After Scanning) */}
        {inspection && (
          <div className="border-t border-slate-100 pt-3 space-y-2.5">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-500">
                    <th className="text-left font-semibold py-1.5 pr-2">หมวดข้อมูล</th>
                    <th className="text-right font-semibold py-1.5 px-2">ในเครื่อง</th>
                    <th className="text-right font-semibold py-1.5 px-2">Firestore</th>
                    <th className="text-right font-semibold py-1.5 pl-2">Supabase</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="py-2 pr-2 font-medium text-slate-800">ฟุตเทจ</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {computedFootage.length.toLocaleString('th-TH')}
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums font-semibold text-indigo-700">
                      {firestoreCounts
                        ? firestoreCounts.footages.toLocaleString('th-TH')
                        : '—'}
                    </td>
                    <td className="py-2 pl-2 text-right font-mono tabular-nums font-semibold text-emerald-700">
                      {supabaseCounts
                        ? supabaseCounts.footages.toLocaleString('th-TH')
                        : '—'}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-2 font-medium text-slate-700">ตอน (EP)</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">
                      {episodes.length.toLocaleString('th-TH')}
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">
                      {firestoreCounts
                        ? firestoreCounts.episodes.toLocaleString('th-TH')
                        : '—'}
                    </td>
                    <td className="py-2 pl-2 text-right font-mono tabular-nums">
                      {supabaseCounts
                        ? supabaseCounts.episodes.toLocaleString('th-TH')
                        : '—'}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-2 font-medium text-slate-700">
                      ต้นฉบับ / แท็ก
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">
                      {sources.length} / {tags.length}
                    </td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">
                      {firestoreCounts
                        ? `${firestoreCounts.sources} / ${firestoreCounts.categories}`
                        : '—'}
                    </td>
                    <td className="py-2 pl-2 text-right font-mono tabular-nums">
                      {supabaseCounts
                        ? `${supabaseCounts.sources} / ${supabaseCounts.categories}`
                        : '—'}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {(inspection.firestore.error || inspection.supabase.error) && (
              <div className="text-[11px] text-rose-700 space-y-0.5">
                {inspection.firestore.error && (
                  <div className="truncate" title={inspection.firestore.error}>
                    Firestore: {inspection.firestore.error}
                  </div>
                )}
                {inspection.supabase.error && (
                  <div className="truncate" title={inspection.supabase.error}>
                    Supabase: {inspection.supabase.error}
                  </div>
                )}
              </div>
            )}

            {((firestoreCounts && firestoreCounts.footages > 0) ||
              (supabaseCounts && supabaseCounts.footages > 0)) && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {firestoreCounts && firestoreCounts.footages > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleSafeMergeFromCloud('firestore')}
                      disabled={isWorking}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                    >
                      {isWorking ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                      ) : (
                        <GitMerge className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span className="font-mono tabular-nums">
                        รวมจาก Firestore ({firestoreCounts.footages.toLocaleString('th-TH')})
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleExportCloudJson('firestore')}
                      disabled={isWorking}
                      title="ดาวน์โหลดไฟล์ JSON จาก Firestore"
                      aria-label="ดาวน์โหลดไฟล์ JSON จาก Firestore"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 shrink-0" />
                      <span>JSON</span>
                    </button>
                  </>
                )}

                {supabaseCounts && supabaseCounts.footages > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleSafeMergeFromCloud('supabase')}
                      disabled={isWorking}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                    >
                      <GitMerge className="w-3.5 h-3.5 shrink-0" />
                      <span className="font-mono tabular-nums">
                        รวมจาก Supabase ({supabaseCounts.footages.toLocaleString('th-TH')})
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleExportCloudJson('supabase')}
                      disabled={isWorking}
                      title="ดาวน์โหลดไฟล์ JSON จาก Supabase"
                      aria-label="ดาวน์โหลดไฟล์ JSON จาก Supabase"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 shrink-0" />
                      <span>JSON</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {notice && (
          <div
            className={`rounded-xl px-3 py-2 border flex items-center gap-2 text-xs ${
              notice.ok
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}
          >
            {notice.ok ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span className="font-medium leading-snug min-w-0 truncate" title={notice.text}>
              {notice.text}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
