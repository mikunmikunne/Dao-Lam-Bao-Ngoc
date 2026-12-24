import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Box,
  ClipboardList,
  Clock,
  MapPin,
  MessageCircleHeart,
  PawPrint,
  Send,
  ShieldAlert,
  Sparkles,
  Stethoscope,
} from 'lucide-react';
import {
  AppModule,
  BookingNeedType,
  BookingQuickSearch,
} from '../types/petCare';
import { PROVIDERS_DATA } from '../data/petCareData';
import { MeoVangBeoCompactIcon } from './MeoVangBeoCompactIcon';
import { HomeServicesRunway } from './HomeServicesRunway';
import { AnimatedPetsHeroScene } from './AnimatedPetsHeroScene';
import { VetServiceAnimatedIcon } from './VetServiceAnimatedIcon';
import homeVetVaccineImg from '../assets/images/home_vet_vaccine_opt.webp';
import homeVetVaccineImgSm from '../assets/images/home_vet_vaccine_sm.webp';
import petVaccineReminderImg from '../assets/images/pet_vaccine_reminder_opt.webp';
import petVaccineReminderImgSm from '../assets/images/pet_vaccine_reminder_sm.webp';
import happyPetsNewClothesImg from '../assets/images/happy_pets_new_clothes_opt.webp';
import happyPetsNewClothesImgSm from '../assets/images/happy_pets_new_clothes_sm.webp';

interface HomeIntentHubProps {
  hasOwnPets: boolean;
  petsCount: number;
  onSelectModule: (module: AppModule) => void;
  onQuickNavigateBooking: (search: BookingQuickSearch) => void;
  onOpenEmergencyBooking: () => void;
  onOpenMascotChat: () => void;
}

