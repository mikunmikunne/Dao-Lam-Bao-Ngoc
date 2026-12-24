import { PetModelBreed } from '../types/petCare';

export function formatVnd(amount: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(amount)}đ`;
}

export interface VietnamNowInfo {
  todayIso: string;
  tomorrowIso: string;
  nowMinutes: number;
  currentTimeLabel: string;
}

export function getVietnamNowInfo(referenceDate: Date = new Date()): VietnamNowInfo {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(referenceDate);

  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }

  const todayIso = `${map.year || '2026'}-${map.month || '01'}-${map.day || '01'}`;
  const hour = Number(map.hour || '0');
  const minute = Number(map.minute || '0');
  const nowMinutes = hour * 60 + minute;
  const currentTimeLabel = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

  const baseUtc = Date.parse(`${todayIso}T00:00:00Z`);
  const nextDate = new Date(baseUtc + 86_400_000);
  const tomorrowIso = nextDate.toISOString().slice(0, 10);

  return {
    todayIso,
    tomorrowIso,
    nowMinutes,
    currentTimeLabel,
  };
}

export function parseTimeSlotMinutes(slotTime: string): number {
  const [hStr, mStr] = slotTime.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function isSlotPassedInVietnam(
  slotTime: string,
  dateIso: string,
  vnNow: VietnamNowInfo = getVietnamNowInfo(),
): boolean {
  if (!dateIso) return false;
  if (dateIso < vnNow.todayIso) return true;
  if (dateIso > vnNow.todayIso) return false;
  return parseTimeSlotMinutes(slotTime) <= vnNow.nowMinutes;
}

export function formatAgeLabelFromYears(ageNum: number): string {
  if (!Number.isFinite(ageNum) || ageNum <= 0) return '1 tháng';
  if (ageNum < 1) {
    const months = Math.max(1, Math.round(ageNum * 12));
    return `${months} tháng`;
  }
  const rounded = Number(ageNum.toFixed(1));
  return `${rounded} tuổi`;
}

export function calculateAgeFromBirthDate(
  birthDateIso: string,
  todayIso: string = getVietnamNowInfo().todayIso,
): {
  ageYears: number;
  ageLabel: string;
  ageGroup: 'young' | 'adult' | 'senior';
  birthdayMmDd: string;
} | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDateIso)) return null;
  const [by, bm, bd] = birthDateIso.split('-').map(Number);
  const [ty, tm, td] = todayIso.split('-').map(Number);
  const birthMs = Date.UTC(by, bm - 1, bd);
  const todayMs = Date.UTC(ty, tm - 1, td);
  if (Number.isNaN(birthMs) || Number.isNaN(todayMs) || birthMs > todayMs) return null;

  let totalMonths = (ty - by) * 12 + (tm - bm);
  if (td < bd) totalMonths -= 1;
  totalMonths = Math.max(0, totalMonths);

  const birthdayMmDd = birthDateIso.slice(5);

  if (totalMonths < 1) {
    const diffDays = Math.max(1, Math.floor((todayMs - birthMs) / 86_400_000));
    return {
      ageYears: 0.1,
      ageLabel: `${diffDays} ngày tuổi`,
      ageGroup: 'young',
      birthdayMmDd,
    };
  }

  if (totalMonths < 12) {
    return {
      ageYears: Math.max(0.1, Number((totalMonths / 12).toFixed(2))),
      ageLabel: `${totalMonths} tháng`,
      ageGroup: 'young',
      birthdayMmDd,
    };
  }

  const years = Math.floor(totalMonths / 12);
  const remMonths = totalMonths % 12;
  const ageYears = Number((totalMonths / 12).toFixed(1));
  const ageLabel = remMonths > 0 ? `${years} tuổi ${remMonths} tháng` : `${years} tuổi`;
  const ageGroup = ageYears >= 7 ? 'senior' : 'adult';
  return {
    ageYears,
    ageLabel,
    ageGroup,
    birthdayMmDd,
  };
}

export function getTodayIso(): string {
  return getVietnamNowInfo().todayIso;
}

export function addDaysIso(days: number): string {
  const { todayIso } = getVietnamNowInfo();
  const baseUtc = Date.parse(`${todayIso}T00:00:00Z`);
  return new Date(baseUtc + days * 86_400_000).toISOString().slice(0, 10);
}

export function formatDateVi(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split(' ')[0].split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function daysBetween(startIso: string): number {
  const start = new Date(startIso);
  const now = new Date();
  if (Number.isNaN(start.getTime())) return 365;
  const diff = now.getTime() - start.getTime();
  return Math.max(1, Math.floor(diff / (1000 * 60 * 60 * 24)));
}

export function daysUntilMonthDay(mmdd: string): number {
  const [mmStr, ddStr] = mmdd.split('-');
  const mm = Number(mmStr);
  const dd = Number(ddStr);
  if (!mm || !dd) return 99;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let target = new Date(now.getFullYear(), mm - 1, dd);
  if (target.getTime() < today.getTime()) {
    target = new Date(now.getFullYear() + 1, mm - 1, dd);
  }
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function getSuggestedSizeByMeasurements(
  weightKg: number,
  heightCm: number,
): 'S' | 'M' | 'L' {
  if (weightKg <= 4.8 && heightCm <= 28) return 'S';
  if (weightKg <= 13 && heightCm <= 42) return 'M';
  return 'L';
}

export function getBreedLabelVi(breed: PetModelBreed): string {
  switch (breed) {
    case 'golden_dog':
      return 'Chó Golden Retriever';
    case 'corgi_dog':
      return 'Chó Corgi Pembroke';
    case 'poodle_dog':
      return 'Chó Poodle Nâu Đỏ';
    case 'husky_dog':
      return 'Chó Husky Sibir';
    case 'gray_cat':
      return 'Mèo Anh Lông Ngắn Xám';
    case 'calico_cat':
      return 'Mèo Ta Tam Thể';
    case 'orange_tabby':
      return 'Mèo Mướp Vàng Béo';
    case 'ragdoll_cat':
      return 'Mèo Ragdoll Tai Nâu';
  }
}

export function formatNowTime(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}
