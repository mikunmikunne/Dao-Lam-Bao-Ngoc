import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
} from 'lucide-react';
import {
  AccessoryId,
  AiQuotaState,
  AppModule,
  BookingQuickSearch,
  BookingRecord,
  CartItem,
  CustomerAccount,
  DetailedShippingAddress,
  HealthLogEntry,
  PetModelBreed,
  PetProfile,
  PetReminder,
  PetRewardState,
  PetSize,
  ProductItem,
  ShopOrderItem,
  ShopOrderRecord,
  ShopOrderStatus,
  ToastItem,
} from './types/petCare';
import { EXAMPLE_PET, PRODUCTS_DATA, PROVIDERS_DATA } from './data/petCareData';
import { formatNowTime } from './utils/formatters';
import { Header } from './components/Header';
import { SiteFooter } from './components/SiteFooter';
import { HomePage } from './pages/HomePage';
import {
  ROUTE_MAP,
  getModuleFromPathname,
  syncDocumentRouteMetadata,
} from './config/routes';

function isChunkLoadError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  return (
    /Failed to fetch dynamically imported module/i.test(msg) ||
    /Importing a module script failed/i.test(msg) ||
    /Loading chunk .* failed/i.test(msg) ||
    /ChunkLoadError/i.test(msg)
  );
}

function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
) {
  return lazy(async () => {
    try {
      return await factory();
    } catch (firstErr) {
      if (!isChunkLoadError(firstErr)) {
        throw firstErr;
      }
      await new Promise((r) => window.setTimeout(r, 400));
      return await factory();
    }
  });
}

const BookingPage = lazyWithRetry(() =>
  import('./pages/BookingPage').then((m) => ({ default: m.BookingPage })),
);
const ProfilesPage = lazyWithRetry(() =>
  import('./pages/ProfilesPage').then((m) => ({ default: m.ProfilesPage })),
);
const Shop3DPage = lazyWithRetry(() =>
  import('./pages/Shop3DPage').then((m) => ({ default: m.Shop3DPage })),
);
const PetCatPage = lazyWithRetry(() =>
  import('./pages/PetCatPage').then((m) => ({ default: m.PetCatPage })),
);
const CartDrawer = lazyWithRetry(() =>
  import('./components/CartDrawer').then((m) => ({ default: m.CartDrawer })),
);
const MeoVangBeoAssistant = lazyWithRetry(() =>
  import('./components/MeoVangBeoAssistant').then((m) => ({ default: m.MeoVangBeoAssistant })),
);
const AuthAndPetModal = lazyWithRetry(() =>
  import('./components/AuthAndPetModal').then((m) => ({ default: m.AuthAndPetModal })),
);

const ModuleFallback = () => (
  <div
    id="route-loading-fallback"
    role="status"
    aria-live="polite"
    className="max-w-7xl mx-auto px-4 sm:px-6 py-16 flex items-center justify-center"
  >
    <div className="px-5 py-3 rounded-md border border-[#CFECE6] bg-[#F6FCFA] text-sm font-semibold text-[#0F766E]">
      Đang tải nội dung...
    </div>
  </div>
);

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const DEFAULT_PET_REWARD_STATE: PetRewardState = {
  date: '',
  strokesToday: 0,
  claimsToday: 0,
  maxDailyMilestones: 5,
  strokesPerMilestone: 100,
  vndPerMilestone: 300,
  maxDailyVnd: 1500,
  balanceVnd: 0,
  totalStrokesAllTime: 0,
};

const DEFAULT_AI_QUOTA_STATE: AiQuotaState = {
  maxQuestions: 19,
  windowHours: 6,
  usedCount: 0,
  remainingQuestions: 19,
  resetAtMs: null,
  timestamps: [],
};

interface AuthPayloadResponse {
  authenticated?: boolean;
  customer?: CustomerAccount | null;
  pets?: PetProfile[];
  bookings?: BookingRecord[];
  aiQuotaTimestamps?: number[];
  error?: string;
  message?: string;
}

