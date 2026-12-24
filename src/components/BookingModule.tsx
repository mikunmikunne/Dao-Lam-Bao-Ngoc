import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Flame,
  Globe,
  Info,
  Lock,
  LogIn,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  Star,
  UserCheck,
  X,
} from 'lucide-react';
import { VetServiceAnimatedIcon } from './VetServiceAnimatedIcon';
import {
  BookingQuickSearch,
  BookingRecord,
  CustomerAccount,
  PetProfile,
  ServiceProvider,
  TimeSlot,
  VaccineAgeStageId,
  VetServiceCategory,
} from '../types/petCare';
import {
  getTreatmentTierForTime,
  TREATMENT_HOUR_TIERS,
  VACCINE_AGE_STAGES,
  VACCINE_OPTIONS,
} from '../data/petCareData';
import {
  formatDateVi,
  formatVnd,
  getVietnamNowInfo,
  isSlotPassedInVietnam,
} from '../utils/formatters';
import { PetAvatar, ProviderAvatar } from './PetAvatar';
import { ProviderRunwayLookbook } from './ProviderRunwayLookbook';

interface BookingModuleProps {
  customer?: CustomerAccount | null;
  providers: ServiceProvider[];
  pets: PetProfile[];
  activePetId: string;
  bookings: BookingRecord[];
  emergencyMode: boolean;
  onToggleEmergencyMode: (value: boolean) => void;
  prefilledSymptom: string;
  onClearPrefilledSymptom: () => void;
  onCreateBooking: (
    booking: Omit<BookingRecord, 'id' | 'createdAt'>,
  ) => Promise<BookingRecord> | BookingRecord;
  onCancelBooking?: (bookingId: string) => Promise<void> | void;
  onCancelAllBookings?: (bookingIds: string[]) => Promise<void> | void;
  openHistoryKey?: number;
  bookingPreset?: (BookingQuickSearch & { key: number }) | null;
  onOpenAuthOrPets?: () => void;
  onShowToast: (msg: string, tone?: 'success' | 'info' | 'urgent') => void;
}

