export type AppModule = 'home' | 'booking' | 'profiles' | 'shop3d' | 'petcat';

export type Species = 'cat' | 'dog';
export type AgeGroup = 'young' | 'adult' | 'senior';

export type PetModelBreed =
  | 'golden_dog'
  | 'corgi_dog'
  | 'poodle_dog'
  | 'husky_dog'
  | 'gray_cat'
  | 'calico_cat'
  | 'orange_tabby'
  | 'ragdoll_cat';

export interface CustomerAccount {
  uid: string;
  displayName: string;
  email: string;
  notificationEmail?: string;
  linkedGoogleEmail?: string;
  phone?: string;
  address?: string;
  avatarUrl?: string;
  authProviders?: Array<'google' | 'password'>;
  hasPassword?: boolean;
  googleSyncedAt?: string;
}

export interface HealthLogEntry {
  id: string;
  date: string; // YYYY-MM-DD HH:mm
  tag: 'eating_well' | 'loss_of_appetite' | 'vomiting' | 'diarrhea' | 'limping_lethargic';
  tagLabel: string;
  note: string;
  severity: 'good' | 'warning' | 'urgent';
}

export interface PetReminder {
  id: string;
  title: string;
  category: 'vaccine' | 'deworm' | 'checkup';
  dueDate: string; // YYYY-MM-DD
  status: 'upcoming_soon' | 'on_schedule' | 'completed';
  note?: string;
}

export interface PetProfile {
  id: string;
  name: string;
  species: Species;
  breed: string;
  ageYears: number;
  ageLabel: string;
  ageGroup: AgeGroup;
  weightKg: number;
  heightCm?: number;
  avatarVariant: 'calico' | 'gray_cat' | 'golden_dog' | 'default_pet';
  avatarUrl?: string;
  avatarSrcSet?: string;
  medicalNotes: string;
  adoptedDate: string; // YYYY-MM-DD
  birthdayDate: string; // MM-DD
  birthDate?: string; // YYYY-MM-DD
  logs: HealthLogEntry[];
  reminders: PetReminder[];
  isExample?: boolean;
}

export interface TimeSlot {
  time: string;
  period: 'Sáng' | 'Chiều' | 'Tối' | 'Đêm 24/7';
  isBooked: boolean;
}

export interface SpecialistReview {
  id: string;
  author: string;
  petName: string;
  rating: number;
  comment: string;
  date: string;
}

export type VetServiceCategory = 'vaccine' | 'treatment';

export type VaccineAgeStageId =
  | '1_2_months'
  | '3_4_months'
  | '5_11_months'
  | '12_plus_months';

export interface VaccineAgeStage {
  id: VaccineAgeStageId;
  label: string;
  subtitle: string;
  scheduleNote: string;
}

export interface VaccineOption {
  id: string;
  name: string;
  brandOrigin: string;
  species: 'cat' | 'dog' | 'both';
  kind: 'vaccine' | 'deworm' | 'combo';
  recommendedAges: VaccineAgeStageId[];
  priceVnd: number;
  description: string;
  imageUrl?: string;
  secondaryImageUrl?: string;
}

export type TreatmentTierId = 'standard' | 'peak_evening' | 'peak_night';

export interface TreatmentHourTier {
  id: TreatmentTierId;
  label: string;
  shortLabel: string;
  timeRangeLabel: string;
  surchargeVnd: number;
  note: string;
}

export interface ServiceProvider {
  id: string;
  role: 'vet' | 'sitter';
  vetCapabilities?: VetServiceCategory[];
  name: string;
  title: string;
  specialty: string;
  experienceYears: number;
  verified: boolean;
  is247: boolean;
  etaMinutes: string;
  districts: string[];
  rating: number;
  reviewCount: number;
  priceVnd: number;
  priceNote: string;
  avatarUrl?: string;
  avatarColor: string;
  avatarHair: string;
  avatarAccent: string;
  bio: string;
  slots: TimeSlot[];
  reviews: SpecialistReview[];
}