export default function App() {
  const [activeModule, setActiveModule] = useState<AppModule>(() =>
    typeof window !== 'undefined' ? getModuleFromPathname(window.location.pathname) : 'home',
  );

  // Cookie-session Auth & Account state
  const [customer, setCustomer] = useState<CustomerAccount | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Account pets & bookings
  const [userPets, setUserPets] = useState<PetProfile[]>([]);
  const [userBookings, setUserBookings] = useState<BookingRecord[]>([]);

  // Local guest preview state (Bé Bi example)
  const [examplePet, setExamplePet] = useState<PetProfile>(EXAMPLE_PET);

  const [activePetId, setActivePetId] = useState<string>(EXAMPLE_PET.id);
  const [cart, setCart] = useState<CartItem[]>(() =>
    readStorage<CartItem[]>('phc_cart_v1', []),
  );
  const [shopOrders, setShopOrders] = useState<ShopOrderRecord[]>(() =>
    readStorage<ShopOrderRecord[]>('phc_shop_orders_v1', []),
  );
  const [openShopOrdersKey, setOpenShopOrdersKey] = useState<number>(0);

  const [emergencyMode, setEmergencyMode] = useState<boolean>(false);
  const [prefilledSymptom, setPrefilledSymptom] = useState<string>('');
  const [bookingPreset, setBookingPreset] = useState<(BookingQuickSearch & { key: number }) | null>(null);
  const [openBookingHistoryKey, setOpenBookingHistoryKey] = useState<number>(0);
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [isChatOpen, setIsChatOpen] = useState<boolean>(false);
  const [mascotReady, setMascotReady] = useState<boolean>(false);
  const [pendingChatPrompt, setPendingChatPrompt] = useState<string | null>(null);
  const [showAuthPetModal, setShowAuthPetModal] = useState<boolean>(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const [rewardToken, setRewardToken] = useState<string>(() =>
    readStorage<string>('phc_pet_reward_token_v1', ''),
  );
  const [rewardState, setRewardState] = useState<PetRewardState>(DEFAULT_PET_REWARD_STATE);
  const rewardTokenRef = useRef<string>(rewardToken);
  const strokeSyncQueueRef = useRef<Promise<unknown>>(Promise.resolve());

  const [aiQuotaToken, setAiQuotaToken] = useState<string>(() =>
    readStorage<string>('phc_meo_quota_token_v1', ''),
  );
  const [aiQuotaState, setAiQuotaState] = useState<AiQuotaState>(DEFAULT_AI_QUOTA_STATE);
  const aiQuotaTokenRef = useRef<string>(aiQuotaToken);

  const showToast = (message: string, tone: ToastItem['tone'] = 'success') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  };

  useEffect(() => {
    try {
      window.localStorage.setItem('phc_cart_v1', JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      window.localStorage.setItem('phc_shop_orders_v1', JSON.stringify(shopOrders));
    } catch {
      // Ignore storage quota errors
    }
  }, [shopOrders]);

  useEffect(() => {
    if (!customer) return;
    let cancelled = false;
    fetch('/api/shop-orders', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { orders?: ShopOrderRecord[] } | null) => {
        if (cancelled || !Array.isArray(data?.orders)) return;
        setShopOrders((prev) => {
          const merged = new Map<string, ShopOrderRecord>();
          prev.forEach((o) => merged.set(o.orderCode, o));
          data.orders!.forEach((o) => merged.set(o.orderCode, o));
          return Array.from(merged.values()).sort(
            (a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0),
          );
        });
      })
      .catch(() => {
        // Non-blocking order sync
      });
    return () => {
      cancelled = true;
    };
  }, [customer?.uid]);

  const handleUpdateReward = (nextState: PetRewardState, nextToken: string) => {
    rewardTokenRef.current = nextToken;
    setRewardToken(nextToken);
    setRewardState(nextState);
    try {
      window.localStorage.setItem('phc_pet_reward_token_v1', JSON.stringify(nextToken));
    } catch {
      // Ignore storage quota errors
    }
  };

  const reconcileAiQuotaWithServer = async (extraTimestamps?: number[]) => {
    try {
      const res = await fetch('/api/meo-hong/sync-quota', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PetHealthCareClient',
        },
        body: JSON.stringify({
          quotaToken: aiQuotaTokenRef.current,
          firestoreTimestamps: extraTimestamps,
        }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        quota?: AiQuotaState;
        quotaToken?: string;
      };
      if (data?.quota && typeof data.quotaToken === 'string') {
        handleUpdateAiQuota(data.quota, data.quotaToken, true);
      }
    } catch {
      // Best-effort AI quota sync
    }
  };

  const handleUpdateAiQuota = (
    nextQuota: AiQuotaState,
    nextToken: string,
    skipAccountSync = false,
  ) => {
    aiQuotaTokenRef.current = nextToken;
    setAiQuotaToken(nextToken);
    setAiQuotaState(nextQuota);
    try {
      window.localStorage.setItem('phc_meo_quota_token_v1', JSON.stringify(nextToken));
    } catch {
      // Ignore storage quota errors
    }
    if (!skipAccountSync && customer) {
      void reconcileAiQuotaWithServer(nextQuota.timestamps);
    }
  };

  const syncLegacyFirebaseIfMatched = async (acc: CustomerAccount) => {
    try {
      const { clearLegacyFirebaseSyncCache, harvestLegacyFirebaseGoogleData } =
        await import('./firebase');
      const legacy = await harvestLegacyFirebaseGoogleData();
      if (!legacy) return;

      const emailSet = new Set(
        [acc.email, acc.linkedGoogleEmail]
          .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
          .map((v) => v.trim().toLowerCase()),
      );
      if (!emailSet.has(legacy.legacyEmail.trim().toLowerCase())) {
        return;
      }

      const hasData =
        legacy.pets.length > 0 ||
        legacy.bookings.length > 0 ||
        Boolean(legacy.phone) ||
        legacy.aiQuotaTimestamps.length > 0;

      if (!hasData) {
        clearLegacyFirebaseSyncCache();
        return;
      }

      const res = await fetch('/api/account/sync-legacy', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PetHealthCareClient',
        },
        body: JSON.stringify(legacy),
      });
      if (!res.ok) return;

      const data = (await res.json()) as {
        customer?: CustomerAccount;
        pets?: PetProfile[];
        bookings?: BookingRecord[];
        aiQuotaTimestamps?: number[];
        importedPets?: number;
        importedBookings?: number;
      };

      if (data.customer) setCustomer(data.customer);
      if (Array.isArray(data.pets)) setUserPets(data.pets);
      if (Array.isArray(data.bookings)) setUserBookings(data.bookings);
      clearLegacyFirebaseSyncCache();

      if (Array.isArray(data.aiQuotaTimestamps) && data.aiQuotaTimestamps.length > 0) {
        void reconcileAiQuotaWithServer(data.aiQuotaTimestamps);
      }

      if ((data.importedPets || 0) > 0 || (data.importedBookings || 0) > 0) {
        showToast(
          'Đã tự động đồng bộ hồ sơ thú cưng & lịch hẹn từ tài khoản Google trước đó!',
          'success',
        );
      }
    } catch {
      // Non-blocking legacy migration
    }
  };

  const applyAuthenticatedPayload = (data: AuthPayloadResponse) => {
    const nextCustomer = data.customer || null;
    const nextPets = Array.isArray(data.pets) ? data.pets : [];
    const nextBookings = Array.isArray(data.bookings) ? data.bookings : [];

    setCustomer(nextCustomer);
    setUserPets(nextPets);
    setUserBookings(nextBookings);
    setAuthError(null);

    if (nextCustomer) {
      if (Array.isArray(data.aiQuotaTimestamps) && data.aiQuotaTimestamps.length > 0) {
        void reconcileAiQuotaWithServer(data.aiQuotaTimestamps);
      }
      void syncLegacyFirebaseIfMatched(nextCustomer);
    } else {
      setActivePetId(EXAMPLE_PET.id);
    }
  };

  const refreshSession = async (toastMessage?: string): Promise<boolean> => {
    try {
      const res = await fetch('/api/auth/me', {
        credentials: 'include',
      });
      if (!res.ok) return false;
      const data = (await res.json()) as AuthPayloadResponse;
      if (!data.authenticated || !data.customer) {
        setCustomer(null);
        setUserPets([]);
        setUserBookings([]);
        setActivePetId(EXAMPLE_PET.id);
        return false;
      }
      applyAuthenticatedPayload(data);
      if (toastMessage) {
        showToast(toastMessage, 'success');
      }
      return true;
    } catch {
      return false;
    }
  };

  const initialStatusLoadedRef = useRef({
    reward: false,
    quota: false,
    session: false,
  });

  const loadPetRewardStatus = () => {
    if (initialStatusLoadedRef.current.reward) return;
    initialStatusLoadedRef.current.reward = true;
    fetch('/api/pet-cat/status', {
      headers: rewardTokenRef.current
        ? { 'x-pet-reward-token': rewardTokenRef.current }
        : undefined,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { state?: PetRewardState; rewardToken?: string } | null) => {
        if (!data?.state || typeof data.rewardToken !== 'string') return;
        handleUpdateReward(data.state, data.rewardToken);
      })
      .catch(() => {
        initialStatusLoadedRef.current.reward = false;
      });
  };

  const loadAiQuotaStatus = () => {
    if (initialStatusLoadedRef.current.quota) return;
    initialStatusLoadedRef.current.quota = true;
    fetch('/api/meo-hong/status', {
      credentials: 'include',
      headers: aiQuotaTokenRef.current
        ? { 'x-meo-quota-token': aiQuotaTokenRef.current }
        : undefined,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { quota?: AiQuotaState; quotaToken?: string } | null) => {
        if (!data?.quota || typeof data.quotaToken !== 'string') return;
        handleUpdateAiQuota(data.quota, data.quotaToken, true);
      })
      .catch(() => {
        initialStatusLoadedRef.current.quota = false;
      });
  };

  // Defer background status/session checks out of the critical request chain:
  // fire immediately on first user interaction or after initial load settles.
  useEffect(() => {
    let cancelled = false;
    let sessionTriggered = false;
    let secondaryTriggered = false;
    let sessionTimer = 0;
    let secondaryTimer = 0;

    const runSession = () => {
      if (cancelled || sessionTriggered || initialStatusLoadedRef.current.session) return;
      sessionTriggered = true;
      initialStatusLoadedRef.current.session = true;
      void refreshSession();
    };
    const runSecondary = () => {
      if (cancelled || secondaryTriggered) return;
      secondaryTriggered = true;
      loadPetRewardStatus();
      loadAiQuotaStatus();
    };
    const onFirstInteraction = () => {
      runSession();
      runSecondary();
      cleanupListeners();
    };
    const cleanupListeners = () => {
      window.removeEventListener('pointerdown', onFirstInteraction);
      window.removeEventListener('keydown', onFirstInteraction);
      window.removeEventListener('touchstart', onFirstInteraction);
      window.removeEventListener('scroll', onFirstInteraction);
    };

    window.addEventListener('pointerdown', onFirstInteraction, { once: true, passive: true });
    window.addEventListener('keydown', onFirstInteraction, { once: true, passive: true });
    window.addEventListener('touchstart', onFirstInteraction, { once: true, passive: true });
    window.addEventListener('scroll', onFirstInteraction, { once: true, passive: true });

    const scheduleFallbacks = () => {
      sessionTimer = window.setTimeout(runSession, 4200);
      secondaryTimer = window.setTimeout(runSecondary, 5200);
    };
    if (document.readyState === 'complete') {
      scheduleFallbacks();
    } else {
      window.addEventListener('load', scheduleFallbacks, { once: true });
    }

    return () => {
      cancelled = true;
      cleanupListeners();
      window.removeEventListener('load', scheduleFallbacks);
      window.clearTimeout(sessionTimer);
      window.clearTimeout(secondaryTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Defer mounting the floating assistant mascot until first interaction or post-paint idle
  useEffect(() => {
    const activate = () => {
      setMascotReady(true);
      cleanup();
    };
    const cleanup = () => {
      window.removeEventListener('pointerdown', activate);
      window.removeEventListener('touchstart', activate);
      window.removeEventListener('scroll', activate);
    };
    window.addEventListener('pointerdown', activate, { once: true, passive: true });
    window.addEventListener('touchstart', activate, { once: true, passive: true });
    window.addEventListener('scroll', activate, { once: true, passive: true });
    const timer = window.setTimeout(activate, 1200);
    return () => {
      cleanup();
      window.clearTimeout(timer);
    };
  }, []);

  const hasOwnPets = Boolean(customer && userPets.length > 0);
  const displayedPets = hasOwnPets ? userPets : [examplePet];
  const activePet =
    displayedPets.find((p) => p.id === activePetId) || displayedPets[0];
  const displayedBookings = customer ? userBookings : [];
  const activeBookingsCount = displayedBookings.filter(
    (b) => b.status === 'Bác sĩ đang chuẩn bị di chuyển' || b.status === 'Đã xác nhận',
  ).length;
  const cartCount = cart.reduce((acc, item) => acc + item.quantity, 0);

  // Keep activePetId valid when switching between example and user's own pets
  useEffect(() => {
    if (hasOwnPets) {
      if (!userPets.some((p) => p.id === activePetId)) {
        setActivePetId(userPets[0].id);
      }
    } else if (activePetId !== examplePet.id) {
      setActivePetId(examplePet.id);
    }
  }, [hasOwnPets, userPets, activePetId, examplePet.id]);

  useEffect(() => {
    syncDocumentRouteMetadata(activeModule);
  }, [activeModule]);

  useEffect(() => {
    const onPopState = () => {
      const nextModule = getModuleFromPathname(window.location.pathname);
      if (nextModule === 'petcat') {
        loadPetRewardStatus();
      }
      setActiveModule(nextModule);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleNavigate = (module: AppModule) => {
    if (module === 'petcat') {
      loadPetRewardStatus();
    }
    const targetPath = ROUTE_MAP[module].path;
    if (typeof window !== 'undefined' && window.location.pathname !== targetPath) {
      window.history.pushState({ module }, '', targetPath);
    }
    syncDocumentRouteMetadata(module);
    setActiveModule(module);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    if (isCartOpen) {
      loadPetRewardStatus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCartOpen]);

  useEffect(() => {
    if (isChatOpen) {
      loadAiQuotaStatus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isChatOpen]);

  const handleNativeLogin = async (email: string, password: string): Promise<boolean> => {
    if (authLoading) return false;
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PetHealthCareClient',
        },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as AuthPayloadResponse;
      if (!res.ok || !data.customer) {
        setAuthError(data.message || 'Email hoặc mật khẩu chưa chính xác.');
        return false;
      }
      applyAuthenticatedPayload(data);
      showToast(`Đăng nhập thành công! Xin chào ${data.customer.displayName}.`, 'success');
      return true;
    } catch {
      setAuthError('Không thể kết nối máy chủ đăng nhập. Vui lòng thử lại.');
      return false;
    } finally {
      setAuthLoading(false);
    }
  };

  const handleNativeRegister = async (payload: {
    displayName: string;
    email: string;
    password: string;
    phone: string;
    notificationEmail?: string;
  }): Promise<boolean> => {
    if (authLoading) return false;
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PetHealthCareClient',
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as AuthPayloadResponse;
      if (!res.ok || !data.customer) {
        setAuthError(data.message || 'Không thể đăng ký tài khoản.');
        return false;
      }
      applyAuthenticatedPayload(data);
      showToast(
        `Tạo tài khoản thành công! Xin chào ${data.customer.displayName}.`,
        'success',
      );
      return true;
    } catch {
      setAuthError('Không thể kết nối máy chủ đăng ký. Vui lòng thử lại.');
      return false;
    } finally {
      setAuthLoading(false);
    }
  };

  const handleUpdateAccountProfile = async (payload: {
    displayName: string;
    phone: string;
    notificationEmail: string;
  }): Promise<boolean> => {
    if (!customer) return false;
    try {
      const res = await fetch('/api/account/profile', {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PetHealthCareClient',
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        customer?: CustomerAccount;
        message?: string;
      };
      if (!res.ok || !data.customer) {
        showToast(data.message || 'Không thể cập nhật thông tin tài khoản.', 'urgent');
        return false;
      }
      setCustomer(data.customer);
      showToast(
        'Đã lưu số điện thoại & email nhận thông báo tái khám / tiêm phòng!',
        'success',
      );
      return true;
    } catch {
      showToast('Không thể cập nhật thông tin lúc này. Vui lòng thử lại.', 'urgent');
      return false;
    }
  };

  const handleChangeOrSetPassword = async (payload: {
    currentPassword?: string;
    newPassword: string;
  }): Promise<boolean> => {
    if (!customer) return false;
    try {
      const res = await fetch('/api/account/change-password', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PetHealthCareClient',
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        customer?: CustomerAccount;
        message?: string;
      };
      if (!res.ok || !data.customer) {
        showToast(data.message || 'Không thể cập nhật mật khẩu.', 'urgent');
        return false;
      }
      setCustomer(data.customer);
      showToast('Đã cập nhật mật khẩu tài khoản thành công!', 'success');
      return true;
    } catch {
      showToast('Không thể cập nhật mật khẩu lúc này. Vui lòng thử lại.', 'urgent');
      return false;
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'X-Requested-With': 'PetHealthCareClient',
        },
      });
    } catch {
      // Ignore network error during logout cleanup
    }
    setCustomer(null);
    setUserPets([]);
    setUserBookings([]);
    setActivePetId(EXAMPLE_PET.id);
    setShowAuthPetModal(false);
    showToast('Đã đăng xuất tài khoản.', 'info');
  };

  const handleOpenEmergencyBooking = (symptom = '') => {
    setEmergencyMode(true);
    if (symptom) {
      setPrefilledSymptom(symptom);
    }
    setIsChatOpen(false);
    handleNavigate('booking');
  };

  const handleQuickNavigateBooking = (search: BookingQuickSearch) => {
    const isUrgent = search.need === 'vet_emergency' || search.timePeriod === 'Đêm 24/7';
    setEmergencyMode(isUrgent);
    setBookingPreset({ ...search, key: Date.now() });
    handleNavigate('booking');
  };

  const handleCreateBooking = async (
    payload: Omit<BookingRecord, 'id' | 'createdAt'>,
  ): Promise<BookingRecord> => {
    if (!customer) {
      setShowAuthPetModal(true);
      showToast('Vui lòng đăng nhập để xác nhận đặt lịch!', 'info');
      throw new Error('AUTH_REQUIRED');
    }

    const newBooking: BookingRecord = {
      ...payload,
      id: `PHC-${Date.now().toString().slice(-3)}${Math.floor(10 + Math.random() * 89)}`,
      createdAt: formatNowTime(),
    };

    const res = await fetch('/api/bookings', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'PetHealthCareClient',
      },
      body: JSON.stringify({ booking: newBooking }),
    });
    if (res.status === 401) {
      setCustomer(null);
      setShowAuthPetModal(true);
      throw new Error('AUTH_REQUIRED');
    }
    if (!res.ok) {
      throw new Error('CREATE_BOOKING_FAILED');
    }
    const data = (await res.json()) as { bookings?: BookingRecord[] };
    if (Array.isArray(data.bookings)) {
      setUserBookings(data.bookings);
    } else {
      setUserBookings((prev) => [newBooking, ...prev]);
    }
    return newBooking;
  };

  const handleCancelBooking = async (bookingId: string) => {
    if (!customer) {
      setShowAuthPetModal(true);
      return;
    }
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(bookingId)}/cancel`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-Requested-With': 'PetHealthCareClient' },
      });
      if (!res.ok) throw new Error('CANCEL_FAILED');
      const data = (await res.json()) as { bookings?: BookingRecord[] };
      if (Array.isArray(data.bookings)) {
        setUserBookings(data.bookings);
      }
      showToast(`Đã hủy lịch hẹn ${bookingId}.`, 'info');
    } catch {
      showToast('Không thể hủy lịch hẹn lúc này. Vui lòng thử lại.', 'urgent');
    }
  };

  const handleCancelAllBookings = async (bookingIds: string[]) => {
    if (bookingIds.length === 0) return;
    if (!customer) {
      setShowAuthPetModal(true);
      return;
    }
    try {
      const res = await fetch('/api/bookings/cancel-all', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PetHealthCareClient',
        },
        body: JSON.stringify({ bookingIds }),
      });
      if (!res.ok) throw new Error('CANCEL_ALL_FAILED');
      const data = (await res.json()) as { bookings?: BookingRecord[] };
      if (Array.isArray(data.bookings)) {
        setUserBookings(data.bookings);
      }
      showToast(`Đã hủy tất cả ${bookingIds.length} lịch hẹn đang đặt.`, 'info');
    } catch {
      showToast('Không thể hủy tất cả lịch hẹn lúc này. Vui lòng thử lại.', 'urgent');
    }
  };

  const handleOpenBookingHistory = () => {
    setOpenBookingHistoryKey((prev) => prev + 1);
    handleNavigate('booking');
  };

  const handleAddPet = async (pet: PetProfile) => {
    if (!customer) {
      setShowAuthPetModal(true);
      showToast('Vui lòng đăng nhập để lưu hồ sơ thú cưng riêng của bạn.', 'info');
      return;
    }
    try {
      const res = await fetch('/api/pets', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PetHealthCareClient',
        },
        body: JSON.stringify({ pet }),
      });
      if (!res.ok) throw new Error('CREATE_PET_FAILED');
      const data = (await res.json()) as { pets?: PetProfile[] };
      if (Array.isArray(data.pets)) {
        setUserPets(data.pets);
      }
      setActivePetId(pet.id);
      showToast(`Đã lưu hồ sơ bé ${pet.name} vào tài khoản!`, 'success');
    } catch {
      showToast('Không thể lưu hồ sơ bé. Vui lòng thử lại.', 'urgent');
    }
  };

  const handleDeletePet = async (petId: string) => {
    if (!customer) return;
    try {
      const res = await fetch(`/api/pets/${encodeURIComponent(petId)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: { 'X-Requested-With': 'PetHealthCareClient' },
      });
      if (!res.ok) throw new Error('DELETE_PET_FAILED');
      const data = (await res.json()) as { pets?: PetProfile[] };
      if (Array.isArray(data.pets)) {
        setUserPets(data.pets);
      }
      showToast('Đã xóa hồ sơ thú cưng.', 'info');
    } catch {
      showToast('Không thể xóa hồ sơ lúc này.', 'urgent');
    }
  };

  const handleAddHealthLog = async (petId: string, log: HealthLogEntry) => {
    if (petId === examplePet.id || !customer) {
      setExamplePet((prev) => ({ ...prev, logs: [log, ...prev.logs] }));
      return;
    }
    try {
      const res = await fetch(`/api/pets/${encodeURIComponent(petId)}/logs`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PetHealthCareClient',
        },
        body: JSON.stringify({ log }),
      });
      if (!res.ok) throw new Error('ADD_LOG_FAILED');
      const data = (await res.json()) as { pets?: PetProfile[] };
      if (Array.isArray(data.pets)) {
        setUserPets(data.pets);
      }
    } catch {
      showToast('Không thể lưu nhật ký sức khỏe.', 'urgent');
    }
  };

  const handleToggleReminder = async (petId: string, reminderId: string) => {
    const targetPet = displayedPets.find((p) => p.id === petId);
    const targetRem = targetPet?.reminders.find((r) => r.id === reminderId);
    if (!targetRem) return;
    const nextStatus: PetReminder['status'] =
      targetRem.status === 'completed' ? 'on_schedule' : 'completed';

    if (petId === examplePet.id || !customer) {
      setExamplePet((prev) => ({
        ...prev,
        reminders: prev.reminders.map((rem) =>
          rem.id === reminderId ? { ...rem, status: nextStatus } : rem,
        ),
      }));
      return;
    }
    try {
      const res = await fetch(
        `/api/pets/${encodeURIComponent(petId)}/reminders/${encodeURIComponent(reminderId)}`,
        {
          method: 'PATCH',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'PetHealthCareClient',
          },
          body: JSON.stringify({ status: nextStatus }),
        },
      );
      if (!res.ok) throw new Error('TOGGLE_REMINDER_FAILED');
      const data = (await res.json()) as { pets?: PetProfile[] };
      if (Array.isArray(data.pets)) {
        setUserPets(data.pets);
      }
    } catch {
      showToast('Không thể cập nhật lịch nhắc.', 'urgent');
    }
  };

  const handleAddReminder = async (petId: string, reminder: PetReminder) => {
    if (petId === examplePet.id || !customer) {
      setExamplePet((prev) => ({
        ...prev,
        reminders: [reminder, ...prev.reminders],
      }));
      return;
    }
    try {
      const res = await fetch(`/api/pets/${encodeURIComponent(petId)}/reminders`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PetHealthCareClient',
        },
        body: JSON.stringify({ reminder }),
      });
      if (!res.ok) throw new Error('ADD_REMINDER_FAILED');
      const data = (await res.json()) as { pets?: PetProfile[] };
      if (Array.isArray(data.pets)) {
        setUserPets(data.pets);
      }
    } catch {
      showToast('Không thể thêm lịch nhắc.', 'urgent');
    }
  };

  const handleAddToCart = (
    product: ProductItem,
    size: PetSize,
    fittedOn: PetModelBreed,
  ) => {
    setCart((prev) => {
      const idx = prev.findIndex(
        (item) => item.productId === product.id && item.size === size,
      );
      if (idx > -1) {
        const updated = [...prev];
        updated[idx] = { ...updated[idx], quantity: updated[idx].quantity + 1, fittedOn };
        return updated;
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          size,
          priceVnd: product.priceVnd,
          quantity: 1,
          fittedOn,
        },
      ];
    });
    showToast(`Đã thêm "${product.name}" (Size ${size}) vào giỏ hàng!`, 'success');
  };

  const handleUpdateCartQuantity = (
    productId: AccessoryId,
    size: PetSize,
    delta: number,
  ) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.productId === productId && item.size === size
            ? { ...item, quantity: item.quantity + delta }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  };

  const handleRemoveCartItem = (productId: AccessoryId, size: PetSize) => {
    setCart((prev) =>
      prev.filter((item) => !(item.productId === productId && item.size === size)),
    );
  };

  const handleSyncPetStrokes = (
    strokesDelta: number,
  ): Promise<{ unlockedMilestones: number; unlockedVnd: number }> => {
    const task = strokeSyncQueueRef.current
      .catch(() => undefined)
      .then(async () => {
        const res = await fetch('/api/pet-cat/stroke', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            strokesDelta,
            rewardToken: rewardTokenRef.current,
          }),
        });
        if (!res.ok) {
          throw new Error('SYNC_STROKES_FAILED');
        }
        const data = (await res.json()) as {
          state: PetRewardState;
          rewardToken: string;
          unlockedMilestones: number;
          unlockedVnd: number;
        };
        if (data.state && typeof data.rewardToken === 'string') {
          handleUpdateReward(data.state, data.rewardToken);
        }
        return {
          unlockedMilestones: Number(data.unlockedMilestones) || 0,
          unlockedVnd: Number(data.unlockedVnd) || 0,
        };
      });

    strokeSyncQueueRef.current = task;
    return task;
  };

  const handleShopOrderPlaced = async (order: ShopOrderRecord) => {
    setShopOrders((prev) => [
      order,
      ...prev.filter((o) => o.orderCode !== order.orderCode),
    ]);
    try {
      const res = await fetch('/api/shop-orders', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PetHealthCareClient',
        },
        body: JSON.stringify(order),
      });
      if (!res.ok) return;
      const data = (await res.json()) as { order?: ShopOrderRecord };
      if (data?.order) {
        setShopOrders((prev) => [
          data.order!,
          ...prev.filter((o) => o.orderCode !== data.order!.orderCode),
        ]);
      }
    } catch {
      // Local order list already updated
    }
  };

  const handleLookupShopOrders = async (query: string): Promise<ShopOrderRecord[]> => {
    const clean = query.replace(/^#/, '').trim();
    const digits = clean.replace(/\D/g, '');
    const params = new URLSearchParams();
    if (clean) params.set('code', clean);
    if (digits.length >= 4) params.set('phone', digits);
    try {
      const res = await fetch(`/api/shop-orders?${params.toString()}`, {
        credentials: 'include',
      });
      if (!res.ok) return [];
      const data = (await res.json()) as { orders?: ShopOrderRecord[] };
      const list = Array.isArray(data?.orders) ? data.orders : [];
      if (list.length > 0) {
        setShopOrders((prev) => {
          const map = new Map<string, ShopOrderRecord>();
          prev.forEach((o) => map.set(o.orderCode, o));
          list.forEach((o) => map.set(o.orderCode, o));
          return Array.from(map.values()).sort(
            (a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0),
          );
        });
      }
      return list;
    } catch {
      return [];
    }
  };

  const handleUpdateShopOrderStatus = async (
    orderCode: string,
    status: ShopOrderStatus,
  ) => {
    const target = shopOrders.find((o) => o.orderCode === orderCode);
    setShopOrders((prev) =>
      prev.map((o) =>
        o.orderCode === orderCode
          ? { ...o, status, updatedAt: new Date().toISOString() }
          : o,
      ),
    );
    try {
      const res = await fetch(`/api/shop-orders/${encodeURIComponent(orderCode)}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PetHealthCareClient',
        },
        body: JSON.stringify({
          status,
          verifyPhone: target?.customerPhone,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { order?: ShopOrderRecord };
        if (data?.order) {
          setShopOrders((prev) =>
            prev.map((o) => (o.orderCode === orderCode ? data.order! : o)),
          );
        }
      }
      showToast(
        status === 'Đã hủy'
          ? `Đã hủy đơn hàng #${orderCode}.`
          : `Đã cập nhật đơn #${orderCode} sang "${status}".`,
        status === 'Đã hủy' ? 'info' : 'success',
      );
    } catch {
      showToast(`Đã cập nhật trạng thái đơn #${orderCode}.`, 'info');
    }
  };

  const handleUpdateShopOrderAddress = async (
    orderCode: string,
    shippingAddress: DetailedShippingAddress,
    customerPhone?: string,
  ) => {
    const target = shopOrders.find((o) => o.orderCode === orderCode);
    setShopOrders((prev) =>
      prev.map((o) =>
        o.orderCode === orderCode
          ? {
              ...o,
              shippingAddress,
              ...(customerPhone ? { customerPhone } : {}),
              updatedAt: new Date().toISOString(),
            }
          : o,
      ),
    );
    try {
      const res = await fetch(`/api/shop-orders/${encodeURIComponent(orderCode)}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PetHealthCareClient',
        },
        body: JSON.stringify({
          shippingAddress,
          ...(customerPhone ? { customerPhone } : {}),
          verifyPhone: target?.customerPhone,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { order?: ShopOrderRecord };
        if (data?.order) {
          setShopOrders((prev) =>
            prev.map((o) => (o.orderCode === orderCode ? data.order! : o)),
          );
        }
      }
      showToast(`Đã cập nhật địa chỉ giao hàng cho đơn #${orderCode}!`, 'success');
    } catch {
      showToast(`Đã lưu địa chỉ mới cho đơn #${orderCode}.`, 'info');
    }
  };

  const handleReorderShopItems = (orderItems: ShopOrderItem[]) => {
    setCart((prev) => {
      const next = [...prev];
      for (const item of orderItems) {
        const prod = PRODUCTS_DATA.find((p) => p.id === item.productId);
        const unitPrice = prod ? prod.priceVnd : item.unitPriceVnd;
        const idx = next.findIndex(
          (c) => c.productId === item.productId && c.size === item.size,
        );
        if (idx > -1) {
          next[idx] = {
            ...next[idx],
            quantity: next[idx].quantity + item.quantity,
          };
        } else {
          next.push({
            productId: item.productId,
            name: prod ? prod.name : item.name,
            size: item.size,
            priceVnd: unitPrice,
            quantity: item.quantity,
            fittedOn:
              item.fittedOn ||
              (activePet.species === 'dog' ? 'golden_dog' : 'calico_cat'),
          });
        }
      }
      return next;
    });
    showToast('Đã thêm lại sản phẩm từ đơn hàng vào giỏ hàng!', 'success');
  };

  return (
    <div id="app-shell" className="min-h-screen flex flex-col bg-white text-[#102A28]">
      <Header
        activeModule={activeModule}
        onNavigate={handleNavigate}
        onEmergencyClick={() => handleOpenEmergencyBooking()}
        customer={customer}
        hasOwnPets={hasOwnPets}
        userPetsCount={userPets.length}
        activePet={activePet}
        cartCount={cartCount}
        activeBookingsCount={activeBookingsCount}
        onOpenCart={() => setIsCartOpen(true)}
        onOpenBookingHistory={handleOpenBookingHistory}
        onOpenAuthOrPets={() => setShowAuthPetModal(true)}
      />

      <main id="main-content" className="flex-1">
        {activeModule === 'home' && (
          <HomePage
            hasOwnPets={hasOwnPets}
            petsCount={hasOwnPets ? userPets.length : 1}
            onSelectModule={handleNavigate}
            onQuickNavigateBooking={handleQuickNavigateBooking}
            onOpenEmergencyBooking={() => handleOpenEmergencyBooking()}
            onOpenMascotChat={() => setIsChatOpen(true)}
          />
        )}

        {activeModule === 'booking' && (
          <Suspense fallback={<ModuleFallback />}>
            <BookingPage
              customer={customer}
              providers={PROVIDERS_DATA}
              pets={displayedPets}
              activePetId={activePet.id}
              bookings={displayedBookings}
              emergencyMode={emergencyMode}
              onToggleEmergencyMode={setEmergencyMode}
              prefilledSymptom={prefilledSymptom}
              onClearPrefilledSymptom={() => setPrefilledSymptom('')}
              onCreateBooking={handleCreateBooking}
              onCancelBooking={handleCancelBooking}
              onCancelAllBookings={handleCancelAllBookings}
              openHistoryKey={openBookingHistoryKey}
              bookingPreset={bookingPreset}
              onOpenAuthOrPets={() => setShowAuthPetModal(true)}
              onShowToast={showToast}
            />
          </Suspense>
        )}

        {activeModule === 'profiles' && (
          <Suspense fallback={<ModuleFallback />}>
            <ProfilesPage
              customer={customer}
              hasOwnPets={hasOwnPets}
              pets={displayedPets}
              activePetId={activePet.id}
              onSelectPet={setActivePetId}
              onAddPet={handleAddPet}
              onAddHealthLog={handleAddHealthLog}
              onToggleReminder={handleToggleReminder}
              onAddReminder={handleAddReminder}
              onAskAiAboutSymptom={(symptomText) => {
                setPendingChatPrompt(symptomText);
                setIsChatOpen(true);
              }}
              onBookVetForPet={(symptomText) => {
                setEmergencyMode(false);
                setPrefilledSymptom(symptomText);
                handleNavigate('booking');
              }}
              onOpenAuthOrPets={() => setShowAuthPetModal(true)}
              onShowToast={showToast}
            />
          </Suspense>
        )}

        {activeModule === 'petcat' && (
          <Suspense fallback={<ModuleFallback />}>
            <PetCatPage
              rewardState={rewardState}
              onSyncStrokes={handleSyncPetStrokes}
              onOpenCart={() => setIsCartOpen(true)}
              cartCount={cartCount}
              onShowToast={showToast}
            />
          </Suspense>
        )}

        {activeModule === 'shop3d' && (
          <Suspense fallback={<ModuleFallback />}>
            <Shop3DPage
              products={PRODUCTS_DATA}
              activePet={activePet}
              orders={shopOrders}
              openOrdersKey={openShopOrdersKey}
              onLookupOrders={handleLookupShopOrders}
              onUpdateOrderStatus={handleUpdateShopOrderStatus}
              onUpdateOrderAddress={handleUpdateShopOrderAddress}
              onReorderItems={handleReorderShopItems}
              onAddToCart={handleAddToCart}
              onOpenCart={() => setIsCartOpen(true)}
              cartCount={cartCount}
              rewardBalanceVnd={rewardState.balanceVnd}
              onOpenPetCat={() => handleNavigate('petcat')}
            />
          </Suspense>
        )}
      </main>

      <SiteFooter activeModule={activeModule} onNavigate={handleNavigate} />

      {/* Customer Auth & Multi-Pet Onboarding/Switcher Modal */}
      {showAuthPetModal && (
        <Suspense fallback={null}>
          <AuthAndPetModal
            isOpen={showAuthPetModal}
            onClose={() => setShowAuthPetModal(false)}
            customer={customer}
            userPets={userPets}
            activePetId={activePet.id}
            authLoading={authLoading}
            authError={authError}
            onClearAuthError={() => setAuthError(null)}
            onRefreshSession={refreshSession}
            onNativeLogin={handleNativeLogin}
            onNativeRegister={handleNativeRegister}
            onUpdateAccountProfile={handleUpdateAccountProfile}
            onChangeOrSetPassword={handleChangeOrSetPassword}
            onLogout={handleLogout}
            onSelectPet={(petId) => {
              setActivePetId(petId);
              const found = userPets.find((p) => p.id === petId);
              if (found) {
                showToast(`Đã chuyển sang hồ sơ bé ${found.name}.`, 'info');
              }
            }}
            onAddPet={handleAddPet}
            onDeletePet={handleDeletePet}
            onNavigateProfiles={() => handleNavigate('profiles')}
          />
        </Suspense>
      )}

      {/* Cart Drawer */}
      {isCartOpen && (
        <Suspense fallback={null}>
          <CartDrawer
            isOpen={isCartOpen}
            onClose={() => setIsCartOpen(false)}
            items={cart}
            products={PRODUCTS_DATA}
            defaultPetSize={
              activePet.weightKg < 4.5 ? 'S' : activePet.weightKg <= 12 ? 'M' : 'L'
            }
            defaultCustomerName={customer?.displayName}
            defaultCustomerPhone={customer?.phone}
            defaultCustomerAddress={customer?.address}
            rewardBalanceVnd={rewardState.balanceVnd}
            onConsumeRewardDiscount={(usedVnd) =>
              setRewardState((prev) => ({
                ...prev,
                balanceVnd: Math.max(0, prev.balanceVnd - usedVnd),
              }))
            }
            onOrderPlaced={handleShopOrderPlaced}
            onOpenOrderManager={() => {
              setOpenShopOrdersKey((prev) => prev + 1);
              handleNavigate('shop3d');
            }}
            onOpenPetCat={() => {
              setIsCartOpen(false);
              handleNavigate('petcat');
            }}
            onAddProduct={(product, size) =>
              handleAddToCart(
                product,
                size,
                activePet.species === 'dog' ? 'golden_dog' : 'calico_cat',
              )
            }
            onUpdateQuantity={handleUpdateCartQuantity}
            onRemoveItem={handleRemoveCartItem}
            onClearCart={() => setCart([])}
            onShowToast={showToast}
          />
        </Suspense>
      )}

      {/* Patrolling Mèo Vàng Béo Mascot & AI Triage Assistant */}
      {(mascotReady || isChatOpen) && (
        <Suspense fallback={null}>
          <MeoVangBeoAssistant
            isOpen={isChatOpen}
            onOpenChange={setIsChatOpen}
            activePet={activePet}
            pendingPrompt={pendingChatPrompt}
            onConsumePendingPrompt={() => setPendingChatPrompt(null)}
            aiQuota={aiQuotaState}
            aiQuotaToken={aiQuotaToken}
            onUpdateAiQuota={(nextQuota, nextToken) =>
              handleUpdateAiQuota(nextQuota, nextToken)
            }
            onJumpToEmergencyBooking={(symptomText) => handleOpenEmergencyBooking(symptomText)}
            onNavigateModule={(mod) => {
              setIsChatOpen(false);
              handleNavigate(mod);
            }}
          />
        </Suspense>
      )}

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div
          id="toast-region"
          role="region"
          aria-label="Thông báo hệ thống"
          aria-live="polite"
          className="fixed top-20 right-4 z-50 flex flex-col gap-2 max-w-sm pointer-events-none"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`pointer-events-auto rounded-md border px-4 py-3 shadow-lg flex items-center gap-2.5 text-sm font-medium bg-white ${
                toast.tone === 'urgent'
                  ? 'border-[#FFD6D9] text-[#C81E2B]'
                  : toast.tone === 'info'
                    ? 'border-[#BFEAE0] text-[#102A28]'
                    : 'border-[#A7F3D0] text-[#065F46]'
              }`}
            >
              {toast.tone === 'urgent' ? (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              ) : toast.tone === 'info' ? (
                <Info className="w-4 h-4 text-[#0F766E] shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
              )}
              <span>{toast.message}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
