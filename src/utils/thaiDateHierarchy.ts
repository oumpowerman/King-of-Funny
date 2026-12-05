import { Footage, IngestionFlow } from '../types/footage.types';

export type WorkflowSubfolderFilter = 'ALL' | 'DIRECT_1_TO_1' | 'SPLIT_1_TO_N';

export interface DateHierarchyFilterState {
  year: string; // 'ALL' | '2026' | '2027' | ...
  month: string; // 'ALL' | '01' .. '12'
  day: string; // 'ALL' | '1' .. '31'
  subfolder: WorkflowSubfolderFilter;
}

export const DEFAULT_DATE_HIERARCHY_FILTER: DateHierarchyFilterState = {
  year: 'ALL',
  month: 'ALL',
  day: 'ALL',
  subfolder: 'ALL',
};

export interface ThaiMonthDefinition {
  code: string; // '01' .. '12'
  monthNumber: number; // 1 .. 12
  nameTh: string; // 'มกราคม' .. 'ธันวาคม'
  folderName: string; // '01 มกราคม' .. '12 ธันวาคม'
}

export const THAI_MONTHS: readonly ThaiMonthDefinition[] = [
  { code: '01', monthNumber: 1, nameTh: 'มกราคม', folderName: '01 มกราคม' },
  { code: '02', monthNumber: 2, nameTh: 'กุมภาพันธ์', folderName: '02 กุมภาพันธ์' },
  { code: '03', monthNumber: 3, nameTh: 'มีนาคม', folderName: '03 มีนาคม' },
  { code: '04', monthNumber: 4, nameTh: 'เมษายน', folderName: '04 เมษายน' },
  { code: '05', monthNumber: 5, nameTh: 'พฤษภาคม', folderName: '05 พฤษภาคม' },
  { code: '06', monthNumber: 6, nameTh: 'มิถุนายน', folderName: '06 มิถุนายน' },
  { code: '07', monthNumber: 7, nameTh: 'กรกฎาคม', folderName: '07 กรกฎาคม' },
  { code: '08', monthNumber: 8, nameTh: 'สิงหาคม', folderName: '08 สิงหาคม' },
  { code: '09', monthNumber: 9, nameTh: 'กันยายน', folderName: '09 กันยายน' },
  { code: '10', monthNumber: 10, nameTh: 'ตุลาคม', folderName: '10 ตุลาคม' },
  { code: '11', monthNumber: 11, nameTh: 'พฤศจิกายน', folderName: '11 พฤศจิกายน' },
  { code: '12', monthNumber: 12, nameTh: 'ธันวาคม', folderName: '12 ธันวาคม' },
] as const;

export const WORKFLOW_SUBFOLDER_NAMES: Record<IngestionFlow, string> = {
  DIRECT_1_TO_1: 'ฟุตเทจสั้น 1:1',
  SPLIT_1_TO_N: 'ต้นฉบับ 1:N',
};

export const ALL_WORKFLOW_SUBFOLDER_NAMES: readonly string[] = [
  WORKFLOW_SUBFOLDER_NAMES.DIRECT_1_TO_1,
  WORKFLOW_SUBFOLDER_NAMES.SPLIT_1_TO_N,
] as const;

export const PINNED_YEARS: readonly string[] = ['2026', '2027'] as const;

export type FootageHierarchyItem = Pick<Footage, 'createdAt' | 'ingestionFlow'>;

export interface ResolvedFootageHierarchyPath {
  isoDate: string; // 'YYYY-MM-DD'
  year: string; // '2026'
  monthCode: string; // '01' .. '12'
  monthFolderName: string; // '01 มกราคม'
  dayNumber: number; // 1 .. 31
  dayCode: string; // '1' .. '31'
  dayFolderName: string; // 'วันที่ 15'
  ingestionFlow: IngestionFlow;
  workflowSubfolderName: string; // 'ฟุตเทจสั้น 1:1' | 'ต้นฉบับ 1:N'
  datePathLabel: string; // '2026 / 01 มกราคม / วันที่ 15'
  fullPathLabel: string; // '2026 / 01 มกราคม / วันที่ 15 / ฟุตเทจสั้น 1:1'
}