export interface BookingRecord {
  id: string;
  providerId: string;
  providerName: string;
  providerRole: 'vet' | 'sitter';
  serviceType: string;
  isEmergency: boolean;
  petId: string;
  petName: string;
  petSummary: string;
  date: string;
  timeSlot: string;
  address: string;
  phone: string;
  symptomNote: string;
  priceVnd: number;
  status: 'Bác sĩ đang chuẩn bị di chuyển' | 'Đã xác nhận' | 'Đã hoàn thành' | 'Đã hủy';
  etaText: string;
  createdAt: string;
}

export type BookingNeedType =
  | 'vet_checkup'
  | 'vet_vaccine'
  | 'vet_emergency'
  | 'sitter_care';

export interface BookingQuickSearch {
  district: string;
  timePeriod: string;
  need: BookingNeedType;
}

export type AccessoryId =
  | 'collar_bell'
  | 'collar_leather_tag'
  | 'collar_ribbon_pastel'
  | 'collar_reflective_sport'
  | 'hoodie_orange'
  | 'outfit_tet'
  | 'outfit_christmas'
  | 'outfit_raincoat'
  | 'leash_harness_y'
  | 'leash_retractable'
  | 'party_hat'
  | 'sunglasses'
  | 'bowtie'
  | 'space_backpack'
  | 'tuxedo_velvet'
  | 'coat_trench_beige'
  | 'dress_silk_pearl'
  | 'scarf_cashmere_winter'
  | 'beret_paris_wool'
  | 'kimono_spring_sakura'
  | 'shirt_linen_summer'
  | 'sweater_cable_emerald'
  | 'cape_velvet_midautumn'
  | 'collar_pearl_velvet';

export type PetSize = 'S' | 'M' | 'L';

export interface ProductItem {
  id: AccessoryId;
  name: string;
  category: string;
  priceVnd: number;
  material: string;
  description: string;
  sizes: PetSize[];
  accentColor: string;
  imageUrl?: string;
}

export interface CartItem {
  productId: AccessoryId;
  name: string;
  size: PetSize;
  priceVnd: number;
  quantity: number;
  fittedOn: PetModelBreed;
}

export type UrgencyLevel = 'green' | 'yellow' | 'red';

export interface TriageResult {
  urgency: UrgencyLevel;
  urgencyTitle: string;
  summary: string;
  doList: string[];
  dontList: string[];
  recommendEmergencyBooking: boolean;
  suggestedSymptomText: string;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'cat';
  text: string;
  timestamp: string;
  needsPetContext?: boolean;
  isError?: boolean;
  triage?: TriageResult;
  serviceInfo?: {
    title: string;
    points: string[];
    ctaLabel?: string;
    ctaModule?: AppModule;
    ctaEmergency?: boolean;
  };
}

export interface AiQuotaState {
  maxQuestions: number;
  windowHours: number;
  usedCount: number;
  remainingQuestions: number;
  resetAtMs: number | null;
  timestamps: number[];
}

export interface ToastItem {
  id: string;
  message: string;
  tone: 'success' | 'info' | 'urgent';
}

export interface PetRewardState {
  date: string;
  strokesToday: number;
  claimsToday: number;
  maxDailyMilestones: number;
  strokesPerMilestone: number;
  vndPerMilestone: number;
  maxDailyVnd: number;
  balanceVnd: number;
  totalStrokesAllTime: number;
}

export interface DetailedShippingAddress {
  city: string;
  district: string;
  ward: string;
  streetAddress: string;
  deliveryNote?: string;
  fullAddress: string;
}

export type ShopOrderStatus =
  | 'Chờ xác nhận'
  | 'Đang đóng gói'
  | 'Đang giao hàng'
  | 'Đã giao hàng'
  | 'Đã hủy';

export interface ShopOrderItem {
  productId: AccessoryId;
  name: string;
  size: PetSize;
  quantity: number;
  unitPriceVnd: number;
  lineTotalVnd: number;
  fittedOn?: PetModelBreed;
}

export interface ShopOrderRecord {
  orderCode: string;
  customerUid?: string;
  customerName: string;
  customerPhone: string;
  shippingAddress: DetailedShippingAddress;
  items: ShopOrderItem[];
  subtotalVnd: number;
  discountVnd: number;
  totalAmountVnd: number;
  paymentMethod: 'VietQR';
  transactionRef: string;
  status: ShopOrderStatus;
  createdAt: string;
  createdAtMs: number;
  updatedAt?: string;
}

