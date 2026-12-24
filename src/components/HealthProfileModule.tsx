import React, { useState } from 'react';
import {
  Activity,
  AlertCircle,
  Cake,
  CalendarPlus,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Footprints,
  Heart,
  HeartPulse,
  MessageCircleHeart,
  PawPrint,
  Plus,
  Utensils,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  CustomerAccount,
  HealthLogEntry,
  PetProfile,
  PetReminder,
  Species,
} from '../types/petCare';
import {
  addDaysIso,
  calculateAgeFromBirthDate,
  daysBetween,
  daysUntilMonthDay,
  formatAgeLabelFromYears,
  formatDateVi,
  formatNowTime,
  getTodayIso,
  getVietnamNowInfo,
} from '../utils/formatters';
import { PetAvatar } from './PetAvatar';
import { VetServiceAnimatedIcon } from './VetServiceAnimatedIcon';

interface HealthProfileModuleProps {
  customer: CustomerAccount | null;
  hasOwnPets: boolean;
  pets: PetProfile[];
  activePetId: string;
  onSelectPet: (petId: string) => void;
  onAddPet: (pet: PetProfile) => Promise<void> | void;
  onAddHealthLog: (petId: string, log: HealthLogEntry) => Promise<void> | void;
  onToggleReminder: (petId: string, reminderId: string) => Promise<void> | void;
  onAddReminder: (petId: string, reminder: PetReminder) => Promise<void> | void;
  onAskAiAboutSymptom: (symptomText: string) => void;
  onBookVetForPet: (symptomText: string) => void;
  onOpenAuthOrPets: () => void;
  onShowToast: (msg: string, tone?: 'success' | 'info' | 'urgent') => void;
}

const QUICK_TAGS: {
  id: HealthLogEntry['tag'];
  label: string;
  severity: HealthLogEntry['severity'];
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'eating_well', label: 'Ăn uống tốt', severity: 'good', icon: Utensils },
  { id: 'loss_of_appetite', label: 'Bỏ ăn', severity: 'warning', icon: AlertCircle },
  { id: 'vomiting', label: 'Nôn ói', severity: 'urgent', icon: Activity },
  { id: 'diarrhea', label: 'Tiêu chảy', severity: 'urgent', icon: AlertCircle },
  { id: 'limping_lethargic', label: 'Đau chân/Lừ đừ', severity: 'warning', icon: Footprints },
];