export const BookingModule: React.FC<BookingModuleProps> = ({
  customer,
  providers,
  pets,
  activePetId,
  bookings,
  emergencyMode,
  onToggleEmergencyMode,
  prefilledSymptom,
  onClearPrefilledSymptom,
  onCreateBooking,
  onCancelBooking,
  onCancelAllBookings,
  openHistoryKey,
  bookingPreset,
  onOpenAuthOrPets,
  onShowToast,
}) => {
  const [vnNow, setVnNow] = useState(() => getVietnamNowInfo());
  useEffect(() => {
    const timer = window.setInterval(() => {
      setVnNow(getVietnamNowInfo());
    }, 30000);
    return () => window.clearInterval(timer);
  }, []);

  const [roleTab, setRoleTab] = useState<'vet' | 'sitter'>('vet');
  const [vetCategory, setVetCategory] = useState<VetServiceCategory>(
    emergencyMode ? 'treatment' : 'vaccine',
  );
  const [vaccineSpeciesFilter, setVaccineSpeciesFilter] = useState<'all' | 'cat' | 'dog'>('all');
  const [selectedAgeStage, setSelectedAgeStage] = useState<VaccineAgeStageId>('3_4_months');
  const [selectedVaccineId, setSelectedVaccineId] = useState<string>(VACCINE_OPTIONS[2].id);
  const [treatmentDurationHours, setTreatmentDurationHours] = useState<number>(1);

  const [viewMode, setViewMode] = useState<'browse' | 'history'>('browse');
  const [historyFilter, setHistoryFilter] = useState<'all' | 'active' | 'closed'>('all');
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [confirmCancelAll, setConfirmCancelAll] = useState<boolean>(false);
  const [cancellingAll, setCancellingAll] = useState<boolean>(false);

  useEffect(() => {
    if (openHistoryKey && openHistoryKey > 0) {
      setViewMode('history');
    }
  }, [openHistoryKey]);

  const [browseDate, setBrowseDate] = useState<string>(() => getVietnamNowInfo().todayIso);
  const [districtFilter, setDistrictFilter] = useState<string>('Tất cả');
  const [timePeriodFilter, setTimePeriodFilter] = useState<string>('');
  const [preferredVetService, setPreferredVetService] = useState<string>('Khám chữa bệnh tổng quát tại nhà');
  const [profileModalProvider, setProfileModalProvider] = useState<ServiceProvider | null>(null);
  const [specialistViewMode, setSpecialistViewMode] = useState<'runway' | 'grid'>('runway');

  // Booking wizard / drawer state
  const [bookingProvider, setBookingProvider] = useState<ServiceProvider | null>(null);
  const vaccineBookingSectionRef = useRef<HTMLDivElement | null>(null);
  const [modalVetCategory, setModalVetCategory] = useState<VetServiceCategory>('treatment');
  const [modalAgeStage, setModalAgeStage] = useState<VaccineAgeStageId>('3_4_months');
  const [modalVaccineId, setModalVaccineId] = useState<string>(VACCINE_OPTIONS[2].id);
  const [modalDurationHours, setModalDurationHours] = useState<number>(1);
  const [selectedSlot, setSelectedSlot] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>(() => getVietnamNowInfo().todayIso);
  const [bookedSlotNotice, setBookedSlotNotice] = useState<{
    provider: ServiceProvider;
    attemptedTime: string;
    nextAvailableSlot?: string;
    alternative247Provider?: ServiceProvider;
  } | null>(null);

  // Pet selection for booking (saved pet or new pet)
  const hasRealPets = pets.some((p) => !p.isExample);
  const [useSavedPet, setUseSavedPet] = useState<boolean>(hasRealPets);
  const [selectedPetId, setSelectedPetId] = useState<string>(activePetId);
  const [customPetName, setCustomPetName] = useState<string>('');
  const [customPetBreed, setCustomPetBreed] = useState<string>('Mèo ta · 2 tuổi · 3.5kg');

  useEffect(() => {
    setSelectedPetId(activePetId);
  }, [activePetId]);

  useEffect(() => {
    if (hasRealPets) {
      setUseSavedPet(true);
    }
  }, [hasRealPets]);

  useEffect(() => {
    if (emergencyMode) {
      setRoleTab('vet');
      setVetCategory('treatment');
    }
  }, [emergencyMode]);

  const [serviceType, setServiceType] = useState<string>(
    emergencyMode ? 'Cấp cứu Khẩn cấp 24/7 tại nhà' : 'Khám chữa bệnh tổng quát tại nhà',
  );
  const [address, setAddress] = useState<string>('Ký túc xá / Chung cư Bình Thạnh, TP.HCM');
  const [phone, setPhone] = useState<string>(customer?.phone || '0908 456 789');
  const [symptomNote, setSymptomNote] = useState<string>(prefilledSymptom || '');
  const [confirmedBooking, setConfirmedBooking] = useState<BookingRecord | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (customer?.phone) {
      setPhone(customer.phone);
    }
  }, [customer?.phone]);

  useEffect(() => {
    if (!bookingPreset) return;
    setViewMode('browse');
    setDistrictFilter(bookingPreset.district || 'Tất cả');
    setTimePeriodFilter(bookingPreset.timePeriod || '');

    if (bookingPreset.district && bookingPreset.district !== 'Tất cả') {
      setAddress(`${bookingPreset.district}, TP.HCM`);
    }

    if (bookingPreset.need === 'sitter_care') {
      setRoleTab('sitter');
      setServiceType('Chăm sóc & cho ăn tại nhà (60 phút)');
    } else if (bookingPreset.need === 'vet_vaccine') {
      setRoleTab('vet');
      setVetCategory('vaccine');
      setPreferredVetService('Tiêm phòng / Sổ giun tại nhà');
      setServiceType('Tiêm phòng / Sổ giun tại nhà');
    } else {
      setRoleTab('vet');
      setVetCategory('treatment');
      const vetService =
        bookingPreset.need === 'vet_emergency' || bookingPreset.timePeriod === 'Đêm 24/7'
          ? 'Cấp cứu Khẩn cấp 24/7 tại nhà'
          : 'Khám chữa bệnh tổng quát tại nhà';
      setPreferredVetService(vetService);
      setServiceType(vetService);
    }
  }, [bookingPreset]);

  const filteredVaccines = useMemo(() => {
    return VACCINE_OPTIONS.filter(
      (opt) => vaccineSpeciesFilter === 'all' || opt.species === 'both' || opt.species === vaccineSpeciesFilter,
    );
  }, [vaccineSpeciesFilter]);

  useEffect(() => {
    if (!filteredVaccines.some((v) => v.id === selectedVaccineId) && filteredVaccines.length > 0) {
      setSelectedVaccineId(filteredVaccines[0].id);
    }
  }, [filteredVaccines, selectedVaccineId]);

  const selectedAgeStageObj =
    VACCINE_AGE_STAGES.find((a) => a.id === selectedAgeStage) || VACCINE_AGE_STAGES[0];
  const selectedVaccine =
    VACCINE_OPTIONS.find((v) => v.id === selectedVaccineId) || VACCINE_OPTIONS[0];

  const activeBrowseTreatmentTier = useMemo(() => {
    if (emergencyMode || timePeriodFilter === 'Đêm 24/7') return TREATMENT_HOUR_TIERS[2];
    if (timePeriodFilter === 'Tối') return TREATMENT_HOUR_TIERS[1];
    return TREATMENT_HOUR_TIERS[0];
  }, [emergencyMode, timePeriodFilter]);

  const activeBookings = useMemo(
    () =>
      bookings.filter(
        (b) => b.status === 'Bác sĩ đang chuẩn bị di chuyển' || b.status === 'Đã xác nhận',
      ),
    [bookings],
  );

  const filteredHistoryBookings = useMemo(() => {
    if (historyFilter === 'active') return activeBookings;
    if (historyFilter === 'closed') {
      return bookings.filter(
        (b) => b.status === 'Đã hoàn thành' || b.status === 'Đã hủy',
      );
    }
    return bookings;
  }, [bookings, activeBookings, historyFilter]);

  const filteredProviders = useMemo(() => {
    const list = providers.filter((p) => {
      if (p.role !== roleTab) return false;
      if (roleTab === 'vet') {
        const caps = p.vetCapabilities || ['vaccine', 'treatment'];
        if (!caps.includes(vetCategory)) return false;
      }
      if (emergencyMode && !p.is247) return false;
      if (districtFilter !== 'Tất cả' && !p.districts.includes(districtFilter)) return false;
      if (
        timePeriodFilter &&
        !p.slots.some(
          (s) =>
            s.period === timePeriodFilter &&
            !s.isBooked &&
            !isSlotPassedInVietnam(s.time, browseDate, vnNow),
        )
      ) {
        return false;
      }
      return true;
    });

    if (roleTab === 'vet') {
      return [...list].sort((a, b) => {
        const aPrimary = (a.vetCapabilities?.[0] || 'treatment') === vetCategory ? 0 : 1;
        const bPrimary = (b.vetCapabilities?.[0] || 'treatment') === vetCategory ? 0 : 1;
        return aPrimary - bPrimary;
      });
    }
    return list;
  }, [providers, roleTab, vetCategory, emergencyMode, districtFilter, timePeriodFilter, browseDate, vnNow]);

  const selectedPet = pets.find((p) => p.id === selectedPetId) || pets[0];

  const openBookingFor = (
    provider: ServiceProvider,
    preSlot?: string,
    overrides?: {
      vetCategory?: VetServiceCategory;
      vaccineId?: string;
    },
  ) => {
    const nowVn = getVietnamNowInfo();
    setVnNow(nowVn);
    let targetDate = browseDate < nowVn.todayIso ? nowVn.todayIso : browseDate;

    const hasOpenToday = provider.slots.some(
      (s) => !s.isBooked && !isSlotPassedInVietnam(s.time, targetDate, nowVn),
    );
    if (!preSlot && !hasOpenToday && targetDate === nowVn.todayIso) {
      targetDate = nowVn.tomorrowIso;
      onShowToast(
        'Các khung giờ hôm nay theo giờ Việt Nam đã qua — đã chuyển sang ngày mai để bạn đặt lịch.',
        'info',
      );
    }

    setSelectedDate(targetDate);
    setBookingProvider(provider);
    setBookedSlotNotice(null);

    const isFreeOnDate = (s: TimeSlot) =>
      !s.isBooked && !isSlotPassedInVietnam(s.time, targetDate, nowVn);

    const matchingPeriodSlot = timePeriodFilter
      ? provider.slots.find((s) => s.period === timePeriodFilter && isFreeOnDate(s))?.time
      : undefined;
    const firstFree =
      (preSlot && !isSlotPassedInVietnam(preSlot, targetDate, nowVn) ? preSlot : undefined) ||
      matchingPeriodSlot ||
      provider.slots.find(isFreeOnDate)?.time ||
      '';
    setSelectedSlot(firstFree);

    const baseCategory = overrides?.vetCategory ?? vetCategory;
    const effectiveVetCategory: VetServiceCategory =
      provider.role === 'vet' &&
      provider.vetCapabilities &&
      !provider.vetCapabilities.includes(baseCategory)
        ? provider.vetCapabilities[0]
        : baseCategory;

    setModalVetCategory(effectiveVetCategory);
    setModalAgeStage(selectedAgeStage);
    setModalVaccineId(overrides?.vaccineId ?? selectedVaccineId);
    setModalDurationHours(treatmentDurationHours);

    setServiceType(
      provider.role === 'sitter'
        ? 'Chăm sóc & cho ăn tại nhà (60 phút)'
        : emergencyMode
          ? 'Cấp cứu Khẩn cấp 24/7 tại nhà'
          : effectiveVetCategory === 'vaccine'
            ? 'Tiêm phòng / Sổ giun tại nhà'
            : preferredVetService,
    );
    if (prefilledSymptom) {
      setSymptomNote(prefilledSymptom);
    } else if (selectedPet?.medicalNotes) {
      setSymptomNote(selectedPet.medicalNotes);
    }
    setConfirmedBooking(null);
  };

  const vaccineCapableVets = useMemo(
    () =>
      providers.filter(
        (p) =>
          p.role === 'vet' &&
          (!p.vetCapabilities || p.vetCapabilities.includes('vaccine')),
      ),
    [providers],
  );

  const handleSelectVaccineAndBook = (opt: (typeof VACCINE_OPTIONS)[number]) => {
    setSelectedVaccineId(opt.id);
    setRoleTab('vet');
    setVetCategory('vaccine');
    if (emergencyMode) {
      onToggleEmergencyMode(false);
    }

    const bestProvider =
      filteredProviders.find(
        (p) =>
          p.role === 'vet' &&
          (!p.vetCapabilities || p.vetCapabilities.includes('vaccine')),
      ) || vaccineCapableVets[0];

    window.setTimeout(() => {
      vaccineBookingSectionRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }, 40);

    if (bestProvider) {
      openBookingFor(bestProvider, undefined, {
        vetCategory: 'vaccine',
        vaccineId: opt.id,
      });
    }
  };

  const handleSlotClick = (provider: ServiceProvider, slot: TimeSlot, inBookingModal = false) => {
    const activeDate = inBookingModal ? selectedDate : browseDate;
    const isPast = isSlotPassedInVietnam(slot.time, activeDate, vnNow);
    if (isPast) {
      onShowToast(
        `Khung giờ ${slot.time} ngày ${formatDateVi(activeDate)} đã qua theo giờ Việt Nam (${vnNow.currentTimeLabel}). Vui lòng chọn khung giờ sau hoặc chuyển sang ngày mai.`,
        'info',
      );
      return;
    }

    if (!slot.isBooked) {
      setBookedSlotNotice(null);
      if (inBookingModal) {
        setSelectedSlot(slot.time);
      } else {
        setProfileModalProvider(null);
        openBookingFor(provider, slot.time);
      }
      return;
    }

    // Exception Flow: Slot is already booked! Suggest next free future slot OR another 24/7 provider free at that time
    const nextFree = provider.slots.find(
      (s) => !s.isBooked && s.time !== slot.time && !isSlotPassedInVietnam(s.time, activeDate, vnNow),
    )?.time;
    const alt247 = providers.find(
      (other) =>
        other.id !== provider.id &&
        other.role === provider.role &&
        other.is247 &&
        other.slots.some(
          (s) => s.time === slot.time && !s.isBooked && !isSlotPassedInVietnam(s.time, activeDate, vnNow),
        ),
    );
    setBookedSlotNotice({
      provider,
      attemptedTime: slot.time,
      nextAvailableSlot: nextFree,
      alternative247Provider: alt247,
    });
  };

  const modalAgeStageObj =
    VACCINE_AGE_STAGES.find((a) => a.id === modalAgeStage) || VACCINE_AGE_STAGES[0];
  const modalVaccine =
    VACCINE_OPTIONS.find((v) => v.id === modalVaccineId) || VACCINE_OPTIONS[0];
  const modalTreatmentTier = getTreatmentTierForTime(selectedSlot || '09:00');
  const modalHourlyRateVnd = bookingProvider
    ? bookingProvider.priceVnd + modalTreatmentTier.surchargeVnd
    : 0;

  const modalCalculatedPriceVnd = useMemo(() => {
    if (!bookingProvider) return 0;
    if (bookingProvider.role === 'sitter') return bookingProvider.priceVnd;
    if (modalVetCategory === 'vaccine') {
      return modalVaccine.priceVnd;
    }
    return Math.round(modalHourlyRateVnd * modalDurationHours);
  }, [
    bookingProvider,
    modalVetCategory,
    modalVaccine.priceVnd,
    modalHourlyRateVnd,
    modalDurationHours,
  ]);

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingProvider || isSubmitting) return;
    if (!customer) {
      onShowToast('Vui lòng đăng nhập để xác nhận đặt lịch!', 'info');
      onOpenAuthOrPets?.();
      return;
    }
    const latestVn = getVietnamNowInfo();
    if (!selectedSlot || isSlotPassedInVietnam(selectedSlot, selectedDate, latestVn)) {
      onShowToast(
        'Khung giờ đã chọn vừa qua theo giờ Việt Nam. Vui lòng chọn giờ khác hoặc ngày mai.',
        'urgent',
      );
      return;
    }
    if (address.trim().length < 3 || phone.trim().length < 6) {
      onShowToast('Vui lòng nhập đầy đủ địa chỉ và số điện thoại hợp lệ.', 'urgent');
      return;
    }
    if (!useSavedPet && !customPetName.trim()) {
      onShowToast('Vui lòng nhập tên thú cưng cần chăm sóc.', 'urgent');
      return;
    }

    setIsSubmitting(true);
    try {
      const petName = useSavedPet ? selectedPet.name : customPetName.trim();
      const petSummary = useSavedPet
        ? `${selectedPet.breed} · ${selectedPet.ageLabel} · ${selectedPet.weightKg}kg`
        : customPetBreed.trim() || 'Thú cưng tại nhà';

      const finalServiceType =
        bookingProvider.role === 'sitter'
          ? serviceType
          : modalVetCategory === 'vaccine'
            ? `Tiêm/Sổ giun (${modalAgeStageObj.label}): ${modalVaccine.name}`.slice(0, 120)
            : `${serviceType} (${modalDurationHours}h · ${modalTreatmentTier.shortLabel})`.slice(
                0,
                120,
              );

      const created = await onCreateBooking({
        providerId: bookingProvider.id,
        providerName: bookingProvider.name,
        providerRole: bookingProvider.role,
        serviceType: finalServiceType,
        isEmergency: emergencyMode,
        petId: useSavedPet ? selectedPet.id : 'custom',
        petName,
        petSummary,
        date: selectedDate,
        timeSlot: selectedSlot,
        address: address.trim(),
        phone: phone.trim(),
        symptomNote: symptomNote.trim() || 'Kiểm tra sức khỏe định kỳ',
        priceVnd: modalCalculatedPriceVnd,
        status:
          bookingProvider.role === 'vet'
            ? 'Bác sĩ đang chuẩn bị di chuyển'
            : 'Đã xác nhận',
        etaText: emergencyMode
          ? bookingProvider.etaMinutes
          : `${selectedSlot} ngày ${formatDateVi(selectedDate)}`,
      });

      setConfirmedBooking(created);
      setBookingProvider(null);
      onClearPrefilledSymptom();
      onShowToast(`Đã đặt lịch thành công (${created.id})!`, 'success');
    } catch (err) {
      if (err instanceof Error && err.message === 'AUTH_REQUIRED') {
        return;
      }
      onShowToast('Không thể lưu lịch hẹn lúc này, vui lòng thử lại.', 'urgent');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="max-w-7xl mx-auto px-3 sm:px-6 pt-4 sm:pt-6 pb-24">
      {/* Header & Prominent Top View Toggle */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 sm:gap-4 mb-4 sm:mb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#102A28] tracking-tight text-balance leading-[1.2]">
            Đặt Bác sĩ &amp; Người trông giữ tại nhà
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          {viewMode === 'history' && (
            <button
              type="button"
              onClick={() => setViewMode('browse')}
              className="px-3 py-1.5 sm:px-4 sm:py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap cursor-pointer border bg-white border-[#CFECE6] text-[#102A28] hover:border-[#0F766E]"
            >
              Quay lại đặt lịch
            </button>
          )}

          <button
            type="button"
            onClick={() => setViewMode('history')}
            className={`px-3 py-1.5 sm:px-4 sm:py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap cursor-pointer tabular-nums border-2 inline-flex items-center gap-1.5 sm:gap-2 ${
              viewMode === 'history'
                ? 'bg-[#C2410C] border-[#C2410C] text-white shadow-md shadow-orange-900/15'
                : 'bg-[#FFF7ED] border-[#EA580C] text-[#9A3412] hover:bg-[#FFEDD5] shadow-sm shadow-orange-900/10'
            }`}
          >
            <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span>Xem lại lịch đã đặt</span>
            <span
              className={`px-1.5 py-0.5 sm:px-2 rounded-full text-[11px] sm:text-xs font-extrabold ${
                viewMode === 'history'
                  ? 'bg-white text-[#C2410C]'
                  : 'bg-[#C2410C] text-white'
              }`}
            >
              {bookings.length}
            </span>
          </button>
        </div>
      </div>

      {/* Prominent Active Booking Quick Strip when browsing */}
      {viewMode === 'browse' && activeBookings.length > 0 && (
        <div className="mb-5 rounded-md border-2 border-[#FED7AA] bg-gradient-to-r from-[#FFF7ED] via-white to-[#FFEDD5] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm shadow-orange-900/5">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-10 h-10 rounded bg-[#C2410C] text-white flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm sm:text-base font-bold text-[#9A3412]">
                Bạn có {activeBookings.length} lịch hẹn đang hoạt động ({activeBookings[0].id})
              </p>
              <p className="text-xs sm:text-sm text-[#7C2D12]">
                {activeBookings[0].providerName} · {formatDateVi(activeBookings[0].date)} lúc{' '}
                {activeBookings[0].timeSlot} · {activeBookings[0].status}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setViewMode('history')}
            className="px-4 py-2 rounded-xl bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs sm:text-sm font-bold shrink-0 cursor-pointer whitespace-nowrap transition-colors"
          >
            Xem lại / Hủy lịch hẹn
          </button>
        </div>
      )}

      {/* Confirmed Booking Receipt Banner */}
      {confirmedBooking && viewMode === 'browse' && (
        <div className="mb-5 bg-white rounded-md border-2 border-[#A7F3D0] p-5 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-md bg-[#ECFDF5] text-[#047857] flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs sm:text-sm font-bold text-[#047857] tabular-nums">
                  {confirmedBooking.id} · {confirmedBooking.status} · {confirmedBooking.etaText}
                </p>
                <h2 className="font-display text-lg sm:text-xl font-bold text-[#102A28] mt-0.5">
                  Đặt lịch thành công cùng {confirmedBooking.providerName}
                </h2>
                <p className="text-sm text-[#4E6B68] mt-0.5">
                  Bé <strong className="text-[#102A28]">{confirmedBooking.petName}</strong> · Tổng phí:{' '}
                  <strong className="text-[#0F766E] tabular-nums">
                    {formatVnd(confirmedBooking.priceVnd)}
                  </strong>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setViewMode('history')}
                className="px-4 py-2.5 rounded-xl bg-[#C2410C] hover:bg-[#9A3412] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                Theo dõi / Hủy lịch
              </button>
              <button
                type="button"
                onClick={() => setConfirmedBooking(null)}
                aria-label="Đóng thông báo"
                className="p-2.5 rounded-xl border border-[#CFECE6] text-[#4E6B68] hover:text-[#102A28] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {viewMode === 'history' ? (
        <div className="space-y-4">
          <div className="bg-[#FFF7ED] rounded-md border-2 border-[#FED7AA] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#9A3412]">
                Theo dõi, xem lại &amp; hủy lịch hẹn đã đặt
              </h2>
              <p className="text-xs sm:text-sm text-[#7C2D12] mt-0.5">
                Kiểm tra tiến độ bác sĩ di chuyển, chi tiết khung giờ và hủy lịch nếu thay đổi kế hoạch.
              </p>
            </div>
            {customer && bookings.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
                <div className="flex items-center gap-1.5 p-1 bg-white rounded border border-[#FED7AA]">
                  {(
                    [
                      { id: 'all', label: `Tất cả (${bookings.length})` },
                      { id: 'active', label: `Đang đặt (${activeBookings.length})` },
                      {
                        id: 'closed',
                        label: `Đã hủy / Xong (${bookings.length - activeBookings.length})`,
                      },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setHistoryFilter(tab.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors whitespace-nowrap ${
                        historyFilter === tab.id
                          ? 'bg-[#C2410C] text-white'
                          : 'text-[#7C2D12] hover:bg-[#FFF7ED]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {activeBookings.length > 0 && !confirmCancelAll && (
                  <button
                    type="button"
                    onClick={() => setConfirmCancelAll(true)}
                    className="px-3.5 py-2 rounded-xl border border-[#FFD6D9] bg-[#FFF5F5] hover:bg-[#C81E2B] text-[#C81E2B] hover:text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Hủy tất cả lịch hẹn ({activeBookings.length})
                  </button>
                )}
              </div>
            )}
          </div>

          {customer && activeBookings.length > 0 && confirmCancelAll && (
            <div className="rounded-md border-2 border-[#FECDD3] bg-[#FFF5F5] p-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-bold text-[#991B1B]">
                Bạn có chắc muốn hủy tất cả {activeBookings.length} lịch hẹn đang đặt không?
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmCancelAll(false)}
                  disabled={cancellingAll}
                  className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-[#102A28] cursor-pointer"
                >
                  Giữ lại
                </button>
                <button
                  type="button"
                  disabled={cancellingAll}
                  onClick={async () => {
                    setCancellingAll(true);
                    try {
                      await onCancelAllBookings?.(activeBookings.map((b) => b.id));
                    } finally {
                      setCancellingAll(false);
                      setConfirmCancelAll(false);
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-[#C81E2B] hover:bg-[#A81622] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {cancellingAll ? 'Đang hủy tất cả...' : 'Xác nhận hủy tất cả'}
                </button>
              </div>
            </div>
          )}

          {!customer ? (
            <div className="bg-white rounded-md border border-[#CFECE6] p-10 text-center space-y-3">
              <div className="w-12 h-12 rounded-md bg-[#FFF7ED] text-[#C2410C] flex items-center justify-center mx-auto">
                <Lock className="w-6 h-6" />
              </div>
              <p className="font-display text-xl font-bold text-[#102A28]">
                Đăng nhập để theo dõi hoặc hủy lịch hẹn của bạn
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                {onOpenAuthOrPets && (
                  <button
                    type="button"
                    onClick={onOpenAuthOrPets}
                    className="px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>Đăng ký / Đăng nhập</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setViewMode('browse')}
                  className="px-5 py-2.5 rounded-xl border border-[#CFECE6] hover:border-[#0F766E] text-sm font-semibold text-[#102A28] cursor-pointer"
                >
                  Quay lại chọn chuyên gia
                </button>
              </div>
            </div>
          ) : filteredHistoryBookings.length === 0 ? (
            <div className="bg-white rounded-md border border-[#CFECE6] p-10 text-center">
              <p className="font-display text-xl font-bold text-[#102A28]">
                {bookings.length === 0
                  ? 'Bạn chưa có lịch hẹn nào'
                  : 'Không có lịch hẹn nào trong mục này'}
              </p>
              <p className="text-sm text-[#4E6B68] mt-1">
                Chọn bác sĩ thú y hoặc người trông giữ để đặt lịch tận nhà cho bé.
              </p>
              <button
                type="button"
                onClick={() => setViewMode('browse')}
                className="mt-4 px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold cursor-pointer transition-colors"
              >
                Chọn chuyên gia ngay
              </button>
            </div>
          ) : (
            filteredHistoryBookings.map((b) => {
              const isCancelled = b.status === 'Đã hủy';
              const isCompleted = b.status === 'Đã hoàn thành';
              const isActive = !isCancelled && !isCompleted;
              const stepIndex = isCompleted ? 3 : b.status === 'Bác sĩ đang chuẩn bị di chuyển' ? 2 : 1;

              return (
                <div
                  key={b.id}
                  className={`rounded-md border-2 p-5 sm:p-6 space-y-4 transition-colors ${
                    isCancelled
                      ? 'bg-slate-50/90 border-slate-200'
                      : 'bg-white border-[#FED7AA] shadow-sm shadow-orange-900/5'
                  }`}
                >
                  {/* Top Summary Header */}
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
                        <span className="font-extrabold text-[#102A28] tabular-nums bg-[#F4FBF9] border border-[#CFECE6] px-2.5 py-0.5 rounded">
                          {b.id}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded font-bold ${
                            isCancelled
                              ? 'bg-slate-200 text-slate-700'
                              : isCompleted
                                ? 'bg-[#ECFDF5] text-[#047857]'
                                : b.isEmergency
                                  ? 'bg-[#FFF0F1] text-[#C81E2B]'
                                  : 'bg-[#FFF7ED] text-[#C2410C]'
                          }`}
                        >
                          {b.status}
                        </span>
                        {b.isEmergency && !isCancelled && (
                          <span className="text-xs font-bold text-[#C81E2B]">· Khẩn cấp 24/7</span>
                        )}
                      </div>

                      <h3 className="font-display text-xl font-bold text-[#102A28] pt-1">
                        {b.providerName} — {b.serviceType}
                      </h3>
                    </div>

                    <div className="text-left md:text-right shrink-0">
                      <p
                        className={`font-display text-2xl font-bold tabular-nums ${
                          isCancelled ? 'text-slate-500 line-through' : 'text-[#C2410C]'
                        }`}
                      >
                        {formatVnd(b.priceVnd)}
                      </p>
                      <p className="text-xs text-[#4E6B68] tabular-nums">Đặt lúc {b.createdAt}</p>
                    </div>
                  </div>

                  {/* Tracking Progress Bar (Active/Completed) */}
                  {!isCancelled && (
                    <div className="grid grid-cols-3 gap-2 p-3 rounded-md bg-[#FFF7ED]/70 border border-[#FED7AA] text-xs font-semibold">
                      {[
                        { num: 1, label: 'Đã tiếp nhận lịch' },
                        { num: 2, label: 'Chuyên gia đang chuẩn bị' },
                        { num: 3, label: 'Hoàn tất chăm sóc' },
                      ].map((step) => {
                        const reached = stepIndex >= step.num;
                        return (
                          <div key={step.num} className="flex items-center gap-2">
                            <span
                              className={`w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                                reached
                                  ? 'bg-[#C2410C] text-white'
                                  : 'bg-white border border-[#FED7AA] text-[#9A3412]'
                              }`}
                            >
                              {step.num}
                            </span>
                            <span className={reached ? 'text-[#9A3412]' : 'text-[#4E6B68]'}>
                              {step.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Detailed Information Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm text-[#4E6B68] bg-[#F8FCFB] rounded-md border border-[#E2F4EF] p-3.5">
                    <div>
                      <span className="text-xs font-semibold text-[#4E6B68] block">Ngày &amp; Khung giờ</span>
                      <span className="font-bold text-[#102A28] tabular-nums">
                        {formatDateVi(b.date)} · {b.timeSlot}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs font-semibold text-[#4E6B68] block">Thú cưng</span>
                      <span className="font-bold text-[#102A28]">
                        Bé {b.petName} ({b.petSummary})
                      </span>
                    </div>
                    <div>
                      <span className="text-xs font-semibold text-[#4E6B68] block">Liên hệ &amp; Địa chỉ</span>
                      <span className="font-medium text-[#102A28]">
                        {b.phone} · {b.address}
                      </span>
                    </div>
                  </div>

                  <p className="text-sm text-[#4E6B68]">
                    <strong className="text-[#102A28]">Ghi chú tình trạng:</strong> {b.symptomNote}
                  </p>

                  {/* Cancel Booking Action Footer */}
                  {isActive && (
                    <div className="pt-3 border-t border-[#E2F4EF] flex flex-wrap items-center justify-between gap-3">
                      <span className="text-xs sm:text-sm text-[#4E6B68]">
                        Dự kiến có mặt: <strong className="text-[#102A28]">{b.etaText}</strong>
                      </span>

                      {confirmCancelId === b.id ? (
                        <div className="flex flex-wrap items-center gap-2 bg-[#FFF5F5] border border-[#FFD6D9] px-3 py-2 rounded">
                          <span className="text-xs sm:text-sm font-semibold text-[#991B1B]">
                            Xác nhận hủy lịch {b.id}?
                          </span>
                          <button
                            type="button"
                            onClick={() => setConfirmCancelId(null)}
                            disabled={cancellingId === b.id}
                            className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-bold text-[#102A28] cursor-pointer"
                          >
                            Giữ lịch
                          </button>
                          <button
                            type="button"
                            disabled={cancellingId === b.id}
                            onClick={async () => {
                              setCancellingId(b.id);
                              try {
                                await onCancelBooking?.(b.id);
                              } finally {
                                setCancellingId(null);
                                setConfirmCancelId(null);
                              }
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#C81E2B] hover:bg-[#A81622] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                          >
                            {cancellingId === b.id ? 'Đang hủy...' : 'Xác nhận hủy'}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmCancelId(b.id)}
                          className="px-4 py-2 rounded-xl border border-[#FFD6D9] bg-[#FFF5F5] hover:bg-[#C81E2B] text-[#C81E2B] hover:text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Hủy lịch hẹn
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      ) : (
        <>
          {/* 1. Primary Category Selector placed at the very TOP: Vaccination vs. Medical Exam */}
          {roleTab === 'vet' && (
            <div className="mb-3 sm:mb-4 grid grid-cols-2 gap-2 sm:gap-4">
              <button
                type="button"
                onClick={() => {
                  setVetCategory('vaccine');
                  if (emergencyMode) onToggleEmergencyMode(false);
                }}
                className={`group/cat relative overflow-hidden text-left rounded-xl border-2 p-2.5 sm:p-5 transition-all duration-200 cursor-pointer flex flex-col sm:flex-row items-start sm:items-center gap-1.5 sm:gap-4 ${
                  vetCategory === 'vaccine'
                    ? 'bg-[#FFF7ED] border-[#FDBA74] ring-2 ring-[#FDBA74]/40 shadow-sm'
                    : 'bg-white border-[#FFEDD5] hover:border-[#FDBA74] hover:bg-[#FFF7ED]/60'
                }`}
              >
                <div className="w-full sm:w-auto flex items-center justify-between gap-2 shrink-0">
                  <div
                    className={`w-10 h-10 sm:w-16 sm:h-16 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover/cat:scale-105 ${
                      vetCategory === 'vaccine'
                        ? 'bg-gradient-to-br from-[#FFF1F2] via-[#FFF7ED] to-[#ECFEFF] border border-[#FDBA74] shadow-sm'
                        : 'bg-[#FFFBF7] border border-[#FFEDD5]'
                    }`}
                  >
                    <VetServiceAnimatedIcon
                      variant="vaccine"
                      className="w-8 h-8 sm:w-14 sm:h-14"
                    />
                  </div>
                  <span
                    className={`sm:hidden text-[9.5px] font-bold px-1.5 py-0.5 rounded-full shrink-0 border whitespace-nowrap ${
                      vetCategory === 'vaccine'
                        ? 'bg-[#FFEDD5] text-[#9A3412] border-[#FDBA74]'
                        : 'bg-[#FFF7ED] text-[#9A3412] border-[#FFEDD5]'
                    }`}
                  >
                    {vetCategory === 'vaccine' ? 'Đang chọn' : 'Chọn'}
                  </span>
                </div>
                <div className="min-w-0 flex-1 w-full">
                  <div className="hidden sm:flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#C2410C] truncate">
                      Phòng bệnh chủ động
                    </span>
                    <span
                      className={`text-xs font-bold px-3 py-1 rounded-full shrink-0 border ${
                        vetCategory === 'vaccine'
                          ? 'bg-[#FFEDD5] text-[#9A3412] border-[#FDBA74]'
                          : 'bg-[#FFF7ED] text-[#9A3412] border-[#FFEDD5]'
                      }`}
                    >
                      {vetCategory === 'vaccine' ? 'Đang chọn' : 'Chọn'}
                    </span>
                  </div>
                  <span className="sm:hidden block text-[9.5px] font-extrabold uppercase tracking-wide text-[#C2410C] truncate">
                    Phòng bệnh
                  </span>
                  <h2 className="font-display text-[13px] sm:text-2xl font-extrabold leading-tight sm:leading-snug text-[#102A28] mt-0.5 sm:mt-1">
                    <span className="sm:hidden">Tiêm phòng &amp; Sổ giun</span>
                    <span className="hidden sm:inline">Tiêm phòng &amp; Sổ giun theo tháng tuổi</span>
                  </h2>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setVetCategory('treatment')}
                className={`group/cat relative overflow-hidden text-left rounded-xl border-2 p-2.5 sm:p-5 transition-all duration-200 cursor-pointer flex flex-col sm:flex-row items-start sm:items-center gap-1.5 sm:gap-4 ${
                  vetCategory === 'treatment'
                    ? emergencyMode
                      ? 'bg-[#FFF5F5] border-[#FDA4AF] ring-2 ring-[#FDA4AF]/40 shadow-sm'
                      : 'bg-[#FFF7ED] border-[#FDBA74] ring-2 ring-[#FDBA74]/40 shadow-sm'
                    : 'bg-white border-[#FFEDD5] hover:border-[#FDBA74] hover:bg-[#FFF7ED]/60'
                }`}
              >
                <div className="w-full sm:w-auto flex items-center justify-between gap-2 shrink-0">
                  <div
                    className={`w-10 h-10 sm:w-16 sm:h-16 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover/cat:scale-105 ${
                      vetCategory === 'treatment'
                        ? emergencyMode
                          ? 'bg-gradient-to-br from-[#FFF1F2] via-[#FFE4E6] to-[#F5F3FF] border border-[#FDA4AF] shadow-sm'
                          : 'bg-gradient-to-br from-[#F0FDFA] via-[#FFF7ED] to-[#F5F3FF] border border-[#FDBA74] shadow-sm'
                        : 'bg-[#FFFBF7] border border-[#FFEDD5]'
                    }`}
                  >
                    <VetServiceAnimatedIcon
                      variant="checkup"
                      className="w-8 h-8 sm:w-14 sm:h-14"
                    />
                  </div>
                  <span
                    className={`sm:hidden text-[9.5px] font-bold px-1.5 py-0.5 rounded-full shrink-0 border whitespace-nowrap ${
                      vetCategory === 'treatment'
                        ? emergencyMode
                          ? 'bg-[#FFE4E6] text-[#991B1B] border-[#FECDD3]'
                          : 'bg-[#FFEDD5] text-[#9A3412] border-[#FDBA74]'
                        : 'bg-[#FFF7ED] text-[#9A3412] border-[#FFEDD5]'
                    }`}
                  >
                    {vetCategory === 'treatment' ? 'Đang chọn' : 'Chọn'}
                  </span>
                </div>
                <div className="min-w-0 flex-1 w-full">
                  <div className="hidden sm:flex items-center justify-between gap-2">
                    <span
                      className={`text-xs font-extrabold uppercase tracking-wider truncate ${
                        emergencyMode ? 'text-[#C81E2B]' : 'text-[#C2410C]'
                      }`}
                    >
                      Điều trị &amp; Cấp cứu
                    </span>
                    <span
                      className={`text-xs font-bold px-3 py-1 rounded-full shrink-0 border ${
                        vetCategory === 'treatment'
                          ? emergencyMode
                            ? 'bg-[#FFE4E6] text-[#991B1B] border-[#FECDD3]'
                            : 'bg-[#FFEDD5] text-[#9A3412] border-[#FDBA74]'
                          : 'bg-[#FFF7ED] text-[#9A3412] border-[#FFEDD5]'
                      }`}
                    >
                      {vetCategory === 'treatment' ? 'Đang chọn' : 'Chọn'}
                    </span>
                  </div>
                  <span
                    className={`sm:hidden block text-[9.5px] font-extrabold uppercase tracking-wide truncate ${
                      emergencyMode ? 'text-[#C81E2B]' : 'text-[#C2410C]'
                    }`}
                  >
                    Điều trị 24/7
                  </span>
                  <h2 className="font-display text-[13px] sm:text-2xl font-extrabold leading-tight sm:leading-snug text-[#102A28] mt-0.5 sm:mt-1">
                    <span className="sm:hidden">Khám &amp; Chữa bệnh</span>
                    <span className="hidden sm:inline">Khám &amp; Chữa bệnh tại nhà theo giờ</span>
                  </h2>
                </div>
              </button>
            </div>
          )}

          {/* Filter Controls Bar + Real Vietnam Time & Location Slot Locking */}
          <div className="bg-white rounded-xl border border-[#CFECE6] p-2.5 sm:p-5 mb-3.5 sm:mb-5 space-y-2 sm:space-y-3.5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 sm:gap-3">
              {/* Service Type Tabs + Emergency Toggle kept on one neat row on mobile */}
              <div className="flex items-center gap-1.5 sm:gap-2 w-full lg:w-auto">
                <div className="flex flex-1 sm:flex-initial items-center gap-0.5 sm:gap-1 p-0.5 sm:p-1 bg-[#E6F8F4] rounded-lg min-w-0">
                  <button
                    type="button"
                    onClick={() => setRoleTab('vet')}
                    className={`flex-1 sm:flex-initial px-2 py-1.5 sm:px-4 sm:py-2 rounded-md sm:rounded-lg text-[11px] sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer text-center ${
                      roleTab === 'vet'
                        ? 'bg-[#0F766E] text-white shadow-sm'
                        : 'text-[#4E6B68] hover:text-[#102A28]'
                    }`}
                  >
                    <span className="sm:hidden">Bác sĩ</span>
                    <span className="hidden sm:inline">Bác sĩ Thú y đến nhà</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRoleTab('sitter');
                      if (emergencyMode) onToggleEmergencyMode(false);
                    }}
                    className={`flex-1 sm:flex-initial px-2 py-1.5 sm:px-4 sm:py-2 rounded-md sm:rounded-lg text-[11px] sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer text-center ${
                      roleTab === 'sitter'
                        ? 'bg-[#0F766E] text-white shadow-sm'
                        : 'text-[#4E6B68] hover:text-[#102A28]'
                    }`}
                  >
                    <span className="sm:hidden">Trông giữ</span>
                    <span className="hidden sm:inline">Người trông giữ &amp; Chăm sóc</span>
                  </button>
                </div>

                {/* 24/7 Emergency Toggle */}
                {roleTab === 'vet' && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = !emergencyMode;
                      onToggleEmergencyMode(next);
                      if (next) setVetCategory('treatment');
                    }}
                    aria-pressed={emergencyMode}
                    className={`px-2.5 py-1.5 sm:px-4 sm:py-2 rounded-lg sm:rounded-xl text-[11px] sm:text-sm font-semibold flex items-center gap-1 sm:gap-2 transition-colors cursor-pointer whitespace-nowrap border shrink-0 ${
                      emergencyMode
                        ? 'bg-[#C81E2B] text-white border-[#C81E2B] shadow-sm'
                        : 'bg-[#FFF5F5] text-[#C81E2B] border-[#FFD6D9] hover:bg-[#FFE5E7]'
                    }`}
                  >
                    <AlertTriangle className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                    <span className="sm:hidden">Cấp cứu 24/7</span>
                    <span className="hidden sm:inline">Khẩn cấp 24/7</span>
                  </button>
                )}
              </div>
            </div>

            {/* Quick Date Switcher */}
            <div className="pt-2 sm:pt-3 border-t border-[#E2F4EF] flex items-center justify-end gap-1.5 sm:gap-2 text-xs sm:text-sm">
              <div className="grid grid-cols-2 sm:flex items-center gap-1.5 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setBrowseDate(vnNow.todayIso)}
                  className={`px-2 py-1.5 sm:px-3 sm:py-1 rounded-lg text-[10.5px] sm:text-xs font-bold cursor-pointer border transition-colors whitespace-nowrap text-center ${
                    browseDate === vnNow.todayIso
                      ? 'bg-[#0F766E] border-[#0F766E] text-white'
                      : 'bg-white border-[#CFECE6] text-[#4E6B68] hover:border-[#0F766E]'
                  }`}
                >
                  Hôm nay ({formatDateVi(vnNow.todayIso)})
                </button>
                <button
                  type="button"
                  onClick={() => setBrowseDate(vnNow.tomorrowIso)}
                  className={`px-2 py-1.5 sm:px-3 sm:py-1 rounded-lg text-[10.5px] sm:text-xs font-bold cursor-pointer border transition-colors whitespace-nowrap text-center ${
                    browseDate === vnNow.tomorrowIso
                      ? 'bg-[#0F766E] border-[#0F766E] text-white'
                      : 'bg-white border-[#CFECE6] text-[#4E6B68] hover:border-[#0F766E]'
                  }`}
                >
                  Ngày mai ({formatDateVi(vnNow.tomorrowIso)})
                </button>
              </div>
            </div>
          </div>

          {/* Guest Preview Slim Bar */}
          {!customer && (
            <div className="mb-4 sm:mb-5 bg-[#F4FBF9] rounded-xl border border-[#CFECE6] px-3.5 py-2.5 sm:px-4 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#0F766E] shrink-0" />
                <p className="text-xs sm:text-sm text-[#102A28]">
                  <strong>Chế độ xem trước:</strong> Đăng nhập để xác nhận và theo dõi lịch hẹn.
                </p>
              </div>
              {onOpenAuthOrPets && (
                <button
                  type="button"
                  onClick={onOpenAuthOrPets}
                  className="px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg sm:rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap transition-colors self-start sm:self-auto"
                >
                  <LogIn className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  <span>Đăng ký / Đăng nhập</span>
                </button>
              )}
            </div>
          )}

          {/* Prefilled Symptom Banner from Mèo Hồng AI */}
          {prefilledSymptom && (
            <div className="mb-4 sm:mb-6 bg-[#FFF5F5] border border-[#FFD6D9] rounded-xl p-3 sm:p-4 flex items-center justify-between gap-3">
              <div className="text-xs sm:text-sm text-[#102A28]">
                <strong className="text-[#C81E2B]">Triệu chứng từ Trợ lý Mèo Hồng:</strong>{' '}
                {prefilledSymptom}
              </div>
              <button
                type="button"
                onClick={onClearPrefilledSymptom}
                className="text-xs sm:text-sm font-semibold text-[#4E6B68] hover:text-[#102A28] shrink-0 cursor-pointer"
              >
                Xóa ghi chú
              </button>
            </div>
          )}

          {/* Exception Flow Notice (if user clicked a booked slot on card/modal) */}
          {bookedSlotNotice && !bookingProvider && (
            <div className="mb-4 sm:mb-6 bg-[#FFF8EB] border border-[#FCD34D] rounded-xl p-3.5 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
              <div>
                <p className="text-sm sm:text-base font-bold text-[#92400E]">
                  Khung giờ {bookedSlotNotice.attemptedTime} của {bookedSlotNotice.provider.name} vừa kín lịch
                </p>
                <p className="text-xs sm:text-sm text-[#78350F] mt-1">
                  Bạn có thể chuyển 1 chạm sang khung giờ trống kế tiếp hoặc bác sĩ trực 24/7 đang rảnh cùng giờ:
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {bookedSlotNotice.nextAvailableSlot && (
                  <button
                    type="button"
                    onClick={() =>
                      openBookingFor(bookedSlotNotice.provider, bookedSlotNotice.nextAvailableSlot)
                    }
                    className="px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-lg sm:rounded-xl bg-white border border-[#F59E0B] text-xs sm:text-sm font-semibold text-[#92400E] hover:bg-[#FEF3C7] cursor-pointer"
                  >
                    Đặt {bookedSlotNotice.provider.name} lúc {bookedSlotNotice.nextAvailableSlot}
                  </button>
                )}
                {bookedSlotNotice.alternative247Provider && (
                  <button
                    type="button"
                    onClick={() =>
                      openBookingFor(
                        bookedSlotNotice.alternative247Provider!,
                        bookedSlotNotice.attemptedTime,
                      )
                    }
                    className="px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-lg sm:rounded-xl bg-[#C81E2B] text-white text-xs sm:text-sm font-semibold hover:bg-[#A81622] cursor-pointer"
                  >
                    Chuyển sang {bookedSlotNotice.alternative247Provider.name} (Trực 24/7 trống {bookedSlotNotice.attemptedTime})
                  </button>
                )}
              </div>
            </div>
          )}

          {/* 1. Specialists / Doctors Selection placed FIRST on top */}
          <div ref={vaccineBookingSectionRef} className="scroll-mt-24 mb-6 sm:mb-8">
            {filteredProviders.length > 0 && specialistViewMode === 'runway' && (
              <ProviderRunwayLookbook
                providers={filteredProviders}
                roleTab={roleTab}
                vetCategory={vetCategory}
                emergencyMode={emergencyMode}
                browseDate={browseDate}
                vnNow={vnNow}
                selectedVaccine={selectedVaccine}
                selectedAgeStageObj={selectedAgeStageObj}
                activeBrowseTreatmentTier={activeBrowseTreatmentTier}
                treatmentDurationHours={treatmentDurationHours}
                onViewProfile={(provider) => setProfileModalProvider(provider)}
                onBookProvider={(provider) => openBookingFor(provider)}
                onSlotClick={(provider, slot) => handleSlotClick(provider, slot)}
                onSwitchToGrid={() => setSpecialistViewMode('grid')}
              />
            )}

            {filteredProviders.length > 0 && specialistViewMode === 'grid' && (
              <div className="space-y-3.5 sm:space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
                  <p className="text-xs sm:text-sm text-[#4E6B68]">
                    Đang hiển thị dạng lưới (<strong className="text-[#102A28]">{filteredProviders.length}</strong>{' '}
                    {roleTab === 'vet' ? 'bác sĩ thú y' : 'chuyên viên chăm sóc'})
                  </p>
                  <button
                    type="button"
                    onClick={() => setSpecialistViewMode('runway')}
                    className="px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-lg sm:rounded-xl border border-[#CFECE6] bg-white hover:border-[#0F766E] hover:bg-[#F2FBF8] text-[11px] sm:text-sm font-semibold text-[#102A28] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0F766E]" />
                    <span>Trình chiếu tương tác</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                  {filteredProviders.map((p) => (
                    <article
                      key={p.id}
                      className="bg-white/95 rounded-xl border border-[#CFECE6] p-4 sm:p-6 shadow-sm shadow-teal-900/5 flex flex-col justify-between hover:border-[#99F6E4] transition-colors"
                    >
                      <div>
                        <div className="flex items-start gap-3 sm:gap-4">
                          <ProviderAvatar provider={p} size={64} />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] sm:text-sm text-[#4E6B68]">
                              {p.verified && (
                                <span className="inline-flex items-center gap-1 font-semibold text-[#047857]">
                                  <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                                  Đã xác minh
                                </span>
                              )}
                              {p.is247 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-semibold text-[#C81E2B]">
                                    Trực 24/7 ({p.etaMinutes})
                                  </span>
                                </>
                              )}
                            </div>

                            <h2 className="font-display text-lg sm:text-xl font-bold text-[#102A28] mt-0.5">
                              {p.name}
                            </h2>
                            <p className="text-xs sm:text-base font-medium text-[#0F766E]">{p.specialty}</p>

                            <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs sm:text-sm text-[#4E6B68]">
                              <span className="inline-flex items-center gap-1 font-semibold text-[#102A28] tabular-nums">
                                <Star className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-[#F59E0B] text-[#F59E0B]" />
                                {p.rating} ({p.reviewCount})
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0F766E]" />
                                {p.districts.slice(0, 3).join(', ')}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Quick Time Slots Preview */}
                        <div className="mt-4 pt-3.5 border-t border-[#E2F4EF]">
                          <p className="text-[11px] sm:text-sm font-medium text-[#4E6B68] mb-2 tabular-nums">
                            Khung giờ ngày {formatDateVi(browseDate)}:
                          </p>
                          <div className="flex flex-wrap gap-1.5 sm:gap-2">
                            {p.slots.map((slot) => {
                              const isPast = isSlotPassedInVietnam(slot.time, browseDate, vnNow);
                              const slotTier = getTreatmentTierForTime(slot.time);
                              const isPeakSlot =
                                p.role === 'vet' &&
                                vetCategory === 'treatment' &&
                                slotTier.surchargeVnd > 0;
                              return (
                                <button
                                  key={slot.time}
                                  type="button"
                                  disabled={isPast}
                                  onClick={() => handleSlotClick(p, slot)}
                                  className={`px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg sm:rounded-xl text-[11px] sm:text-sm font-semibold tabular-nums transition-colors border ${
                                    isPast
                                      ? 'bg-slate-100 text-slate-400 border-slate-200 line-through cursor-not-allowed'
                                      : slot.isBooked
                                        ? 'bg-slate-50 text-[#64748B] border-slate-200 line-through hover:bg-[#FFF8EB] hover:border-[#FCD34D] cursor-pointer'
                                        : slot.period === 'Đêm 24/7'
                                          ? 'bg-[#FFF5F5] text-[#C81E2B] border-[#FFD6D9] hover:bg-[#C81E2B] hover:text-white cursor-pointer'
                                          : isPeakSlot
                                            ? 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A] hover:bg-[#F59E0B] hover:text-white cursor-pointer'
                                            : 'bg-[#F2FBF8] text-[#102A28] border-[#CFECE6] hover:bg-[#0F766E] hover:border-[#0F766E] hover:text-white cursor-pointer'
                                  }`}
                                >
                                  {slot.time}
                                  {isPast
                                    ? ' · Đã qua'
                                    : slot.isBooked
                                      ? ' · Kín'
                                      : isPeakSlot
                                        ? slotTier.id === 'peak_night'
                                          ? ' · Đêm 24/7'
                                          : ' · Cao điểm'
                                        : ''}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* Price & Actions Footer */}
                      <div className="mt-4 pt-3.5 border-t border-[#CFECE6] flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
                        <div>
                          {p.role === 'vet' && vetCategory === 'vaccine' ? (
                            <>
                              <p className="font-display text-lg sm:text-2xl font-bold text-[#0F766E] tabular-nums">
                                {formatVnd(selectedVaccine.priceVnd)}
                                <span className="text-[11px] sm:text-sm font-normal text-[#4E6B68]">
                                  {' '}
                                  / mũi ({selectedAgeStageObj.label})
                                </span>
                              </p>
                              <p className="text-[11px] sm:text-sm text-[#4E6B68] line-clamp-1 mt-0.5">
                                {selectedVaccine.name}
                              </p>
                            </>
                          ) : p.role === 'vet' && vetCategory === 'treatment' ? (
                            <>
                              <p className="font-display text-lg sm:text-2xl font-bold text-[#0F766E] tabular-nums">
                                {formatVnd(
                                  Math.round(
                                    (p.priceVnd + activeBrowseTreatmentTier.surchargeVnd) *
                                      treatmentDurationHours,
                                  ),
                                )}
                                <span className="text-[11px] sm:text-sm font-normal text-[#4E6B68]">
                                  {' '}
                                  / {treatmentDurationHours}h ({activeBrowseTreatmentTier.shortLabel})
                                </span>
                              </p>
                              <p className="text-[11px] sm:text-xs text-[#4E6B68] tabular-nums mt-0.5">
                                Đơn giá chuẩn {formatVnd(p.priceVnd)}/giờ
                              </p>
                            </>
                          ) : (
                            <>
                              <p className="font-display text-lg sm:text-2xl font-bold text-[#0F766E] tabular-nums">
                                {formatVnd(p.priceVnd)}
                                <span className="text-[11px] sm:text-sm font-normal text-[#4E6B68]"> / lượt</span>
                              </p>
                              <p className="text-[11px] sm:text-sm text-[#4E6B68] mt-0.5">{p.priceNote}</p>
                            </>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 sm:gap-2">
                          <button
                            type="button"
                            onClick={() => setProfileModalProvider(p)}
                            className="px-3 py-1.5 sm:px-4 sm:py-2.5 rounded-lg sm:rounded-xl border border-[#CFECE6] hover:border-[#0F766E] hover:bg-[#F2FBF8] text-xs sm:text-sm font-semibold text-[#102A28] transition-colors cursor-pointer whitespace-nowrap"
                          >
                            Xem hồ sơ
                          </button>
                          <button
                            type="button"
                            onClick={() => openBookingFor(p)}
                            className={`px-3 py-1.5 sm:px-4 sm:py-2.5 rounded-lg sm:rounded-xl text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                              emergencyMode && p.is247
                                ? 'bg-[#C81E2B] hover:bg-[#A81622]'
                                : 'bg-[#0F766E] hover:bg-[#115E59]'
                            }`}
                          >
                            {emergencyMode ? 'Đặt khẩn cấp' : 'Đặt lịch ngay'}
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 2. Medication / Vaccine & Treatment Pricing Section moved BELOW doctor selection */}
          {roleTab === 'vet' && (
            <div className="mb-6 space-y-3.5 sm:space-y-4">
              {/* Section 1 Interactive Selector: Vaccine & Deworming by Age Stage + Medication */}
              {vetCategory === 'vaccine' ? (
                <div className="bg-white/95 rounded-xl border border-[#CFECE6] p-3.5 sm:p-5 shadow-sm shadow-teal-900/5 space-y-3.5 sm:space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-base sm:text-xl font-bold text-[#102A28]">
                        Chọn tháng tuổi của bé &amp; loại thuốc tiêm ngừa
                      </h3>
                      <p className="text-xs sm:text-sm text-[#4E6B68] mt-0.5">
                        Giá đã gồm bảo quản lạnh 2–8°C, kiểm tra tem niêm phong và công bác sĩ tại nhà.
                      </p>
                    </div>
                    <div className="flex items-center gap-1 p-1 rounded-lg border-2 border-[#CFECE6] bg-gradient-to-r from-[#EBFBF7] via-[#F4FCFA] to-[#EBFBF7] shadow-sm shadow-teal-900/5 self-start w-full sm:w-auto">
                      {(
                        [
                          { id: 'all', label: 'Tất cả' },
                          { id: 'cat', label: 'Mèo' },
                          { id: 'dog', label: 'Chó' },
                        ] as const
                      ).map((sp) => {
                        const isActive = vaccineSpeciesFilter === sp.id;
                        return (
                          <button
                            key={sp.id}
                            type="button"
                            onClick={() => setVaccineSpeciesFilter(sp.id)}
                            className={`flex-1 sm:flex-initial justify-center group/sp px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-lg text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 sm:gap-2 cursor-pointer transition-all duration-200 whitespace-nowrap ${
                              isActive
                                ? 'bg-gradient-to-r from-[#14B8A6] to-[#0F766E] text-white shadow-md shadow-teal-200/80 ring-1 ring-white/40'
                                : 'bg-white/90 text-[#102A28] border border-[#CFECE6] hover:border-[#0F766E] hover:bg-white'
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`w-5 h-5 sm:w-6 sm:h-6 rounded flex items-center justify-center shrink-0 ${
                                isActive
                                  ? 'bg-white/95 shadow-sm'
                                  : sp.id === 'cat'
                                    ? 'bg-[#E6F8F4]'
                                    : sp.id === 'dog'
                                      ? 'bg-[#EBF9F5]'
                                      : 'bg-[#E2F4EF]'
                              }`}
                            >
                              {sp.id === 'cat' ? (
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                                  <path d="M5 10L6.5 3.5L11 7.2H13L17.5 3.5L19 10C19.8 11.4 20 13 19.6 14.8C19 17.8 16 20 12 20C8 20 5 17.8 4.4 14.8C4 13 4.2 11.4 5 10Z" fill="#FF9F43" />
                                  <path d="M6.5 8.5L7.3 5.2L9.8 7.5Z" fill="#FFB3C1" />
                                  <path d="M17.5 8.5L16.7 5.2L14.2 7.5Z" fill="#FFB3C1" />
                                  <circle cx="9.3" cy="12.6" r="1.25" fill="#102A28" />
                                  <circle cx="14.7" cy="12.6" r="1.25" fill="#102A28" />
                                  <polygon points="12,15.2 10.8,13.9 13.2,13.9" fill="#C81E2B" />
                                  <path d="M10.2 16.3C11 17.2 13 17.2 13.8 16.3" stroke="#102A28" strokeWidth="1.2" strokeLinecap="round" />
                                </svg>
                              ) : sp.id === 'dog' ? (
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                                  <ellipse cx="5.2" cy="12.5" rx="2.6" ry="4.8" transform="rotate(14 5.2 12.5)" fill="#B45309" />
                                  <ellipse cx="18.8" cy="12.5" rx="2.6" ry="4.8" transform="rotate(-14 18.8 12.5)" fill="#B45309" />
                                  <circle cx="12" cy="12.5" r="6.8" fill="#F59E0B" />
                                  <ellipse cx="12" cy="15" rx="3.8" ry="2.8" fill="#FEF3C7" />
                                  <circle cx="9.6" cy="11.2" r="1.15" fill="#102A28" />
                                  <circle cx="14.4" cy="11.2" r="1.15" fill="#102A28" />
                                  <ellipse cx="12" cy="13.9" rx="1.6" ry="1.1" fill="#102A28" />
                                  <path d="M10.4 16C11.2 16.9 12.8 16.9 13.6 16" stroke="#102A28" strokeWidth="1.2" strokeLinecap="round" />
                                </svg>
                              ) : (
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                                  <circle cx="7.2" cy="8.2" r="2.1" fill="#0F766E" />
                                  <circle cx="12" cy="6.2" r="2.1" fill="#10B981" />
                                  <circle cx="16.8" cy="8.2" r="2.1" fill="#0F766E" />
                                  <path d="M12 11C9.2 11 7 13.1 7 15.6C7 17.6 8.8 19 12 19C15.2 19 17 17.6 17 15.6C17 13.1 14.8 11 12 11Z" fill="#0F766E" />
                                </svg>
                              )}
                            </span>
                            <span>{sp.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Age Stages */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-2.5">
                    {VACCINE_AGE_STAGES.map((stage) => {
                      const active = stage.id === selectedAgeStage;
                      return (
                        <button
                          key={stage.id}
                          type="button"
                          onClick={() => setSelectedAgeStage(stage.id)}
                          className={`p-2.5 sm:p-3.5 rounded-lg border text-left transition-all cursor-pointer ${
                            active
                              ? 'border-[#0F766E] bg-[#E6F8F4] shadow-sm'
                              : 'border-[#CFECE6] bg-[#F4FBF9] hover:border-[#14B8A6]'
                          }`}
                        >
                          <p
                            className={`text-xs sm:text-sm font-bold ${
                              active ? 'text-[#0F766E]' : 'text-[#102A28]'
                            }`}
                          >
                            {stage.label}
                          </p>
                          <p className="text-[11px] sm:text-sm text-[#4E6B68] mt-0.5 sm:mt-1 leading-snug">
                            {stage.subtitle}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  {/* Vaccine & Deworming Medications Pricing Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                    {filteredVaccines.map((opt) => {
                      const isSelected = opt.id === selectedVaccine.id;
                      const isRecommended = opt.recommendedAges.includes(selectedAgeStage);
                      const kindLabel =
                        opt.kind === 'deworm'
                          ? 'Sổ giun'
                          : opt.kind === 'combo'
                            ? 'Combo tiết kiệm'
                            : opt.species === 'cat'
                              ? 'Vắc-xin Mèo'
                              : opt.species === 'dog'
                                ? 'Vắc-xin Chó'
                                : 'Chó & Mèo';

                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleSelectVaccineAndBook(opt)}
                          className={`group/med relative p-3.5 sm:p-4 rounded-xl border text-left flex flex-col justify-between transition-all duration-200 cursor-pointer overflow-hidden ${
                            isSelected
                              ? 'border-[#0F766E] bg-[#EBFBF7] ring-2 ring-[#0F766E]/40 shadow-md shadow-teal-100/60'
                              : 'border-[#CFECE6] bg-white hover:border-[#14B8A6] hover:shadow-lg hover:shadow-teal-900/5'
                          }`}
                        >
                          <div>
                            <div className="relative h-40 sm:h-44 w-full rounded-lg overflow-hidden bg-[#F4FBF9] border border-[#DDF3ED] mb-3">
                              {opt.imageUrl && opt.secondaryImageUrl ? (
                                <div className="grid grid-cols-2 gap-0.5 w-full h-full">
                                  <img
                                    src={opt.imageUrl}
                                    alt={`${opt.name} - lọ vắc-xin`}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover transition-transform duration-500 group-hover/med:scale-105"
                                  />
                                  <img
                                    src={opt.secondaryImageUrl}
                                    alt={`${opt.name} - vỉ sổ giun`}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover transition-transform duration-500 group-hover/med:scale-105"
                                  />
                                </div>
                              ) : opt.imageUrl ? (
                                <img
                                  src={opt.imageUrl}
                                  alt={opt.name}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover transition-transform duration-500 group-hover/med:scale-105"
                                />
                              ) : null}

                              <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-2 pointer-events-none">
                                <span className="text-[10.5px] sm:text-xs font-bold px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-white/95 text-[#0F766E] shadow-sm border border-[#CFECE6]">
                                  {kindLabel}
                                </span>
                                {isRecommended && (
                                  <span className="text-[10.5px] sm:text-xs font-bold px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-[#ECFDF5]/95 text-[#047857] shadow-sm border border-[#A7F3D0]">
                                    ✓ Hợp tuổi
                                  </span>
                                )}
                              </div>

                              <div className="absolute inset-0 bg-[#0F2927]/92 backdrop-blur-sm p-3.5 flex flex-col justify-between text-white opacity-0 pointer-events-none transition-all duration-200 group-hover/med:opacity-100 group-focus-visible/med:opacity-100">
                                <div>
                                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#5EEAD4] mb-1.5">
                                    <ShieldCheck className="w-4 h-4 shrink-0" />
                                    <span>Công dụng &amp; thông tin thuốc</span>
                                  </div>
                                  <p className="text-xs sm:text-sm text-white/95 leading-relaxed font-medium">
                                    {opt.description}
                                  </p>
                                </div>
                                <div className="pt-2 border-t border-white/15 flex items-center justify-between gap-2 text-xs text-emerald-300 font-semibold">
                                  <span>Nguyên tem • Bảo quản lạnh 2–8°C</span>
                                  {isSelected && (
                                    <span className="text-[#5EEAD4] font-bold">Đã chọn</span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <h4 className="font-display text-base sm:text-[19px] font-extrabold text-[#102A28] leading-snug tracking-tight">
                              {opt.name}
                            </h4>

                            <div className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 sm:px-3 sm:py-1 rounded bg-[#E6F8F4] border border-[#CFECE6] text-xs sm:text-sm font-bold text-[#0F766E]">
                              <Globe className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-[#0F766E]" />
                              <span>Xuất xứ: {opt.brandOrigin}</span>
                            </div>

                            <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-medium text-[#4E6B68] group-hover/med:text-[#0F766E] transition-colors">
                              <Info className="w-3.5 h-3.5 shrink-0" />
                              <span>Rê chuột xem công dụng thuốc</span>
                            </p>
                          </div>

                          <div className="mt-3 pt-2.5 border-t border-[#E2F4EF] flex items-center justify-between gap-2">
                            <span className="text-xs sm:text-sm font-bold text-[#0F766E] inline-flex items-center gap-1.5">
                              <VetServiceAnimatedIcon variant="vaccine" className="w-5 h-5" />
                              Chọn &amp; Đặt tiêm →
                            </span>
                            <span className="font-display text-lg sm:text-xl font-bold text-[#0F766E] tabular-nums">
                              {formatVnd(opt.priceVnd)}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                /* Section 2 Interactive Pricing Info: Hourly Home Treatment & Peak Hours */
                <div className="bg-white/95 rounded-xl border border-[#CFECE6] p-3.5 sm:p-5 shadow-sm shadow-teal-900/5 space-y-3.5 sm:space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                    <div>
                      <h3 className="font-display text-base sm:text-xl font-bold text-[#102A28]">
                        Bảng giá Khám &amp; Chữa bệnh tại nhà theo giờ
                      </h3>
                      <p className="text-xs sm:text-sm text-[#4E6B68] mt-0.5 leading-relaxed">
                        Đơn giá tính theo từng giờ bác sĩ thăm khám &amp; xử lý điều trị. Khung giờ cao điểm tối &amp; đêm 24/7 có phụ phí minh bạch.
                      </p>
                    </div>
                    <div className="flex items-center gap-1 p-1 bg-[#E6F8F4] rounded-lg w-full sm:w-auto sm:self-start">
                      <span className="text-[11px] sm:text-sm font-semibold text-[#4E6B68] px-1 sm:px-2 shrink-0">
                        Thời lượng:
                      </span>
                      {[1, 1.5, 2].map((hrs) => (
                        <button
                          key={hrs}
                          type="button"
                          onClick={() => setTreatmentDurationHours(hrs)}
                          className={`flex-1 sm:flex-initial px-2 py-1 sm:px-3 sm:py-1.5 rounded-lg sm:rounded-xl text-[11px] sm:text-sm font-bold tabular-nums cursor-pointer transition-colors whitespace-nowrap text-center ${
                            treatmentDurationHours === hrs
                              ? 'bg-[#0F766E] text-white shadow-sm'
                              : 'text-[#102A28] hover:bg-white'
                          }`}
                        >
                          {hrs} giờ
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 sm:gap-3">
                    {TREATMENT_HOUR_TIERS.map((tier) => {
                      const isPeak = tier.surchargeVnd > 0;
                      const isHighlighted = activeBrowseTreatmentTier.id === tier.id;
                      return (
                        <div
                          key={tier.id}
                          className={`rounded-lg border p-3.5 sm:p-4 transition-all ${
                            isHighlighted
                              ? 'border-[#0F766E] bg-[#EBFBF7] ring-1 ring-[#0F766E]/40'
                              : isPeak
                                ? 'border-[#FFD6D9] bg-[#FFF8F8]'
                                : 'border-[#CFECE6] bg-[#F4FBF9]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold ${
                                tier.id === 'peak_night'
                                  ? 'text-[#C81E2B]'
                                  : tier.id === 'peak_evening'
                                    ? 'text-[#B45309]'
                                    : 'text-[#047857]'
                              }`}
                            >
                              {isPeak && <Flame className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />}
                              {tier.label}
                            </span>
                            <span className="text-[11px] sm:text-sm font-semibold text-[#4E6B68] tabular-nums">
                              {tier.timeRangeLabel}
                            </span>
                          </div>
                          <p className="mt-1.5 font-display text-base sm:text-lg font-bold text-[#102A28] tabular-nums">
                            {tier.surchargeVnd === 0
                              ? 'Giá gốc theo giờ (+0đ)'
                              : `+${formatVnd(tier.surchargeVnd)} / giờ cao điểm`}
                          </p>
                          <p className="mt-1 text-xs sm:text-sm text-[#4E6B68] leading-snug">
                            {tier.note}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {filteredProviders.length === 0 && (
            <div className="bg-white/95 rounded-md border border-[#CFECE6] p-8 text-center space-y-3">
              <p className="font-display text-lg font-bold text-[#102A28]">
                Chưa tìm thấy chuyên gia trống lịch đúng bộ lọc này
              </p>
              <p className="text-sm text-[#4E6B68]">
                Bạn có thể mở rộng khu vực hoặc khung giờ để xem thêm các bác sĩ và người chăm sóc sẵn sàng phục vụ.
              </p>
              <button
                type="button"
                onClick={() => {
                  setDistrictFilter('Tất cả');
                  setTimePeriodFilter('');
                  if (emergencyMode) onToggleEmergencyMode(false);
                }}
                className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold cursor-pointer transition-colors"
              >
                Xem tất cả khu vực &amp; khung giờ
              </button>
            </div>
          )}
        </>
      )}

      {/* Specialist Detail Profile Modal */}
      {profileModalProvider && (
        <div
          className="fixed inset-0 z-[60] bg-black/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-md border border-[#CFECE6] max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <ProviderAvatar provider={profileModalProvider} size={74} />
                <div>
                  <h3 className="font-display text-2xl font-bold text-[#102A28]">
                    {profileModalProvider.name}
                  </h3>
                  <p className="text-sm sm:text-base font-medium text-[#0F766E]">
                    {profileModalProvider.title}
                  </p>
                  <p className="text-xs sm:text-sm text-[#4E6B68] mt-0.5 tabular-nums">
                    {profileModalProvider.experienceYears} năm kinh nghiệm · Đánh giá{' '}
                    {profileModalProvider.rating}/5 ({profileModalProvider.reviewCount})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setProfileModalProvider(null)}
                aria-label="Đóng hồ sơ"
                className="p-2 rounded-xl hover:bg-[#E6F8F4] text-[#4E6B68] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="mt-4 text-sm text-[#102A28] leading-relaxed bg-[#F4FBF9] p-4 rounded-md border border-[#CFECE6]">
              {profileModalProvider.bio}
            </p>

            <div className="mt-5">
              <h4 className="text-sm font-bold text-[#102A28] mb-2">
                Lịch trống ngày {formatDateVi(browseDate)} (Xám gạch ngang: Đã qua giờ / Kín lịch)
              </h4>
              <div className="grid grid-cols-3 gap-2">
                {profileModalProvider.slots.map((slot) => {
                  const isPast = isSlotPassedInVietnam(slot.time, browseDate, vnNow);
                  return (
                    <button
                      key={slot.time}
                      type="button"
                      disabled={isPast}
                      onClick={() => handleSlotClick(profileModalProvider, slot)}
                      className={`p-2.5 rounded-xl text-sm font-semibold text-center border tabular-nums transition-colors ${
                        isPast
                          ? 'bg-slate-100 border-slate-200 text-slate-400 line-through cursor-not-allowed'
                          : slot.isBooked
                            ? 'bg-slate-50 border-slate-200 text-[#64748B] line-through cursor-pointer'
                            : slot.period === 'Đêm 24/7'
                              ? 'bg-[#FFF5F5] border-[#FFD6D9] text-[#C81E2B] hover:bg-[#C81E2B] hover:text-white cursor-pointer'
                              : 'bg-[#F2FBF8] border-[#CFECE6] text-[#102A28] hover:bg-[#0F766E] hover:border-[#0F766E] hover:text-white cursor-pointer'
                      }`}
                    >
                      <div>{slot.time}</div>
                      <div className="text-xs font-normal opacity-85 mt-0.5">
                        {isPast ? 'Đã qua giờ' : slot.isBooked ? 'Đã kín lịch' : slot.period}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {bookedSlotNotice && bookedSlotNotice.provider.id === profileModalProvider.id && (
              <div className="mt-4 bg-[#FFF8EB] border border-[#FCD34D] rounded-md p-3.5 text-sm text-[#78350F] space-y-2">
                <p className="font-bold">
                  Giờ {bookedSlotNotice.attemptedTime} đã kín lịch. Gợi ý chuyển nhanh 1 chạm:
                </p>
                <div className="flex flex-wrap gap-2">
                  {bookedSlotNotice.nextAvailableSlot && (
                    <button
                      type="button"
                      onClick={() => {
                        setProfileModalProvider(null);
                        openBookingFor(
                          bookedSlotNotice.provider,
                          bookedSlotNotice.nextAvailableSlot,
                        );
                      }}
                      className="px-3 py-1.5 rounded-lg bg-white border border-[#F59E0B] text-xs sm:text-sm font-semibold cursor-pointer"
                    >
                      Chọn giờ trống {bookedSlotNotice.nextAvailableSlot}
                    </button>
                  )}
                  {bookedSlotNotice.alternative247Provider && (
                    <button
                      type="button"
                      onClick={() => {
                        setProfileModalProvider(null);
                        openBookingFor(
                          bookedSlotNotice.alternative247Provider!,
                          bookedSlotNotice.attemptedTime,
                        );
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#C81E2B] text-white text-xs sm:text-sm font-semibold cursor-pointer"
                    >
                      Đặt {bookedSlotNotice.alternative247Provider.name} lúc{' '}
                      {bookedSlotNotice.attemptedTime}
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="mt-5">
              <h4 className="text-sm font-bold text-[#102A28] mb-2">
                Nhận xét từ chủ nuôi gần đây
              </h4>
              <div className="space-y-3">
                {profileModalProvider.reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="p-3.5 rounded-md bg-[#F4FBF9] border border-[#CFECE6]"
                  >
                    <div className="flex items-center justify-between text-xs sm:text-sm text-[#4E6B68]">
                      <span className="font-semibold text-[#102A28]">
                        {rev.author} · Bé {rev.petName}
                      </span>
                      <span>{rev.date}</span>
                    </div>
                    <p className="mt-1.5 text-sm text-[#102A28]">{rev.comment}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between gap-3 pt-4 border-t border-[#CFECE6]">
              <div>
                <p className="text-xs sm:text-sm text-[#4E6B68]">
                  {profileModalProvider.role === 'vet' && vetCategory === 'vaccine'
                    ? `Gói ${selectedVaccine.name}`
                    : profileModalProvider.role === 'vet'
                      ? `Khám chữa bệnh (${activeBrowseTreatmentTier.shortLabel} · ${treatmentDurationHours}h)`
                      : 'Chi phí trọn gói tại nhà'}
                </p>
                <p className="font-display text-xl font-bold text-[#0F766E] tabular-nums">
                  {profileModalProvider.role === 'vet' && vetCategory === 'vaccine'
                    ? formatVnd(selectedVaccine.priceVnd)
                    : profileModalProvider.role === 'vet'
                      ? `${formatVnd(
                          Math.round(
                            (profileModalProvider.priceVnd +
                              activeBrowseTreatmentTier.surchargeVnd) *
                              treatmentDurationHours,
                          ),
                        )}`
                      : formatVnd(profileModalProvider.priceVnd)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const target = profileModalProvider;
                  setProfileModalProvider(null);
                  openBookingFor(target);
                }}
                className="px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold cursor-pointer transition-colors"
              >
                Tiến hành đặt lịch
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Booking Form Modal */}
      {bookingProvider && (
        <div
          className="fixed inset-0 z-[60] bg-black/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleConfirmBooking}
            className="bg-white rounded-md border border-[#CFECE6] max-w-xl w-full max-h-[92vh] overflow-y-auto p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#CFECE6]">
              <div>
                <span
                  className={`text-sm font-semibold ${
                    emergencyMode ? 'text-[#C81E2B]' : 'text-[#0F766E]'
                  }`}
                >
                  {emergencyMode ? '🚨 Chế độ Khẩn cấp 24/7' : 'Xác nhận đặt lịch tại nhà'}
                </span>
                <h3 className="font-display text-2xl font-bold text-[#102A28]">
                  {bookingProvider.name}
                </h3>
                <p className="text-xs sm:text-sm text-[#4E6B68] tabular-nums mt-0.5">
                  {bookingProvider.role === 'vet' && modalVetCategory === 'vaccine' ? (
                    <>
                      Gói tiêm phòng:{' '}
                      <strong className="text-[#0F766E]">{formatVnd(modalVaccine.priceVnd)}</strong> ·{' '}
                      {modalVaccine.name}
                    </>
                  ) : bookingProvider.role === 'vet' ? (
                    <>
                      Đơn giá giờ ({modalTreatmentTier.shortLabel}):{' '}
                      <strong className="text-[#0F766E]">{formatVnd(modalHourlyRateVnd)}/giờ</strong>{' '}
                      {modalTreatmentTier.surchargeVnd > 0
                        ? `(gồm +${formatVnd(modalTreatmentTier.surchargeVnd)} giờ cao điểm)`
                        : '(không phụ thu cao điểm)'}
                    </>
                  ) : (
                    <>
                      Phí niêm yết:{' '}
                      <strong className="text-[#0F766E]">{formatVnd(bookingProvider.priceVnd)}</strong>{' '}
                      · {bookingProvider.priceNote}
                    </>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBookingProvider(null)}
                aria-label="Đóng biểu mẫu"
                className="p-2 rounded-xl hover:bg-[#E6F8F4] text-[#4E6B68] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!customer && onOpenAuthOrPets && (
              <div className="mt-4 p-3.5 rounded-md bg-[#F4FBF9] border border-[#CFECE6] flex items-start sm:items-center justify-between gap-3 text-sm">
                <div className="flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-[#0F766E] shrink-0 mt-1" />
                  <div>
                    <p className="font-bold text-[#102A28]">
                      Chế độ xem trước — Cần đăng nhập để xác nhận đặt lịch
                    </p>
                    <p className="text-xs sm:text-sm text-[#4E6B68] mt-0.5">
                      Bạn có thể xem trước khung giờ và chi phí bên dưới, sau đó đăng nhập để xác nhận lịch hẹn.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onOpenAuthOrPets}
                  className="px-3.5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold shrink-0 cursor-pointer whitespace-nowrap transition-colors"
                >
                  Đăng nhập
                </button>
              </div>
            )}

            {/* Step 1: Pet Picker */}
            <div className="mt-5">
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-bold text-[#102A28]">
                  1. Chọn thú cưng cần chăm sóc
                </label>
                <button
                  type="button"
                  onClick={() => setUseSavedPet(!useSavedPet)}
                  className="text-sm font-semibold text-[#0F766E] hover:underline cursor-pointer"
                >
                  {useSavedPet ? '+ Nhập tên bé trực tiếp' : 'Chọn từ hồ sơ có sẵn'}
                </button>
              </div>

              {useSavedPet ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {pets.map((pet) => {
                    const active = pet.id === selectedPetId;
                    return (
                      <button
                        key={pet.id}
                        type="button"
                        onClick={() => {
                          setSelectedPetId(pet.id);
                          if (!prefilledSymptom) setSymptomNote(pet.medicalNotes);
                        }}
                        className={`p-2.5 rounded-md border text-left flex items-center gap-2.5 transition-colors cursor-pointer ${
                          active
                            ? 'border-[#0F766E] bg-[#EBFBF7]'
                            : 'border-[#CFECE6] bg-white hover:border-[#14B8A6]'
                        }`}
                      >
                        <PetAvatar
                          variant={pet.avatarVariant}
                          species={pet.species}
                          avatarUrl={pet.avatarUrl}
                          alt={`Ảnh ${pet.name}`}
                          size={36}
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#102A28] truncate">
                            {pet.name} {pet.isExample ? '(Mẫu)' : ''}
                          </p>
                          <p className="text-xs text-[#4E6B68] truncate tabular-nums">
                            {pet.ageLabel} · {pet.weightKg}kg
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required={!useSavedPet}
                    value={customPetName}
                    onChange={(e) => setCustomPetName(e.target.value)}
                    placeholder="Tên bé (VD: Mochi)"
                    className="px-3.5 py-2.5 rounded border border-[#CFECE6] bg-[#F3FBF9] text-sm text-[#102A28]"
                  />
                  <input
                    type="text"
                    value={customPetBreed}
                    onChange={(e) => setCustomPetBreed(e.target.value)}
                    placeholder="Giống, tuổi, cân nặng"
                    className="px-3.5 py-2.5 rounded border border-[#CFECE6] bg-[#F3FBF9] text-sm text-[#102A28]"
                  />
                </div>
              )}
            </div>

            {/* Step 2: Vet Category + Date, Service/Vaccine/Hours & Time Slot */}
            {bookingProvider.role === 'vet' && (
              <div className="mt-5">
                <label className="text-sm font-bold text-[#102A28] block mb-1.5">
                  2. Mục dịch vụ Bác sĩ Thú y
                </label>
                <div className="grid grid-cols-2 gap-2 p-1 bg-[#E6F8F4] rounded-md">
                  {(
                    [
                      {
                        id: 'vaccine' as const,
                        label: 'Tiêm phòng & Sổ giun',
                        shortLabel: 'Tiêm phòng',
                        disabled:
                          bookingProvider.vetCapabilities &&
                          !bookingProvider.vetCapabilities.includes('vaccine'),
                      },
                      {
                        id: 'treatment' as const,
                        label: 'Khám chữa bệnh theo giờ',
                        shortLabel: 'Khám bệnh',
                        disabled:
                          bookingProvider.vetCapabilities &&
                          !bookingProvider.vetCapabilities.includes('treatment'),
                      },
                    ]
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      disabled={Boolean(item.disabled)}
                      onClick={() => {
                        setModalVetCategory(item.id);
                        setServiceType(
                          item.id === 'vaccine'
                            ? 'Tiêm phòng / Sổ giun tại nhà'
                            : emergencyMode
                              ? 'Cấp cứu Khẩn cấp 24/7 tại nhà'
                              : 'Khám chữa bệnh tổng quát tại nhà',
                        );
                      }}
                      className={`group/cat py-2 px-2 sm:px-3 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1.5 sm:gap-2 whitespace-nowrap ${
                        modalVetCategory === item.id
                          ? 'bg-[#0F766E] text-white shadow-sm'
                          : 'text-[#102A28] hover:bg-white/80'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg inline-flex items-center justify-center shrink-0 ${
                          modalVetCategory === item.id ? 'bg-white/95 shadow-sm' : 'bg-white/70'
                        }`}
                      >
                        <VetServiceAnimatedIcon
                          variant={item.id === 'vaccine' ? 'vaccine' : 'checkup'}
                          className="w-5 h-5 sm:w-6 sm:h-6"
                        />
                      </span>
                      <span className="sm:hidden">{item.shortLabel}</span>
                      <span className="hidden sm:inline truncate">{item.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-bold text-[#102A28] flex items-center gap-1.5 mb-1.5">
                  <Calendar className="w-4 h-4 text-[#0F766E]" />
                  Ngày hẹn
                </label>
                <input
                  type="date"
                  value={selectedDate}
                  min={vnNow.todayIso}
                  onChange={(e) => {
                    const nextDate = e.target.value;
                    setSelectedDate(nextDate);
                    if (bookingProvider) {
                      const validSlot = bookingProvider.slots.find(
                        (s) =>
                          !s.isBooked && !isSlotPassedInVietnam(s.time, nextDate, vnNow),
                      );
                      if (
                        !selectedSlot ||
                        isSlotPassedInVietnam(selectedSlot, nextDate, vnNow)
                      ) {
                        setSelectedSlot(validSlot?.time || '');
                      }
                    }
                  }}
                  className="w-full px-3.5 py-2 rounded border border-[#CFECE6] bg-[#F3FBF9] text-sm text-[#102A28] tabular-nums"
                />
              </div>

              {bookingProvider.role === 'vet' && modalVetCategory === 'vaccine' ? (
                <div>
                  <label className="text-sm font-bold text-[#102A28] flex items-center gap-1.5 mb-1.5">
                    <VetServiceAnimatedIcon variant="vaccine" className="w-5 h-5" />
                    Giai đoạn tháng tuổi
                  </label>
                  <select
                    value={modalAgeStage}
                    onChange={(e) => setModalAgeStage(e.target.value as VaccineAgeStageId)}
                    className="w-full px-3.5 py-2 rounded border border-[#CFECE6] text-sm bg-white text-[#102A28]"
                  >
                    {VACCINE_AGE_STAGES.map((stage) => (
                      <option key={stage.id} value={stage.id}>
                        {stage.label} ({stage.subtitle})
                      </option>
                    ))}
                  </select>
                </div>
              ) : bookingProvider.role === 'vet' && modalVetCategory === 'treatment' ? (
                <div>
                  <label className="text-sm font-bold text-[#102A28] flex items-center gap-1.5 mb-1.5">
                    <Clock className="w-4 h-4 text-[#0F766E]" />
                    Thời lượng khám &amp; điều trị
                  </label>
                  <select
                    value={modalDurationHours}
                    onChange={(e) => setModalDurationHours(Number(e.target.value))}
                    className="w-full px-3.5 py-2 rounded border border-[#CFECE6] text-sm bg-white text-[#102A28] tabular-nums"
                  >
                    <option value={1}>1 giờ (Khám &amp; xử lý tiêu chuẩn)</option>
                    <option value={1.5}>1.5 giờ (Khám chuyên sâu / truyền dịch)</option>
                    <option value={2}>2 giờ (Theo dõi &amp; chăm sóc tích cực)</option>
                  </select>
                </div>
              ) : (
                <div>
                  <label className="text-sm font-bold text-[#102A28] flex items-center gap-1.5 mb-1.5">
                    <UserCheck className="w-4 h-4 text-[#0F766E]" />
                    Loại dịch vụ
                  </label>
                  <select
                    value={serviceType}
                    onChange={(e) => setServiceType(e.target.value)}
                    className="w-full px-3.5 py-2 rounded border border-[#CFECE6] text-sm bg-white text-[#102A28]"
                  >
                    <option>Chăm sóc &amp; cho ăn tại nhà (60 phút)</option>
                    <option>Trông giữ cả ngày tại nhà</option>
                    <option>Dắt đi dạo &amp; vệ sinh bàn chân</option>
                  </select>
                </div>
              )}
            </div>

            {bookingProvider.role === 'vet' && modalVetCategory === 'vaccine' && (
              <div className="mt-3 space-y-3">
                <div>
                  <label className="text-sm font-bold text-[#102A28] block mb-1.5">
                    Bác sĩ tiêm phòng tại nhà
                  </label>
                  <select
                    value={bookingProvider.id}
                    onChange={(e) => {
                      const nextVet = vaccineCapableVets.find((v) => v.id === e.target.value);
                      if (nextVet) {
                        openBookingFor(nextVet, undefined, {
                          vetCategory: 'vaccine',
                          vaccineId: modalVaccineId,
                        });
                      }
                    }}
                    className="w-full px-3.5 py-2.5 rounded border border-[#CFECE6] text-sm bg-white text-[#102A28]"
                  >
                    {vaccineCapableVets.map((vet) => (
                      <option key={vet.id} value={vet.id}>
                        {vet.name} · {vet.specialty} ({vet.districts.slice(0, 2).join(', ')})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-sm font-bold text-[#102A28] block mb-1.5">
                    Chọn loại thuốc tiêm ngừa / sổ giun (giá theo loại thuốc)
                  </label>
                  <select
                    value={modalVaccineId}
                    onChange={(e) => setModalVaccineId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded border border-[#CFECE6] text-sm bg-white text-[#102A28]"
                  >
                    {VACCINE_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.name} — {formatVnd(opt.priceVnd)}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1.5 text-xs sm:text-sm text-[#4E6B68]">
                    {modalAgeStageObj.scheduleNote}
                  </p>
                </div>
              </div>
            )}

            {bookingProvider.role === 'vet' && modalVetCategory === 'treatment' && (
              <div className="mt-3">
                <label className="text-sm font-bold text-[#102A28] flex items-center gap-1.5 mb-1.5">
                  <UserCheck className="w-4 h-4 text-[#0F766E]" />
                  Nhu cầu khám chữa bệnh
                </label>
                <select
                  value={serviceType}
                  onChange={(e) => setServiceType(e.target.value)}
                  className="w-full px-3.5 py-2 rounded border border-[#CFECE6] text-sm bg-white text-[#102A28]"
                >
                  <option>Khám chữa bệnh tổng quát tại nhà</option>
                  <option>Cấp cứu Khẩn cấp 24/7 tại nhà</option>
                  <option>Kiểm tra khớp / Tiêu hóa / Siêu âm</option>
                </select>
              </div>
            )}

            <div className="mt-4">
              <label className="text-sm font-bold text-[#102A28] flex flex-wrap items-center gap-1.5 mb-2">
                <Clock className="w-4 h-4 text-[#0F766E]" />
                <span>Chọn khung giờ</span>
                {bookingProvider.role === 'vet' && modalVetCategory === 'treatment' && (
                  <span className="text-xs sm:text-sm font-normal text-[#4E6B68]">
                    (Giờ cao điểm tối/đêm có phụ phí cao hơn)
                  </span>
                )}
              </label>
              <div className="flex flex-wrap gap-2">
                {bookingProvider.slots.map((slot) => {
                  const isPast = isSlotPassedInVietnam(slot.time, selectedDate, vnNow);
                  const isSelected = selectedSlot === slot.time && !slot.isBooked && !isPast;
                  const slotTier = getTreatmentTierForTime(slot.time);
                  const isPeak =
                    bookingProvider.role === 'vet' &&
                    modalVetCategory === 'treatment' &&
                    slotTier.surchargeVnd > 0;
                  return (
                    <button
                      key={slot.time}
                      type="button"
                      disabled={isPast}
                      onClick={() => handleSlotClick(bookingProvider, slot, true)}
                      className={`px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold tabular-nums border transition-colors ${
                        isPast
                          ? 'bg-slate-100 border-slate-200 text-slate-400 line-through cursor-not-allowed'
                          : slot.isBooked
                            ? 'bg-slate-50 border-slate-200 text-[#64748B] line-through cursor-pointer'
                            : isSelected
                              ? 'bg-[#0F766E] border-[#0F766E] text-white cursor-pointer'
                              : isPeak
                                ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E] hover:border-[#F59E0B] cursor-pointer'
                                : 'bg-[#F4FBF9] border-[#CFECE6] text-[#102A28] hover:border-[#0F766E] cursor-pointer'
                      }`}
                    >
                      {slot.time}{' '}
                      {isPast
                        ? '(Đã qua)'
                        : slot.isBooked
                          ? '(Kín)'
                          : isPeak
                            ? `(+${formatVnd(slotTier.surchargeVnd)}/h)`
                            : ''}
                    </button>
                  );
                })}
              </div>
              {!selectedSlot && (
                <p className="mt-2 text-xs font-semibold text-[#C2410C]">
                  Hôm nay không còn khung giờ trống nào — hãy chọn Ngày mai ở mục Ngày hẹn phía trên.
                </p>
              )}

              {bookingProvider.role === 'vet' && modalVetCategory === 'treatment' && (
                <div className="mt-2.5 rounded-md bg-[#EBFBF7] border border-[#99F6E4] px-3.5 py-2.5 text-sm text-[#115E59] flex flex-wrap items-center justify-between gap-2 tabular-nums">
                  <span>
                    Khung giờ <strong>{selectedSlot}</strong> ·{' '}
                    <strong>{modalTreatmentTier.label}</strong>
                  </span>
                  <span className="font-bold text-[#0F766E]">
                    {formatVnd(modalHourlyRateVnd)}/giờ × {modalDurationHours} giờ ={' '}
                    {formatVnd(modalCalculatedPriceVnd)}
                  </span>
                </div>
              )}

              {bookedSlotNotice && bookedSlotNotice.provider.id === bookingProvider.id && (
                <div className="mt-3 bg-[#FFF8EB] border border-[#FCD34D] rounded-md p-3 text-sm text-[#78350F] space-y-2">
                  <p className="font-semibold">
                    Khung giờ {bookedSlotNotice.attemptedTime} đã có người đặt trước. Chọn nhanh phương án thay thế:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {bookedSlotNotice.nextAvailableSlot && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSlot(bookedSlotNotice.nextAvailableSlot!);
                          setBookedSlotNotice(null);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-white border border-[#F59E0B] text-xs sm:text-sm font-semibold cursor-pointer"
                      >
                        Đổi sang {bookedSlotNotice.nextAvailableSlot}
                      </button>
                    )}
                    {bookedSlotNotice.alternative247Provider && (
                      <button
                        type="button"
                        onClick={() =>
                          openBookingFor(
                            bookedSlotNotice.alternative247Provider!,
                            bookedSlotNotice.attemptedTime,
                          )
                        }
                        className="px-3 py-1.5 rounded-lg bg-[#C81E2B] text-white text-xs sm:text-sm font-semibold cursor-pointer"
                      >
                        Chuyển sang {bookedSlotNotice.alternative247Provider.name} lúc{' '}
                        {bookedSlotNotice.attemptedTime}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Step 3: Address, Phone & Symptom */}
            <div className="mt-4 space-y-3">
              <div>
                <label className="text-sm font-bold text-[#102A28] flex items-center gap-1.5 mb-1">
                  <MapPin className="w-4 h-4 text-[#0F766E]" />
                  Địa chỉ nhà / Phòng trọ
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded border border-[#CFECE6] bg-[#F3FBF9] text-sm text-[#102A28]"
                  placeholder="Số nhà, đường, quận..."
                />
              </div>

              <div>
                <label className="text-sm font-bold text-[#102A28] flex items-center gap-1.5 mb-1">
                  <Phone className="w-4 h-4 text-[#0F766E]" />
                  Số điện thoại Zalo liên hệ (nhận video bé mỗi 2 tiếng)
                </label>
                <input
                  type="tel"
                  required
                  minLength={6}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded border border-[#CFECE6] bg-[#F3FBF9] text-sm text-[#102A28] tabular-nums"
                  placeholder="09xx xxx xxx"
                />
              </div>

              <div>
                <label className="text-sm font-bold text-[#102A28] block mb-1">
                  Mô tả tình trạng / Lưu ý cho bác sĩ
                </label>
                <textarea
                  rows={3}
                  value={symptomNote}
                  onChange={(e) => setSymptomNote(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded border border-[#CFECE6] bg-[#F3FBF9] text-sm text-[#102A28]"
                  placeholder="Ghi chú triệu chứng, thói quen của bé..."
                />
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-[#CFECE6] flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs sm:text-sm text-[#4E6B68]">
                  {bookingProvider.role === 'vet' && modalVetCategory === 'vaccine'
                    ? `Tổng chi phí (${modalAgeStageObj.label})`
                    : bookingProvider.role === 'vet'
                      ? `Tổng chi phí (${modalDurationHours}h · ${modalTreatmentTier.shortLabel})`
                      : 'Tổng chi phí dự kiến'}
                </p>
                <p className="font-display text-2xl font-bold text-[#0F766E] tabular-nums">
                  {formatVnd(modalCalculatedPriceVnd)}
                </p>
              </div>
              {!customer ? (
                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                  <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#4E6B68]">
                    <Lock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0F766E]" />
                    <span>Đã khóa xác nhận</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenAuthOrPets?.()}
                    className="w-full sm:w-auto justify-center px-4 py-2.5 sm:px-5 sm:py-3 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer text-center"
                  >
                    <LogIn className="w-4 h-4 shrink-0" />
                    <span>Đăng nhập để xác nhận đặt lịch</span>
                  </button>
                </div>
              ) : (
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={`w-full sm:w-auto px-5 py-2.5 sm:px-6 sm:py-3 rounded-xl text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                    emergencyMode
                      ? 'bg-[#C81E2B] hover:bg-[#A81622]'
                      : 'bg-[#0F766E] hover:bg-[#115E59]'
                  } disabled:opacity-60`}
                >
                  {isSubmitting ? 'Đang xác nhận...' : 'Xác nhận đặt lịch'}
                </button>
              )}
            </div>
          </form>
        </div>
      )}
    </section>
  );
};