export const HomeIntentHub: React.FC<HomeIntentHubProps> = ({
  hasOwnPets,
  petsCount,
  onSelectModule,
  onQuickNavigateBooking,
  onOpenEmergencyBooking,
  onOpenMascotChat,
}) => {
  const [vaccineImgFailed, setVaccineImgFailed] = useState(false);
  const [reminderImgFailed, setReminderImgFailed] = useState(false);
  const [shopImgFailed, setShopImgFailed] = useState(false);
  const [servicesViewMode, setServicesViewMode] = useState<'runway' | 'grid'>('runway');

  const servicesSectionRef = useRef<HTMLDivElement | null>(null);

  const [quickDistrict, setQuickDistrict] = useState<string>('Bình Thạnh');
  const [quickTimePeriod, setQuickTimePeriod] = useState<string>('Đêm 24/7');
  const [quickNeed, setQuickNeed] = useState<BookingNeedType>('vet_checkup');

  const scrollToServices = () => {
    servicesSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const availableDistricts = useMemo(() => {
    const set = new Set<string>();
    PROVIDERS_DATA.forEach((p) => p.districts.forEach((d) => set.add(d)));
    return Array.from(set);
  }, []);

  const handleQuickBookingSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onQuickNavigateBooking({
      district: quickDistrict,
      timePeriod: quickTimePeriod,
      need: quickNeed,
    });
  };

  return (
    <div id="home-intent-hub" className="w-full overflow-x-clip">
      {/* Full-width Warm Healthcare Animated Dog & Cat Hero */}
      <section
        id="home-hero-section"
        aria-label="Giới thiệu Pet Health Care"
        className="w-full bg-gradient-to-br from-[#F7F8F2] via-[#F2F7F0] to-[#FFF4E5]/70 border-b border-[#DCEBDD]"
      >
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 min-h-0 lg:min-h-[calc(100svh-68px)] flex items-center py-4 sm:py-8 lg:py-10">
          <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-7 lg:gap-8 items-center">
            {/* Left Column on desktop / Second on mobile: Title, Description, Explore CTA & Quick-Booking Form */}
            <div className="order-2 lg:order-1 lg:col-span-6 space-y-3.5 sm:space-y-5 relative z-10">
              <div
                className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-1 sm:py-1.5 rounded-full bg-white/95 border border-[#DCEBDD] text-[#244536] text-[11px] sm:text-[13px] font-bold shadow-xs phc-hero-enter"
                style={{ animationDelay: '0.04s' }}
              >
                <PawPrint className="w-3.5 h-3.5 text-[#527A61] shrink-0" />
                <span>Pet Health Care · Bác sĩ thú y tại nhà 24/7</span>
              </div>

              <h1
                className="font-display text-[30px] sm:text-5xl xl:text-[54px] font-extrabold text-[#244536] tracking-tight leading-[1.12] text-balance phc-hero-enter"
                style={{ animationDelay: '0.1s' }}
              >
                <span className="block">Chăm sóc tận tâm</span>
                <span className="block bg-gradient-to-r from-[#244536] via-[#0F766E] to-[#527A61] bg-clip-text text-transparent">
                  Trọn đời bên bạn
                </span>
              </h1>

              <p
                className="text-[13px] sm:text-base text-[#445C52] leading-relaxed max-w-xl font-medium phc-hero-enter"
                style={{ animationDelay: '0.18s' }}
              >
                Chăm sóc sức khỏe thú cưng dễ dàng hơn với dịch vụ bác sĩ thú y tại nhà, tiêm phòng và chăm sóc chuyên nghiệp. Đồng hành cùng bé yêu trong từng khoảnh khắc.
              </p>

              {/* Hero CTA */}
              <div
                className="flex flex-wrap items-center gap-3 phc-hero-enter"
                style={{ animationDelay: '0.26s' }}
              >
                <button
                  id="hero-explore-services-button"
                  name="explore-services"
                  type="button"
                  aria-label="Cuộn xuống xem danh sách dịch vụ Pet Health Care"
                  onClick={scrollToServices}
                  className="px-5 py-2.5 sm:py-3 rounded-2xl bg-white/95 hover:bg-[#DCEBDD]/50 border border-[#C6DEC8] hover:border-[#527A61] text-[#244536] text-sm sm:text-[15px] font-bold inline-flex items-center gap-2 transition-all duration-200 cursor-pointer whitespace-nowrap shadow-xs"
                >
                  <span>Khám phá dịch vụ</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
              </div>

              {/* Preserved User Info & Quick-Booking Form with Prominent Customer Location */}
              <form
                id="home-quick-booking-form"
                onSubmit={handleQuickBookingSubmit}
                aria-label="Bảng thông tin đặt lịch nhanh"
                className="rounded-2xl bg-white/95 backdrop-blur-sm border border-[#CFECE6] p-3 sm:p-4 space-y-2 sm:space-y-3 shadow-[0_16px_36px_-14px_rgba(36,69,54,0.14)] phc-hero-enter"
                style={{ animationDelay: '0.34s' }}
              >
                {/* 1. Customer Location */}
                <label className="block bg-[#F1FAF6] rounded-xl border border-[#BFE3D8] sm:border-2 px-3 py-2 sm:px-4 sm:py-3 focus-within:border-[#0F766E] focus-within:bg-white transition-colors">
                  <span className="flex items-center gap-1.5 sm:gap-2 text-[10.5px] sm:text-[13px] font-bold text-[#0F766E]">
                    <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0F766E] shrink-0" aria-hidden="true" />
                    <span>Vị trí khách hàng</span>
                  </span>
                  <select
                    id="quick-booking-district-select"
                    name="district"
                    value={quickDistrict}
                    onChange={(e) => setQuickDistrict(e.target.value)}
                    className="mt-0.5 sm:mt-1.5 w-full bg-transparent text-xs sm:text-lg font-extrabold text-[#102A28] focus:outline-none cursor-pointer truncate"
                  >
                    <option value="Tất cả">Tất cả khu vực TP.HCM</option>
                    {availableDistricts.map((district) => (
                      <option key={district} value={district}>
                        {district === 'Bình Thạnh'
                          ? 'Bình Thạnh, Thủ Đức'
                          : district}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-2.5">
                  {/* 2. Khoảng thời gian */}
                  <label className="block bg-[#F6FAF5] rounded-xl border border-[#DCEBDD] px-3 py-2 sm:px-3.5 sm:py-2.5 focus-within:border-[#0F766E] transition-colors">
                    <span className="flex items-center gap-1.5 text-[10.5px] sm:text-xs font-bold text-[#4E6B68]">
                      <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#0F766E] shrink-0" aria-hidden="true" />
                      <span>Khoảng thời gian</span>
                    </span>
                    <select
                      id="quick-booking-time-select"
                      name="timePeriod"
                      value={quickTimePeriod}
                      onChange={(e) => setQuickTimePeriod(e.target.value)}
                      className="mt-0.5 sm:mt-1 w-full bg-transparent text-[11px] sm:text-sm font-bold text-[#244536] focus:outline-none cursor-pointer truncate"
                    >
                      <option value="">Mọi khung giờ</option>
                      <option value="Sáng">Buổi sáng (07:00 – 11:30)</option>
                      <option value="Chiều">Buổi chiều (13:00 – 17:30)</option>
                      <option value="Tối">Buổi tối (18:00 – 21:30)</option>
                      <option value="Đêm 24/7">12:00 AM (Đêm 24/7)</option>
                    </select>
                  </label>

                  {/* 3. Lựa chọn nhu cầu muốn đặt lịch */}
                  <label className="block bg-[#F6FAF5] rounded-xl border border-[#DCEBDD] px-3 py-2 sm:px-3.5 sm:py-2.5 focus-within:border-[#0F766E] transition-colors">
                    <span className="flex items-center gap-1.5 text-[10.5px] sm:text-xs font-bold text-[#4E6B68]">
                      <Stethoscope className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#0F766E] shrink-0" aria-hidden="true" />
                      <span>Nhu cầu đặt lịch</span>
                    </span>
                    <select
                      id="quick-booking-need-select"
                      name="need"
                      value={quickNeed}
                      onChange={(e) => setQuickNeed(e.target.value as BookingNeedType)}
                      className="mt-0.5 sm:mt-1 w-full bg-transparent text-[11px] sm:text-sm font-bold text-[#244536] focus:outline-none cursor-pointer truncate"
                    >
                      <option value="vet_checkup">Bác sĩ khám tại nhà</option>
                      <option value="vet_vaccine">Tiêm phòng / Tẩy giun</option>
                      <option value="vet_emergency">Cấp cứu khẩn cấp 24/7</option>
                      <option value="sitter_care">Người trông giữ &amp; Chăm sóc</option>
                    </select>
                  </label>
                </div>

                <button
                  id="quick-booking-submit-button"
                  name="submit-quick-booking"
                  type="submit"
                  aria-label="Tìm bác sĩ và đặt lịch theo nhu cầu đã chọn"
                  className="group relative overflow-hidden w-full py-2.5 sm:py-4 px-3.5 sm:px-6 rounded-xl sm:rounded-2xl bg-gradient-to-r from-[#244536] via-[#0F766E] to-[#527A61] hover:from-[#1C382B] hover:via-[#0D665F] hover:to-[#41644E] text-white text-[11.5px] sm:text-[17px] font-bold sm:font-extrabold inline-flex items-center justify-center gap-1.5 sm:gap-2.5 transition-all duration-200 cursor-pointer shadow-md hover:shadow-lg"
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/25 to-transparent animate-cta-sheen"
                  />
                  <span className="relative z-10">Tìm bác sĩ &amp; Đặt lịch theo nhu cầu</span>
                  <ArrowRight className="relative z-10 w-3.5 h-3.5 sm:w-5 sm:h-5 shrink-0 transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
                </button>
              </form>
            </div>

            {/* Right Column on desktop / First on mobile: Animated Dog & Cat Scene + Floating Cards */}
            <div className="order-1 lg:order-2 lg:col-span-6 relative">
              <AnimatedPetsHeroScene
                onBookNow={() => onSelectModule('booking')}
                onOpenShop={() => onSelectModule('shop3d')}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Container below Hero */}
      <section
        id="home-services-section"
        ref={servicesSectionRef}
        className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-20 scroll-mt-20"
      >
      {/* 4 Interactive Services: Depth Runway (Default) or Classic Grid */}
      {servicesViewMode === 'runway' ? (
        <HomeServicesRunway
          hasOwnPets={hasOwnPets}
          petsCount={petsCount}
          onSelectModule={onSelectModule}
          onOpenEmergencyBooking={onOpenEmergencyBooking}
          onOpenMascotChat={onOpenMascotChat}
          onSwitchToGrid={() => setServicesViewMode('grid')}
        />
      ) : (
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-[#4E6B68]">
              Đang hiển thị dạng lưới (<strong className="text-[#102A28]">4 dịch vụ chính</strong>)
            </p>
            <button
              id="services-switch-runway-button"
              name="switch-services-runway-view"
              type="button"
              aria-label="Chuyển sang xem trình chiếu tương tác 4 dịch vụ"
              onClick={() => setServicesViewMode('runway')}
              className="px-3.5 py-2 rounded-xl border border-[#CFECE6] bg-white hover:border-[#0F766E] hover:bg-[#F2FBF8] text-xs sm:text-sm font-semibold text-[#102A28] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
              <span>Xem trình chiếu tương tác</span>
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Card 1: Booking Vet / Sitter */}
        <div className="bg-white/95 rounded-md border border-[#CFECE6] p-6 shadow-sm shadow-teal-900/5 hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2 mb-4">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#F0FDFA] via-[#FFF7ED] to-[#F5F3FF] border border-[#CFECE6] flex items-center justify-center shrink-0">
                <VetServiceAnimatedIcon variant="checkup" className="w-10 h-10" />
              </div>
              <span className="text-xs font-semibold text-[#C81E2B] flex items-center gap-1 whitespace-nowrap">
                <ShieldAlert className="w-3.5 h-3.5" />
                Khẩn cấp 24/7
              </span>
            </div>
            <h2 className="font-display text-2xl font-extrabold text-[#102A28] leading-snug">
              Đặt Bác sĩ / Người trông giữ tại nhà
            </h2>
            {!vaccineImgFailed && (
              <div className="mt-4 rounded-md overflow-hidden border border-[#CFECE6] bg-[#F2FBF8] h-44 sm:h-40 lg:h-32">
                <img
                  src={homeVetVaccineImg}
                  srcSet={`${homeVetVaccineImgSm} 280w, ${homeVetVaccineImg} 480w`}
                  sizes="(min-width: 1024px) 260px, (min-width: 640px) 44vw, 90vw"
                  width={480}
                  height={358}
                  loading="lazy"
                  decoding="async"
                  alt="Bác sĩ thú y tiêm phòng nhẹ nhàng cho thú cưng tại nhà"
                  referrerPolicy="no-referrer"
                  onError={() => setVaccineImgFailed(true)}
                  className="w-full h-full object-cover object-[center_35%]"
                />
              </div>
            )}
          </div>
          <div className="mt-6 pt-4 border-t border-[#E2F4EF] flex items-center justify-between gap-2">
            <button
              id="service-card-book-now-button"
              name="open-booking-page"
              type="button"
              aria-label="Mở trang đặt lịch bác sĩ và người trông giữ"
              onClick={() => onSelectModule('booking')}
              className="text-sm font-semibold text-[#0F766E] hover:text-[#115E59] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <span>Đặt lịch ngay</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              id="service-card-emergency-button"
              name="open-emergency-booking"
              type="button"
              aria-label="Mở đặt lịch cấp cứu thú y 24/7"
              onClick={onOpenEmergencyBooking}
              className="px-3 py-1.5 rounded-xl bg-[#FFF0F1] text-[#C81E2B] hover:bg-[#C81E2B] hover:text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Cấp cứu ngay
            </button>
          </div>
        </div>

        {/* Card 2: Health Profile & Reminders */}
        <button
          id="service-card-profiles-button"
          name="open-profiles-page"
          type="button"
          aria-label="Mở hồ sơ sức khỏe và lịch nhắc tiêm phòng"
          onClick={() => onSelectModule('profiles')}
          className="text-left bg-white/95 rounded-md border border-[#CFECE6] p-6 shadow-sm shadow-teal-900/5 hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between cursor-pointer group"
        >
          <div>
            <div className="flex items-start justify-between gap-2 mb-4">
              <div className="w-12 h-12 rounded-md bg-[#E6F8F4] text-[#0F766E] flex items-center justify-center shrink-0">
                <ClipboardList className="w-6 h-6" />
              </div>
              <span className="text-xs font-medium text-[#4E6B68] tabular-nums">
                {hasOwnPets ? `${petsCount} hồ sơ của bạn` : 'Ví dụ mẫu · Bé Bi'}
              </span>
            </div>
            <h2 className="font-display text-2xl font-extrabold text-[#102A28] leading-snug">
              Hồ sơ Sức khỏe & Nhắc lịch
            </h2>
            {!reminderImgFailed && (
              <div className="mt-4 rounded-md overflow-hidden border border-[#CFECE6] bg-[#F2FBF8] h-44 sm:h-40 lg:h-32">
                <img
                  src={petVaccineReminderImg}
                  srcSet={`${petVaccineReminderImgSm} 280w, ${petVaccineReminderImg} 480w`}
                  sizes="(min-width: 1024px) 260px, (min-width: 640px) 44vw, 90vw"
                  width={480}
                  height={358}
                  loading="lazy"
                  decoding="async"
                  alt="Minh họa lịch nhắc tái tiêm phòng và sổ sức khỏe thú cưng"
                  referrerPolicy="no-referrer"
                  onError={() => setReminderImgFailed(true)}
                  className="w-full h-full object-cover object-[center_45%]"
                />
              </div>
            )}
          </div>
          <div className="mt-6 pt-4 border-t border-[#E2F4EF] flex items-center justify-between">
            <span className="text-sm font-semibold text-[#0F766E] group-hover:translate-x-0.5 transition-transform inline-flex items-center gap-1.5">
              <span>Mở sổ sức khỏe</span>
              <ArrowRight className="w-4 h-4" />
            </span>
          </div>
        </button>

        {/* Card 3: Ask Mèo Hồng AI */}
        <button
          id="service-card-ai-chat-button"
          name="open-ai-assistant"
          type="button"
          aria-label="Mở trợ lý Mèo Hồng AI"
          onClick={onOpenMascotChat}
          className="text-left bg-white/95 rounded-md border border-[#CFECE6] p-6 shadow-sm shadow-teal-900/5 hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between cursor-pointer group"
        >
          <div>
            <div className="flex items-start justify-between gap-2 mb-4">
              <div className="w-12 h-12 rounded-md bg-[#E6F8F4] text-[#0F766E] flex items-center justify-center shrink-0">
                <MessageCircleHeart className="w-6 h-6" />
              </div>
              <span className="text-xs font-medium text-[#4E6B68]">
                Tham khảo chuẩn Thú y
              </span>
            </div>
            <h2 className="font-display text-2xl font-extrabold text-[#102A28] leading-snug">
              Hỏi Trợ lý Mèo Hồng AI
            </h2>
            <div
              aria-hidden="true"
              className="mt-4 rounded-md overflow-hidden border border-[#CFECE6] bg-[#F8FCFB] h-44 sm:h-40 lg:h-32 flex flex-col justify-between shadow-inner"
            >
              {/* Mini Real Chat Header */}
              <div className="bg-[#0F766E] text-white px-2.5 py-1.5 flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <div className="w-5 h-5 rounded-md bg-white flex items-center justify-center shrink-0 overflow-hidden">
                    <div className="scale-[0.46] origin-center">
                      <MeoVangBeoCompactIcon facingRight={true} />
                    </div>
                  </div>
                  <span className="text-[10px] font-bold truncate">
                    Trợ lý Mèo Hồng AI
                  </span>
                </div>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 shrink-0" />
              </div>

              {/* Mini Real Chat Messages */}
              <div className="flex-1 px-2.5 py-1.5 space-y-1.5 overflow-hidden flex flex-col justify-center">
                <div className="ml-auto max-w-[85%] rounded rounded-br-sm bg-[#0F766E] text-white px-2 py-1 text-[9.5px] leading-tight font-medium">
                  Bé mèo bỏ ăn, nôn nhẹ thì sao ạ?
                </div>
                <div className="mr-auto max-w-[92%] rounded rounded-bl-sm bg-white border border-[#CFECE6] text-[#102A28] px-2 py-1 text-[9.5px] leading-tight">
                  Meow! Cho bé nhịn ăn 4h, theo dõi thêm nha.
                </div>
              </div>

              {/* Mini Real Chat Input Strip */}
              <div className="px-2.5 py-1 border-t border-[#E2F4EF] bg-white flex items-center justify-between gap-1.5">
                <span className="text-[9px] text-[#4E6B68] truncate">
                  Nhập triệu chứng của bé...
                </span>
                <span className="w-4 h-4 rounded-md bg-[#0F766E] text-white flex items-center justify-center shrink-0">
                  <Send className="w-2.5 h-2.5" />
                </span>
              </div>
            </div>
          </div>
          <div className="mt-6 pt-4 border-t border-[#E2F4EF] flex items-center justify-between">
            <span className="text-sm font-semibold text-[#0F766E] group-hover:translate-x-0.5 transition-transform inline-flex items-center gap-1.5">
              <span>Trò chuyện ngay</span>
              <ArrowRight className="w-4 h-4" />
            </span>
          </div>
        </button>

        {/* Card 4: 3D Accessories Store */}
        <button
          id="service-card-shop-3d-button"
          name="open-shop-3d-page"
          type="button"
          aria-label="Mở gian hàng phụ kiện và phòng thử đồ 3D"
          onClick={() => onSelectModule('shop3d')}
          className="text-left bg-white/95 rounded-md border border-[#CFECE6] p-6 shadow-sm shadow-teal-900/5 hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col justify-between cursor-pointer group"
        >
          <div>
            <div className="flex items-start justify-between gap-2 mb-4">
              <div className="w-12 h-12 rounded-md bg-[#E6F8F4] text-[#0F766E] flex items-center justify-center shrink-0">
                <Box className="w-6 h-6" />
              </div>
            </div>
            <h2 className="font-display text-2xl font-extrabold text-[#102A28] leading-snug">
              Gian hàng Phụ kiện & Thử đồ 3D
            </h2>
            {!shopImgFailed && (
              <div className="mt-4 rounded-md overflow-hidden border border-[#CFECE6] bg-[#F2FBF8] h-44 sm:h-40 lg:h-32">
                <img
                  src={happyPetsNewClothesImg}
                  srcSet={`${happyPetsNewClothesImgSm} 280w, ${happyPetsNewClothesImg} 480w`}
                  sizes="(min-width: 1024px) 260px, (min-width: 640px) 44vw, 90vw"
                  width={480}
                  height={358}
                  loading="lazy"
                  decoding="async"
                  alt="Chú chó và mèo hạnh phúc khi mặc áo mới"
                  referrerPolicy="no-referrer"
                  onError={() => setShopImgFailed(true)}
                  className="w-full h-full object-cover object-[center_35%]"
                />
              </div>
            )}
          </div>
          <div className="mt-6 pt-4 border-t border-[#E2F4EF] flex items-center justify-between">
            <span className="text-sm font-semibold text-[#0F766E] group-hover:translate-x-0.5 transition-transform inline-flex items-center gap-1.5">
              <span>Vào phòng thử 3D</span>
              <ArrowRight className="w-4 h-4" />
            </span>
          </div>
        </button>
          </div>
        </div>
      )}

      </section>
    </div>
  );
};