export const HealthProfileModule: React.FC<HealthProfileModuleProps> = ({
  customer,
  hasOwnPets,
  pets,
  activePetId,
  onSelectPet,
  onAddPet,
  onAddHealthLog,
  onToggleReminder,
  onAddReminder,
  onAskAiAboutSymptom,
  onBookVetForPet,
  onOpenAuthOrPets,
  onShowToast,
}) => {
  const activePet = pets.find((p) => p.id === activePetId) || pets[0];

  const [selectedTag, setSelectedTag] = useState<HealthLogEntry['tag']>('eating_well');
  const [logNote, setLogNote] = useState<string>('');
  const [showPhotoLightbox, setShowPhotoLightbox] = useState<boolean>(false);

  // Add Pet Modal
  const [showAddPet, setShowAddPet] = useState<boolean>(false);
  const [newName, setNewName] = useState<string>('');
  const [newSpecies, setNewSpecies] = useState<Species>('cat');
  const [newBreed, setNewBreed] = useState<string>('');
  const [newBirthDate, setNewBirthDate] = useState<string>('');
  const [newAgeYears, setNewAgeYears] = useState<string>('2');
  const [newWeightKg, setNewWeightKg] = useState<string>('4.0');
  const [newHeightCm, setNewHeightCm] = useState<string>('25');
  const [newMedicalNotes, setNewMedicalNotes] = useState<string>('');
  const [savingPet, setSavingPet] = useState<boolean>(false);

  const vnToday = getVietnamNowInfo().todayIso;
  const calculatedNewBirthInfo = newBirthDate
    ? calculateAgeFromBirthDate(newBirthDate, vnToday)
    : null;

  // Add Reminder Modal
  const [showAddReminder, setShowAddReminder] = useState<boolean>(false);
  const [remTitle, setRemTitle] = useState<string>('');
  const [remCategory, setRemCategory] = useState<PetReminder['category']>('vaccine');
  const [remDueDate, setRemDueDate] = useState<string>(addDaysIso(7));
  const [remNote, setRemNote] = useState<string>('');

  const companionDays = daysBetween(activePet.adoptedDate);
  const daysToBirthday = daysUntilMonthDay(activePet.birthdayDate);

  const handleSaveQuickLog = (tagOverride?: HealthLogEntry['tag']) => {
    const tagId = tagOverride ?? selectedTag;
    const tagObj = QUICK_TAGS.find((t) => t.id === tagId) || QUICK_TAGS[0];
    const entry: HealthLogEntry = {
      id: `log-${Date.now()}`,
      date: `${getTodayIso()} ${formatNowTime()}`,
      tag: tagObj.id,
      tagLabel: tagObj.label,
      note:
        logNote.trim() ||
        `Ghi nhận nhanh tình trạng "${tagObj.label}" cho bé ${activePet.name}.`,
      severity: tagObj.severity,
    };
    void onAddHealthLog(activePet.id, entry);
    setLogNote('');
    onShowToast(
      activePet.isExample
        ? `Đã ghi thử "${tagObj.label}" trên ví dụ ${activePet.name}. Đăng nhập để lưu hồ sơ riêng của bạn!`
        : `Đã lưu nhật ký "${tagObj.label}" cho ${activePet.name}!`,
      activePet.isExample ? 'info' : 'success',
    );
  };

  const handleCreatePet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || savingPet) return;
    setSavingPet(true);

    const parsedAge = Number(newAgeYears.replace(',', '.'));
    const fallbackAge = Number.isFinite(parsedAge) && parsedAge > 0 ? Math.min(35, parsedAge) : 1;
    const ageNum = calculatedNewBirthInfo ? calculatedNewBirthInfo.ageYears : fallbackAge;
    const ageLabel = calculatedNewBirthInfo
      ? calculatedNewBirthInfo.ageLabel
      : formatAgeLabelFromYears(ageNum);
    const ageGroup = calculatedNewBirthInfo
      ? calculatedNewBirthInfo.ageGroup
      : ageNum < 1
        ? 'young'
        : ageNum >= 7
          ? 'senior'
          : 'adult';

    const weightNum = Math.max(0.3, Number(newWeightKg.replace(',', '.')) || 3.5);
    const heightNum = Math.max(10, Math.min(120, Number(newHeightCm) || 25));
    const lowerBreed = newBreed.toLowerCase();
    const avatarVariant: PetProfile['avatarVariant'] =
      newSpecies === 'dog'
        ? 'golden_dog'
        : lowerBreed.includes('xám') || lowerBreed.includes('anh')
          ? 'gray_cat'
          : 'calico';
    const created: PetProfile = {
      id: `pet-${Date.now()}`,
      name: newName.trim(),
      species: newSpecies,
      breed: newBreed.trim() || (newSpecies === 'cat' ? 'Mèo nhà' : 'Chó cưng'),
      ageYears: ageNum,
      ageLabel,
      ageGroup,
      weightKg: weightNum,
      heightCm: heightNum,
      avatarVariant,
      medicalNotes: newMedicalNotes.trim() || 'Chưa có tiền sử bệnh đặc biệt.',
      adoptedDate: getTodayIso(),
      birthdayDate: calculatedNewBirthInfo
        ? calculatedNewBirthInfo.birthdayMmDd
        : getTodayIso().slice(5),
      ...(newBirthDate ? { birthDate: newBirthDate } : {}),
      logs: [],
      reminders: [
        {
          id: `rem-${Date.now()}`,
          title: 'Khám sức khỏe tổng quát định kỳ',
          category: 'checkup',
          dueDate: addDaysIso(14),
          status: 'on_schedule',
        },
      ],
    };
    try {
      await onAddPet(created);
      onSelectPet(created.id);
      setShowAddPet(false);
      setNewName('');
      setNewBreed('');
      setNewBirthDate('');
      setNewMedicalNotes('');
    } finally {
      setSavingPet(false);
    }
  };

  const handleCreateReminder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!remTitle.trim()) return;
    const diffDays = Math.round(
      (new Date(remDueDate).getTime() - new Date(getTodayIso()).getTime()) /
        (1000 * 60 * 60 * 24),
    );
    const newRem: PetReminder = {
      id: `rem-${Date.now()}`,
      title: remTitle.trim(),
      category: remCategory,
      dueDate: remDueDate,
      status: diffDays <= 5 ? 'upcoming_soon' : 'on_schedule',
      note: remNote.trim() || undefined,
    };
    void onAddReminder(activePet.id, newRem);
    setShowAddReminder(false);
    setRemTitle('');
    setRemNote('');
    onShowToast(
      activePet.isExample
        ? `Đã thêm lịch thử trên ví dụ ${activePet.name}.`
        : `Đã thêm lịch nhắc cho ${activePet.name}!`,
      activePet.isExample ? 'info' : 'success',
    );
  };

  return (
    <section className="max-w-7xl mx-auto px-3 sm:px-6 pt-4 sm:pt-6 pb-20 sm:pb-24">
      {/* Top Bar + Multi-Pet Switcher */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-2.5 sm:gap-4 mb-4 sm:mb-6">
        <div>
          <h1 className="font-display text-xl sm:text-4xl font-extrabold text-[#102A28] tracking-tight text-balance leading-[1.18]">
            Hồ sơ Sức khỏe &amp; Nhật ký 1 chạm
          </h1>
          <p className="mt-1 sm:mt-1.5 text-[11px] sm:text-base font-medium text-[#B93D22]">
            Theo dõi tuổi thật, lịch tiêm phòng và nhật ký ăn uống của thú cưng.
          </p>
        </div>
        <button
          id="profiles-create-button"
          name="create-pet-profile"
          type="button"
          aria-label="Tạo hồ sơ sức khỏe thú cưng mới"
          onClick={() => {
            if (!customer) {
              onOpenAuthOrPets();
            } else {
              setShowAddPet(true);
            }
          }}
          className="group/cta px-3 py-1.5 sm:px-5 sm:py-3 rounded-lg sm:rounded-2xl bg-[#0F766E] hover:bg-[#115E59] text-white text-[11px] sm:text-base font-bold tracking-tight inline-flex items-center gap-1.5 sm:gap-2.5 self-start md:self-auto cursor-pointer whitespace-nowrap shadow-md shadow-teal-900/15 hover:-translate-y-0.5 transition-all duration-200"
        >
          <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.75]" aria-hidden="true" />
          <span>Tạo hồ sơ ngay</span>
        </button>
      </div>

      {/* Slim Onboarding Strip when viewing Bé Bi sample */}
      {(!customer || !hasOwnPets) && (
        <div className="mb-4 sm:mb-6 bg-[#FFF7ED] rounded-md border border-[#FED7AA] px-3 py-2 sm:px-4 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-2.5">
            <PawPrint className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#C2410C] shrink-0" />
            <p className="text-[11px] sm:text-sm font-medium text-[#7C2D12] leading-snug">
              {!customer
                ? 'Đang xem hồ sơ mẫu Bé Bi. Đăng nhập để lưu riêng hồ sơ bé nhà bạn.'
                : `Xin chào ${customer.displayName} — bấm "Tạo hồ sơ ngay" để tạo sổ riêng cho bé.`}
            </p>
          </div>
          <button
            id="profiles-onboarding-cta-button"
            name="profiles-onboarding-action"
            type="button"
            aria-label={!customer ? 'Đăng nhập để tạo hồ sơ riêng' : 'Tạo hồ sơ riêng cho thú cưng'}
            onClick={() => (!customer ? onOpenAuthOrPets() : setShowAddPet(true))}
            className="text-[11px] sm:text-sm font-bold text-[#C2410C] hover:text-[#9A3412] underline underline-offset-2 self-start sm:self-auto cursor-pointer whitespace-nowrap"
          >
            {!customer ? 'Đăng nhập ngay' : 'Tạo hồ sơ ngay'}
          </button>
        </div>
      )}

      {/* Pet Switcher Tabs (Green Accent) */}
      <div
        id="pet-switcher-list"
        role="tablist"
        aria-label="Danh sách hồ sơ thú cưng"
        className="flex items-center gap-2 sm:gap-3 overflow-x-auto pb-2 mb-4 sm:mb-6"
      >
        {pets.map((pet) => {
          const isSelected = pet.id === activePet.id;
          return (
            <button
              key={pet.id}
              id={`pet-tab-${pet.id}`}
              name={`select-pet-${pet.id}`}
              role="tab"
              aria-selected={isSelected}
              aria-label={`Xem hồ sơ bé ${pet.name}`}
              type="button"
              onClick={() => onSelectPet(pet.id)}
              className={`shrink-0 px-2.5 py-2 sm:px-4 sm:py-3 rounded-md border flex items-center gap-2 sm:gap-3.5 transition-all cursor-pointer ${
                isSelected
                  ? 'bg-[#E6F8F4] border-[#0F766E] ring-2 ring-[#0F766E]/20 shadow-sm shadow-teal-900/5'
                  : 'bg-white border-[#CFECE6] hover:border-[#14B8A6]'
              }`}
            >
              <PetAvatar
                variant={pet.avatarVariant}
                species={pet.species}
                avatarUrl={pet.avatarUrl}
                alt={`Ảnh ${pet.name}`}
                size={36}
                className={isSelected ? 'ring-2 ring-[#0F766E]/40' : 'ring-2 ring-[#CFECE6]'}
              />
              <div className="text-left">
                <p className="font-display text-xs sm:text-lg font-bold text-[#102A28] leading-tight">
                  {pet.name} {pet.isExample ? '(Mẫu)' : ''}
                </p>
                <p className="text-[10.5px] sm:text-sm text-[#4E6B68] tabular-nums mt-0.5">
                  {pet.species === 'cat' ? 'Mèo' : 'Chó'} · {pet.ageLabel} · {pet.weightKg}kg
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Main 2-Column Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Warm Orange Pet Passport Card + Reminders */}
        <div className="lg:col-span-5 space-y-6">
          {/* Active Pet Passport Overview Card (Orange Theme) */}
          <div className="bg-white rounded-md border-2 border-[#FED7AA] overflow-hidden shadow-sm shadow-orange-900/8">
            {/* Warm Orange Cover Header */}
            <div className="relative overflow-hidden bg-gradient-to-br from-[#FFF7ED] via-[#FFEDD5] to-[#FED7AA] px-3.5 sm:px-6 pt-3.5 sm:pt-5 pb-10 sm:pb-14 border-b border-[#FED7AA]">
              <svg
                aria-hidden="true"
                viewBox="0 0 180 110"
                className="pointer-events-none absolute right-2 top-1 w-32 h-24 sm:w-40 sm:h-28 text-[#EA580C]/15"
                fill="currentColor"
              >
                <circle cx="115" cy="30" r="8" />
                <circle cx="135" cy="22" r="8" />
                <circle cx="155" cy="30" r="8" />
                <circle cx="163" cy="48" r="7" />
                <path d="M136 42c-12 0-22 10-22 21 0 9 7 15 22 15s22-6 22-15c0-11-10-21-22-21Z" />
              </svg>

              <div className="relative z-10 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-sm font-bold text-[#9A3412]">
                  <PawPrint className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                  <span>Sổ Sức Khỏe Thú Cưng</span>
                </span>
                {activePet.isExample && (
                  <span className="text-[10.5px] sm:text-xs font-bold px-2 sm:px-2.5 py-0.5 rounded-full bg-white/85 text-[#C2410C] border border-[#FED7AA]">
                    Hồ sơ mẫu
                  </span>
                )}
              </div>
            </div>

            {/* Framed Portrait & Identity */}
            <div className="px-3.5 sm:px-6 pb-4 sm:pb-6">
              <div className="relative z-10 -mt-9 sm:-mt-11 flex flex-col sm:flex-row sm:items-end gap-2.5 sm:gap-4">
                {activePet.avatarUrl ? (
                  <button
                    type="button"
                    onClick={() => setShowPhotoLightbox(true)}
                    title={`Bấm để xem ảnh lớn của ${activePet.name}`}
                    className="group/portrait relative w-20 h-20 sm:w-32 sm:h-32 rounded-md overflow-hidden border-4 border-white shadow-lg shadow-orange-900/15 bg-[#FFF7ED] shrink-0 cursor-zoom-in focus:outline-none focus:ring-2 focus:ring-[#EA580C]"
                  >
                    <PetAvatar
                      variant={activePet.avatarVariant}
                      species={activePet.species}
                      avatarUrl={activePet.avatarUrl}
                      alt={`Ảnh hồ sơ ${activePet.name}`}
                      size={128}
                      roundedClass="rounded-none"
                      className="w-full h-full transition-transform duration-300 group-hover/portrait:scale-105"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute bottom-1.5 right-1.5 sm:bottom-2 sm:right-2 w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-white/95 text-[#C2410C] shadow flex items-center justify-center group-hover/portrait:bg-[#C2410C] group-hover/portrait:text-white transition-colors"
                    >
                      <ZoomIn className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </span>
                  </button>
                ) : (
                  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-md border-4 border-white shadow-lg shadow-orange-900/15 bg-[#FFF7ED] flex items-center justify-center shrink-0 overflow-hidden">
                    <PetAvatar
                      variant={activePet.avatarVariant}
                      species={activePet.species}
                      size={80}
                    />
                  </div>
                )}

                <div className="flex-1 min-w-0 sm:pb-1">
                  <h2 className="font-display text-lg sm:text-3xl font-extrabold text-[#102A28] leading-tight">
                    {activePet.name}
                  </h2>
                  <p className="text-xs sm:text-base font-semibold text-[#C2410C] mt-0.5">
                    {activePet.species === 'cat' ? 'Mèo' : 'Chó'} · {activePet.breed}
                  </p>
                  {activePet.birthDate && (
                    <p className="text-[10.5px] sm:text-xs font-medium text-[#7C2D12] mt-0.5 tabular-nums">
                      Ngày sinh: {formatDateVi(activePet.birthDate)}
                    </p>
                  )}
                </div>
              </div>

              {/* Clean 3-Stat Vital Strip */}
              <div className="mt-3.5 sm:mt-5 rounded-md bg-[#FFF7ED] border border-[#FED7AA] grid grid-cols-3 divide-x divide-[#FED7AA] py-2.5 sm:py-3.5 text-center">
                <div className="px-1.5 sm:px-2">
                  <p className="text-[10.5px] sm:text-sm font-medium text-[#9A3412]">Độ tuổi</p>
                  <p className="font-display text-xs sm:text-lg font-bold text-[#102A28] tabular-nums mt-0.5">
                    {activePet.ageLabel}
                  </p>
                </div>
                <div className="px-1.5 sm:px-2">
                  <p className="text-[10.5px] sm:text-sm font-medium text-[#9A3412]">Cân nặng</p>
                  <p className="font-display text-xs sm:text-lg font-bold text-[#102A28] tabular-nums mt-0.5">
                    {activePet.weightKg} kg
                  </p>
                </div>
                <div className="px-1.5 sm:px-2">
                  <p className="text-[10.5px] sm:text-sm font-medium text-[#9A3412]">Chiều cao</p>
                  <p className="font-display text-xs sm:text-lg font-bold text-[#102A28] tabular-nums mt-0.5">
                    {activePet.heightCm ? `${activePet.heightCm} cm` : '—'}
                  </p>
                </div>
              </div>

              {/* Medical Notes */}
              <div className="mt-3 sm:mt-4 p-3 sm:p-4 rounded-md bg-[#F4FBF9] border border-[#CFECE6]">
                <p className="text-[11px] sm:text-sm font-bold text-[#102A28] mb-1 flex items-center gap-1.5 sm:gap-2">
                  <ClipboardList className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0F766E] shrink-0" />
                  <span>Ghi chú bệnh sử &amp; Dị ứng</span>
                </p>
                <p className="text-[11px] sm:text-sm text-[#4E6B68] leading-relaxed">
                  {activePet.medicalNotes}
                </p>
              </div>

              {/* Companion Counter & Birthday Celebration */}
              <div className="mt-3 sm:mt-4 p-3 sm:p-4 rounded-md bg-gradient-to-br from-[#F4FBF9] to-[#E6F8F4] border border-[#CFECE6]">
                <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
                  <span className="inline-flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-base font-bold text-[#102A28] tabular-nums">
                    <Heart className="w-3.5 h-3.5 sm:w-5 sm:h-5 text-[#0F766E] fill-[#0F766E] shrink-0" />
                    Đã đồng hành {companionDays} ngày
                  </span>
                  <span className="text-[10.5px] sm:text-sm font-medium text-[#4E6B68] tabular-nums">
                    Từ {formatDateVi(activePet.adoptedDate)}
                  </span>
                </div>

                {daysToBirthday <= 7 && (
                  <div className="mt-2 sm:mt-3 pt-2 sm:pt-3 border-t border-[#CFECE6] flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-sm font-semibold text-[#0F766E]">
                    <Cake className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                    <span>
                      {daysToBirthday === 0
                        ? `Chúc mừng sinh nhật bé ${activePet.name} hôm nay!`
                        : `Còn ${daysToBirthday} ngày nữa tới sinh nhật bé ${activePet.name}!`}
                    </span>
                  </div>
                )}
              </div>

              {/* Quick Action Bridges */}
              <div className="mt-3.5 sm:mt-5 grid grid-cols-2 gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={() =>
                    onAskAiAboutSymptom(
                      `Bé ${activePet.name} (${activePet.breed}, ${activePet.ageLabel}) cần tư vấn sức khỏe`,
                    )
                  }
                  className="px-2.5 py-2 sm:px-3.5 sm:py-3 rounded-lg sm:rounded-xl border border-[#CFECE6] hover:border-[#0F766E] hover:bg-[#E6F8F4] text-[11px] sm:text-sm font-semibold text-[#102A28] inline-flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer transition-colors"
                >
                  <MessageCircleHeart className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0F766E] shrink-0" />
                  <span>Hỏi Mèo Hồng</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onBookVetForPet(
                      `Đặt khám cho bé ${activePet.name} (${activePet.breed}, ${activePet.ageLabel}, ${activePet.weightKg}kg). Bệnh sử: ${activePet.medicalNotes}`,
                    )
                  }
                  className="group/cat px-2.5 py-2 sm:px-3.5 sm:py-2.5 rounded-lg sm:rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-[11px] sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer transition-colors shadow-sm shadow-teal-200/60"
                >
                  <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-white/95 inline-flex items-center justify-center shrink-0">
                    <VetServiceAnimatedIcon variant="checkup" className="w-5 h-5 sm:w-6 sm:h-6" />
                  </span>
                  <span>Đặt Bác sĩ cho bé</span>
                </button>
              </div>
            </div>
          </div>

          {/* Reminders & Vaccination Schedule */}
          <div className="bg-white/95 rounded-md border border-[#CFECE6] p-3.5 sm:p-6 shadow-sm shadow-teal-900/5">
            <div className="flex items-center justify-between gap-2 mb-3 sm:mb-5">
              <div className="flex items-center gap-2 sm:gap-3">
                <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-xl bg-gradient-to-br from-[#FFF1F2] via-[#FFF7ED] to-[#ECFEFF] border border-[#CFECE6] flex items-center justify-center shrink-0">
                  <VetServiceAnimatedIcon variant="vaccine" className="w-8 h-8 sm:w-10 sm:h-10" />
                </div>
                <h3 className="font-display text-sm sm:text-2xl font-bold text-[#102A28]">
                  Lịch tiêm phòng &amp; Tái khám
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddReminder(true)}
                className="text-[11px] sm:text-sm font-bold text-[#0F766E] hover:underline inline-flex items-center gap-1 sm:gap-1.5 cursor-pointer shrink-0"
              >
                <CalendarPlus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span>Thêm lịch</span>
              </button>
            </div>

            <div className="space-y-2.5 sm:space-y-3.5">
              {activePet.reminders.map((rem) => {
                const done = rem.status === 'completed';
                const soon = rem.status === 'upcoming_soon';
                return (
                  <div
                    key={rem.id}
                    className={`p-3 sm:p-5 rounded-md border transition-colors ${
                      done
                        ? 'bg-slate-50/70 border-slate-200'
                        : soon
                          ? 'bg-[#FFFBEB] border-[#FCD34D]'
                          : 'bg-[#F4FBF9] border-[#CFECE6]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2.5 sm:gap-3">
                      <div>
                        <p
                          className={`text-xs sm:text-base font-bold leading-snug ${
                            done ? 'line-through text-[#4E6B68]' : 'text-[#102A28]'
                          }`}
                        >
                          {rem.title}
                        </p>
                        <div className="mt-1 sm:mt-1.5 flex flex-wrap items-center gap-1.5 sm:gap-2 text-[10.5px] sm:text-sm">
                          <span className="text-[#4E6B68] tabular-nums">
                            Ngày hẹn: {formatDateVi(rem.dueDate)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-semibold ${
                              done
                                ? 'text-[#047857]'
                                : soon
                                  ? 'text-[#B45309]'
                                  : 'text-[#0F766E]'
                            }`}
                          >
                            {done
                              ? 'Đã hoàn thành'
                              : soon
                                ? 'Sắp tới hạn'
                                : 'Đúng hạn'}
                          </span>
                        </div>
                        {rem.note && (
                          <p className="mt-1.5 sm:mt-2 text-[11px] sm:text-sm text-[#4E6B68] leading-relaxed">{rem.note}</p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          void onToggleReminder(activePet.id, rem.id);
                          onShowToast(
                            done
                              ? 'Đã mở lại nhắc lịch.'
                              : `Đã đánh dấu hoàn thành: ${rem.title}`,
                            'success',
                          );
                        }}
                        aria-label={done ? 'Bỏ đánh dấu hoàn thành' : 'Đánh dấu hoàn thành'}
                        className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                          done
                            ? 'bg-[#047857] border-[#047857] text-white'
                            : 'bg-white border-[#CFECE6] text-[#4E6B68] hover:border-[#0F766E] hover:text-[#0F766E]'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: 1-Tap Quick Symptom Logger + Decorated Timeline */}
        <div className="lg:col-span-7 space-y-4 sm:space-y-6">
          {/* 1-Tap Quick Symptom Log */}
          <div className="bg-white/95 rounded-md border border-[#CFECE6] p-3.5 sm:p-6 shadow-sm shadow-teal-900/5">
            <div className="flex items-start gap-2.5 sm:gap-3">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-md bg-[#E6F8F4] text-[#0F766E] flex items-center justify-center shrink-0 mt-0.5">
                <HeartPulse className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div>
                <h3 className="font-display text-sm sm:text-2xl font-bold text-[#102A28]">
                  Nhật ký Sức khỏe 1 chạm hôm nay
                </h3>
                <p className="text-[11px] sm:text-base text-[#4E6B68] mt-0.5 sm:mt-1">
                  Chạm chọn biểu hiện của bé {activePet.name} để lưu nhanh vào dòng thời gian y tế.
                </p>
              </div>
            </div>

            <div className="mt-3.5 sm:mt-5 grid grid-cols-2 sm:grid-cols-5 gap-2 sm:gap-3">
              {QUICK_TAGS.map((tag) => {
                const Icon = tag.icon;
                const active = selectedTag === tag.id;
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => setSelectedTag(tag.id)}
                    className={`p-2.5 sm:p-3.5 rounded-md border text-center flex flex-col items-center justify-center gap-1.5 sm:gap-2 transition-all cursor-pointer ${
                      active
                        ? tag.severity === 'urgent'
                          ? 'bg-[#FFF5F5] border-[#C81E2B] text-[#C81E2B] ring-2 ring-[#C81E2B]/15 shadow-sm'
                          : tag.severity === 'warning'
                            ? 'bg-[#FFFBEB] border-[#F59E0B] text-[#B45309] ring-2 ring-[#F59E0B]/15 shadow-sm'
                            : 'bg-[#E6F8F4] border-[#0F766E] text-[#0F766E] ring-2 ring-[#0F766E]/15 shadow-sm'
                        : 'bg-[#F4FBF9] border-[#CFECE6] text-[#102A28] hover:border-[#14B8A6]'
                    }`}
                  >
                    <Icon className="w-4 h-4 sm:w-6 sm:h-6" />
                    <span className="text-[10.5px] sm:text-sm font-bold leading-snug">{tag.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-3.5 sm:mt-5 flex flex-col sm:flex-row gap-2 sm:gap-3">
              <input
                type="text"
                value={logNote}
                onChange={(e) => setLogNote(e.target.value)}
                placeholder={`Ghi chú ngắn cho ${activePet.name} (VD: ăn ít hơn bình thường, ngủ nhiều...)`}
                className="flex-1 px-3 py-2 sm:px-4 sm:py-3 rounded border border-[#CFECE6] bg-[#F4FBF9] text-[11px] sm:text-base text-[#102A28]"
              />
              <button
                type="button"
                onClick={() => handleSaveQuickLog()}
                className="px-4 py-2 sm:px-6 sm:py-3 rounded-lg sm:rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-[11px] sm:text-base font-semibold transition-colors cursor-pointer whitespace-nowrap shadow-sm shadow-teal-200/60"
              >
                Lưu vào nhật ký
              </button>
            </div>
          </div>

          {/* Health Timeline */}
          <div className="bg-white/95 rounded-md border border-[#CFECE6] p-3.5 sm:p-6 shadow-sm shadow-teal-900/5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5 sm:mb-5">
              <div className="flex items-center gap-2 sm:gap-3">
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-md bg-[#ECFDF5] text-[#047857] flex items-center justify-center shrink-0 border border-[#D1FAE5]">
                  <Clock className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
                <h3 className="font-display text-sm sm:text-2xl font-bold text-[#102A28]">
                  Dòng thời gian sức khỏe ({activePet.logs.length})
                </h3>
              </div>
              <span className="text-[10.5px] sm:text-sm font-medium text-[#4E6B68]">
                Đồng bộ sẵn cho Bác sĩ Thú y
              </span>
            </div>

            {activePet.logs.length === 0 ? (
              <p className="text-xs sm:text-base text-[#4E6B68] py-6 sm:py-8 text-center">
                Chưa có ghi chép nào cho bé {activePet.name}. Hãy chọn thẻ 1 chạm ở trên để bắt đầu!
              </p>
            ) : (
              <div className="relative space-y-3 sm:space-y-4 before:absolute before:left-[14px] sm:before:left-[18px] before:top-5 sm:before:top-6 before:bottom-5 sm:before:bottom-6 before:w-0.5 before:bg-[#CFECE6]">
                {activePet.logs.map((entry) => (
                  <div
                    key={entry.id}
                    className="relative pl-9 sm:pl-12"
                  >
                    <div
                      className={`absolute left-0 top-3.5 sm:top-4 w-7 h-7 sm:w-9 sm:h-9 rounded-full border-2 border-white shadow-sm flex items-center justify-center ${
                        entry.severity === 'urgent'
                          ? 'bg-[#FFE4E6] text-[#C81E2B]'
                          : entry.severity === 'warning'
                            ? 'bg-[#FEF3C7] text-[#B45309]'
                            : 'bg-[#D1FAE5] text-[#047857]'
                      }`}
                    >
                      {entry.severity === 'good' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      ) : (
                        <AlertCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      )}
                    </div>

                    <div className="p-3 sm:p-5 rounded-md bg-[#F4FBF9] border border-[#CFECE6] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-[10.5px] sm:text-sm">
                          <span
                            className={`font-bold ${
                              entry.severity === 'urgent'
                                ? 'text-[#C81E2B]'
                                : entry.severity === 'warning'
                                  ? 'text-[#B45309]'
                                  : 'text-[#047857]'
                            }`}
                          >
                            {entry.tagLabel}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#4E6B68] inline-flex items-center gap-1 sm:gap-1.5 tabular-nums">
                            <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                            {entry.date}
                          </span>
                        </div>
                        <p className="mt-1 sm:mt-1.5 text-[11px] sm:text-base text-[#102A28] leading-relaxed">
                          {entry.note}
                        </p>
                      </div>

                      {entry.severity !== 'good' && (
                        <button
                          type="button"
                          onClick={() =>
                            onAskAiAboutSymptom(
                              `Bé ${activePet.name} (${activePet.breed}, ${activePet.ageLabel}) bị ${entry.tagLabel}: ${entry.note}`,
                            )
                          }
                          className="px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg sm:rounded-xl bg-[#E6F8F4] text-[#0F766E] hover:bg-[#0F766E] hover:text-white text-[11px] sm:text-sm font-semibold shrink-0 transition-colors cursor-pointer whitespace-nowrap self-start sm:self-center"
                        >
                          Hỏi AI ngay
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Pet Portrait Lightbox Modal */}
      {showPhotoLightbox && activePet.avatarUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Ảnh lớn của ${activePet.name}`}
          onClick={() => setShowPhotoLightbox(false)}
        >
          <div
            className="bg-white rounded-md border border-[#CFECE6] max-w-md w-full p-4 shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative rounded-md overflow-hidden bg-[#F2FBF8] aspect-square">
              <img
                src={activePet.avatarUrl}
                alt={`Ảnh hồ sơ ${activePet.name}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => setShowPhotoLightbox(false)}
                aria-label="Đóng ảnh"
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-[#102A28] shadow flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-2 pb-1">
              <h3 className="font-display text-2xl font-bold text-[#102A28]">
                {activePet.name}
              </h3>
              <p className="text-sm sm:text-base text-[#4E6B68] mt-0.5 tabular-nums">
                {activePet.breed} · {activePet.ageLabel} · {activePet.weightKg} kg
                {activePet.heightCm ? ` · Cao ${activePet.heightCm} cm` : ''}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Add Pet Modal */}
      {showAddPet && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreatePet}
            className="bg-white rounded-md border border-[#CFECE6] max-w-md w-full p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-bold text-[#102A28]">
                Thêm hồ sơ thú cưng mới
              </h3>
              <button
                type="button"
                onClick={() => setShowAddPet(false)}
                aria-label="Đóng"
                className="p-2 rounded-xl hover:bg-[#E6F8F4] text-[#4E6B68] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="text-sm font-bold text-[#102A28] block mb-1">Tên thú cưng</label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="VD: Mochi, Sữa, Đậu..."
                className="w-full px-3.5 py-2.5 rounded border border-[#CFECE6] text-sm sm:text-base"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-bold text-[#102A28] block mb-1">Loài</label>
                <select
                  value={newSpecies}
                  onChange={(e) => {
                    const next = e.target.value as Species;
                    setNewSpecies(next);
                    if (next === 'dog') {
                      setNewWeightKg('5.5');
                      setNewHeightCm('32');
                    } else {
                      setNewWeightKg('4.0');
                      setNewHeightCm('25');
                    }
                  }}
                  className="w-full px-3.5 py-2.5 rounded border border-[#CFECE6] text-sm sm:text-base bg-white"
                >
                  <option value="cat">Mèo</option>
                  <option value="dog">Chó</option>
                </select>
              </div>
              <div>
                <label className="text-sm font-bold text-[#102A28] block mb-1">Giống</label>
                <input
                  type="text"
                  value={newBreed}
                  onChange={(e) => setNewBreed(e.target.value)}
                  placeholder="VD: Mèo mướp, Corgi..."
                  className="w-full px-3.5 py-2.5 rounded border border-[#CFECE6] text-sm sm:text-base"
                />
              </div>
            </div>

            {/* Exact Birth Date Picker + Real Age Auto-Calculation */}
            <div className="p-3 rounded-md bg-[#FFF7ED] border border-[#FED7AA] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="hp-pet-birthdate"
                  className="text-xs sm:text-sm font-bold text-[#9A3412]"
                >
                  Ngày bé chào đời (tự tính tuổi thật)
                </label>
                {newBirthDate && (
                  <button
                    type="button"
                    onClick={() => setNewBirthDate('')}
                    className="text-xs font-semibold text-[#C2410C] hover:underline cursor-pointer"
                  >
                    Xóa ngày sinh
                  </button>
                )}
              </div>
              <input
                id="hp-pet-birthdate"
                type="date"
                max={vnToday}
                value={newBirthDate}
                onChange={(e) => {
                  const val = e.target.value;
                  setNewBirthDate(val);
                  if (val) {
                    const calc = calculateAgeFromBirthDate(val, vnToday);
                    if (calc) {
                      setNewAgeYears(String(calc.ageYears));
                    }
                  }
                }}
                className="w-full px-3.5 py-2 rounded border border-[#FED7AA] bg-white text-sm text-[#102A28] tabular-nums"
              />
              {calculatedNewBirthInfo && (
                <p className="text-xs font-semibold text-[#9A3412] tabular-nums">
                  Tuổi thật tính đến hôm nay: {calculatedNewBirthInfo.ageLabel}
                </p>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label
                  htmlFor="hp-pet-age"
                  className="text-sm font-bold text-[#102A28] block mb-1"
                >
                  Tuổi (năm)
                </label>
                <input
                  id="hp-pet-age"
                  type="text"
                  inputMode="decimal"
                  value={newAgeYears}
                  onChange={(e) => {
                    const clean = e.target.value.replace(',', '.').replace(/[^0-9.]/g, '');
                    if (clean.split('.').length <= 2) {
                      setNewAgeYears(clean);
                      if (newBirthDate) setNewBirthDate('');
                    }
                  }}
                  placeholder="VD: 0.5 hoặc 2"
                  className="w-full px-3 py-2.5 rounded border border-[#CFECE6] text-sm sm:text-base tabular-nums"
                />
              </div>
              <div>
                <label
                  htmlFor="hp-pet-weight"
                  className="text-sm font-bold text-[#102A28] block mb-1"
                >
                  Cân nặng (kg)
                </label>
                <input
                  id="hp-pet-weight"
                  type="text"
                  inputMode="decimal"
                  value={newWeightKg}
                  onChange={(e) => {
                    const clean = e.target.value.replace(',', '.').replace(/[^0-9.]/g, '');
                    if (clean.split('.').length <= 2) setNewWeightKg(clean);
                  }}
                  placeholder="VD: 4.0"
                  className="w-full px-3 py-2.5 rounded border border-[#CFECE6] text-sm sm:text-base tabular-nums"
                />
              </div>
              <div>
                <label
                  htmlFor="hp-pet-height"
                  className="text-sm font-bold text-[#102A28] block mb-1"
                >
                  Chiều cao (cm)
                </label>
                <input
                  id="hp-pet-height"
                  type="text"
                  inputMode="numeric"
                  value={newHeightCm}
                  onChange={(e) => setNewHeightCm(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="VD: 25"
                  className="w-full px-3 py-2.5 rounded border border-[#CFECE6] text-sm sm:text-base tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="text-sm font-bold text-[#102A28] block mb-1">
                Lưu ý sức khỏe / Bệnh sử
              </label>
              <textarea
                rows={2}
                value={newMedicalNotes}
                onChange={(e) => setNewMedicalNotes(e.target.value)}
                placeholder="VD: Dị ứng hải sản, nhát người lạ..."
                className="w-full px-3.5 py-2.5 rounded border border-[#CFECE6] text-sm sm:text-base"
              />
            </div>

            <button
              type="submit"
              disabled={savingPet}
              className="w-full py-3 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm sm:text-base font-semibold cursor-pointer disabled:opacity-60 transition-colors"
            >
              {savingPet ? 'Đang lưu hồ sơ...' : 'Tạo hồ sơ bé'}
            </button>
          </form>
        </div>
      )}

      {/* Add Reminder Modal */}
      {showAddReminder && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreateReminder}
            className="bg-white rounded-md border border-[#CFECE6] max-w-md w-full p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-bold text-[#102A28]">
                Thêm nhắc lịch cho {activePet.name}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddReminder(false)}
                aria-label="Đóng"
                className="p-2 rounded-xl hover:bg-[#E6F8F4] text-[#4E6B68] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="text-sm font-bold text-[#102A28] block mb-1">Nội dung nhắc lịch</label>
              <input
                type="text"
                required
                value={remTitle}
                onChange={(e) => setRemTitle(e.target.value)}
                placeholder="VD: Tiêm nhắc lại mũi dại, Tái khám..."
                className="w-full px-3.5 py-2.5 rounded border border-[#CFECE6] text-sm sm:text-base"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-bold text-[#102A28] block mb-1">Phân loại</label>
                <select
                  value={remCategory}
                  onChange={(e) => setRemCategory(e.target.value as PetReminder['category'])}
                  className="w-full px-3.5 py-2.5 rounded border border-[#CFECE6] text-sm sm:text-base bg-white"
                >
                  <option value="vaccine">Tiêm phòng</option>
                  <option value="deworm">Tẩy giun</option>
                  <option value="checkup">Tái khám</option>
                </select>
              </div>
              <div>
                <label className="text-sm font-bold text-[#102A28] block mb-1">Ngày đến hạn</label>
                <input
                  type="date"
                  required
                  value={remDueDate}
                  min={getTodayIso()}
                  onChange={(e) => setRemDueDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded border border-[#CFECE6] text-sm sm:text-base tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="text-sm font-bold text-[#102A28] block mb-1">Ghi chú thêm</label>
              <input
                type="text"
                value={remNote}
                onChange={(e) => setRemNote(e.target.value)}
                placeholder="Nhắc nhở chuẩn bị trước khi tiêm..."
                className="w-full px-3.5 py-2.5 rounded border border-[#CFECE6] text-sm sm:text-base"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm sm:text-base font-semibold cursor-pointer transition-colors"
            >
              Lưu lịch nhắc
            </button>
          </form>
        </div>
      )}
    </section>
  );
};