export function getMonthFolderName(monthCodeOrNum: string | number): string {
  const numeric = typeof monthCodeOrNum === 'number' ? monthCodeOrNum : parseInt(monthCodeOrNum, 10);
  const found = THAI_MONTHS.find((m) => m.monthNumber === numeric);
  return found ? found.folderName : '01 มกราคม';
}

export function getDayFolderName(dayNumOrStr: number | string): string {
  const numeric = typeof dayNumOrStr === 'number' ? dayNumOrStr : parseInt(dayNumOrStr, 10);
  const safeDay = Number.isFinite(numeric) && numeric >= 1 && numeric <= 31 ? numeric : 1;
  return `วันที่ ${safeDay}`;
}

export function resolveFootageFlowType(
  footage: Pick<Footage, 'ingestionFlow'>
): IngestionFlow {
  if (footage.ingestionFlow === 'SPLIT_1_TO_N') {
    return 'SPLIT_1_TO_N';
  }
  return 'DIRECT_1_TO_1';
}

export function getWorkflowSubfolderName(flow?: IngestionFlow): string {
  if (flow === 'SPLIT_1_TO_N') {
    return WORKFLOW_SUBFOLDER_NAMES.SPLIT_1_TO_N;
  }
  return WORKFLOW_SUBFOLDER_NAMES.DIRECT_1_TO_1;
}

export function extractValidIsoDate(footage: { createdAt?: string }): string {
  const raw = footage.createdAt;
  if (raw && typeof raw === 'string') {
    const trimmed = raw.trim();
    const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) {
      return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
    }
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      const yyyy = parsed.getFullYear();
      const mm = String(parsed.getMonth() + 1).padStart(2, '0');
      const dd = String(parsed.getDate()).padStart(2, '0');
      return `${yyyy}-${mm}-${dd}`;
    }
  }

  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function resolveFootageHierarchyPath(
  footage: FootageHierarchyItem
): ResolvedFootageHierarchyPath {
  const isoDate = extractValidIsoDate(footage);
  const [yearPart, monthPart, dayPart] = isoDate.split('-');
  const year = yearPart || String(new Date().getFullYear());
  const monthNum = Math.min(12, Math.max(1, parseInt(monthPart || '01', 10) || 1));
  const monthCode = String(monthNum).padStart(2, '0');
  const monthFolderName = getMonthFolderName(monthNum);
  const dayNumber = Math.min(31, Math.max(1, parseInt(dayPart || '1', 10) || 1));
  const dayCode = String(dayNumber);
  const dayFolderName = getDayFolderName(dayNumber);
  const ingestionFlow = resolveFootageFlowType(footage);
  const workflowSubfolderName = getWorkflowSubfolderName(ingestionFlow);

  const datePathLabel = `${year} / ${monthFolderName} / ${dayFolderName}`;
  const fullPathLabel = `${datePathLabel} / ${workflowSubfolderName}`;

  return {
    isoDate,
    year,
    monthCode,
    monthFolderName,
    dayNumber,
    dayCode,
    dayFolderName,
    ingestionFlow,
    workflowSubfolderName,
    datePathLabel,
    fullPathLabel,
  };
}

export function matchesDateHierarchyFilter(
  footage: FootageHierarchyItem,
  filter: DateHierarchyFilterState
): boolean {
  if (
    filter.year === 'ALL' &&
    filter.month === 'ALL' &&
    filter.day === 'ALL' &&
    filter.subfolder === 'ALL'
  ) {
    return true;
  }

  const resolved = resolveFootageHierarchyPath(footage);

  if (filter.year !== 'ALL' && resolved.year !== filter.year) {
    return false;
  }
  if (filter.month !== 'ALL' && resolved.monthCode !== filter.month) {
    return false;
  }
  if (filter.day !== 'ALL' && resolved.dayCode !== filter.day) {
    return false;
  }
  if (filter.subfolder !== 'ALL' && resolved.ingestionFlow !== filter.subfolder) {
    return false;
  }
  return true;
}

export function isDateHierarchyFilterActive(filter: DateHierarchyFilterState): boolean {
  return (
    filter.year !== 'ALL' ||
    filter.month !== 'ALL' ||
    filter.day !== 'ALL' ||
    filter.subfolder !== 'ALL'
  );
}

export interface HierarchyFilterFacetCounts {
  availableYears: string[];
  yearCounts: Record<string, number>;
  monthCounts: Record<string, number>;
  dayCounts: Record<string, number>;
  subfolderCounts: Record<IngestionFlow, number>;
  daysInSelectedMonth: number;
}

export function getDaysInMonth(yearStr: string, monthCode: string): number {
  if (monthCode === 'ALL') return 31;
  const monthNum = parseInt(monthCode, 10);
  if (!Number.isFinite(monthNum) || monthNum < 1 || monthNum > 12) return 31;
  const yearNum = yearStr !== 'ALL' ? parseInt(yearStr, 10) : 2026;
  return new Date(yearNum, monthNum, 0).getDate();
}

export function computeHierarchyFacetCounts<T extends FootageHierarchyItem>(
  items: readonly T[],
  currentFilter: DateHierarchyFilterState
): HierarchyFilterFacetCounts {
  const yearSet = new Set<string>(PINNED_YEARS);
  const yearCounts: Record<string, number> = {};
  const monthCounts: Record<string, number> = {};
  const dayCounts: Record<string, number> = {};
  const subfolderCounts: Record<IngestionFlow, number> = {
    DIRECT_1_TO_1: 0,
    SPLIT_1_TO_N: 0,
  };

  for (const item of items) {
    const resolved = resolveFootageHierarchyPath(item);
    yearSet.add(resolved.year);

    const matchesYear = currentFilter.year === 'ALL' || resolved.year === currentFilter.year;
    const matchesMonth = currentFilter.month === 'ALL' || resolved.monthCode === currentFilter.month;
    const matchesDay = currentFilter.day === 'ALL' || resolved.dayCode === currentFilter.day;
    const matchesSubfolder =
      currentFilter.subfolder === 'ALL' || resolved.ingestionFlow === currentFilter.subfolder;

    if (matchesMonth && matchesDay && matchesSubfolder) {
      yearCounts[resolved.year] = (yearCounts[resolved.year] || 0) + 1;
    }
    if (matchesYear && matchesDay && matchesSubfolder) {
      monthCounts[resolved.monthCode] = (monthCounts[resolved.monthCode] || 0) + 1;
    }
    if (matchesYear && matchesMonth && matchesSubfolder) {
      dayCounts[resolved.dayCode] = (dayCounts[resolved.dayCode] || 0) + 1;
    }
    if (matchesYear && matchesMonth && matchesDay) {
      subfolderCounts[resolved.ingestionFlow] = (subfolderCounts[resolved.ingestionFlow] || 0) + 1;
    }
  }

  const availableYears = Array.from(yearSet).sort((a, b) => a.localeCompare(b));
  const daysInSelectedMonth = getDaysInMonth(currentFilter.year, currentFilter.month);

  return {
    availableYears,
    yearCounts,
    monthCounts,
    dayCounts,
    subfolderCounts,
    daysInSelectedMonth,
  };
}

export function formatActiveHierarchyFilterSummary(filter: DateHierarchyFilterState): string {
  const segments: string[] = [];
  if (filter.year !== 'ALL') {
    segments.push(filter.year);
  }
  if (filter.month !== 'ALL') {
    segments.push(getMonthFolderName(filter.month));
  }
  if (filter.day !== 'ALL') {
    segments.push(getDayFolderName(filter.day));
  }
  if (filter.subfolder !== 'ALL') {
    segments.push(WORKFLOW_SUBFOLDER_NAMES[filter.subfolder]);
  }
  return segments.join(' / ');
}
