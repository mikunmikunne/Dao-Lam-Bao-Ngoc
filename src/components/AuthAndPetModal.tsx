import React, { useEffect, useRef, useState } from 'react';
import {
  BellRing,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  LogOut,
  Mail,
  PawPrint,
  Phone,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserCircle2,
  X,
} from 'lucide-react';
import { CustomerAccount, PetProfile, Species } from '../types/petCare';
import {
  addDaysIso,
  calculateAgeFromBirthDate,
  formatAgeLabelFromYears,
  getTodayIso,
  getVietnamNowInfo,
} from '../utils/formatters';
import { PetAvatar } from './PetAvatar';

interface AuthAndPetModalProps {
  isOpen: boolean;
  onClose: () => void;
  customer: CustomerAccount | null;
  userPets: PetProfile[];
  activePetId: string;
  authLoading: boolean;
  authError: string | null;
  onClearAuthError: () => void;
  onRefreshSession: (toastMessage?: string) => Promise<boolean>;
  onNativeLogin: (email: string, password: string) => Promise<boolean>;
  onNativeRegister: (payload: {
    displayName: string;
    email: string;
    password: string;
    phone: string;
    notificationEmail?: string;
  }) => Promise<boolean>;
  onUpdateAccountProfile: (payload: {
    displayName: string;
    phone: string;
    notificationEmail: string;
  }) => Promise<boolean>;
  onChangeOrSetPassword: (payload: {
    currentPassword?: string;
    newPassword: string;
  }) => Promise<boolean>;
  onLogout: () => Promise<void>;
  onSelectPet: (petId: string) => void;
  onAddPet: (pet: PetProfile) => Promise<void>;
  onDeletePet: (petId: string) => Promise<void>;
  onNavigateProfiles: () => void;
}

const BREED_SUGGESTIONS: Record<Species, string[]> = {
  cat: [
    'Mèo ta Tam thể',
    'Mèo Anh Lông Ngắn (ALN)',
    'Mèo Mướp vàng',
    'Mèo Ragdoll',
    'Mèo Ba Tư',
  ],
  dog: [
    'Chó Golden Retriever',
    'Chó Corgi Pembroke',
    'Chó Poodle',
    'Chó Husky Sibir',
    'Chó Shiba Inu',
  ],
};

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export const AuthAndPetModal: React.FC<AuthAndPetModalProps> = ({
  isOpen,
  onClose,
  customer,
  userPets,
  activePetId,
  authLoading,
  authError,
  onClearAuthError,
  onRefreshSession,
  onNativeLogin,
  onNativeRegister,
  onUpdateAccountProfile,
  onChangeOrSetPassword,
  onLogout,
  onSelectPet,
  onAddPet,
  onDeletePet,
  onNavigateProfiles,
}) => {
  // Unauthenticated view tabs: login | register | forgot
  const [authTab, setAuthTab] = useState<'login' | 'register' | 'forgot'>('login');
  // Authenticated view tabs: pets | account
  const [signedInTab, setSignedInTab] = useState<'pets' | 'account'>('pets');

  // Google Cloud Console OAuth popup refs
  const [googleConnecting, setGoogleConnecting] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [googleSetupHint, setGoogleSetupHint] = useState<string | null>(null);
  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  // Native login form
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPwd, setShowLoginPwd] = useState(false);

  // Native register form
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regNotificationEmail, setRegNotificationEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPwd, setShowRegPwd] = useState(false);
  const [localFormError, setLocalFormError] = useState<string | null>(null);

  // Forgot password flow
  const [forgotStep, setForgotStep] = useState<'verify' | 'reset'>('verify');
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotPhone, setForgotPhone] = useState('');
  const [forgotChallengeId, setForgotChallengeId] = useState('');
  const [forgotMaskedEmail, setForgotMaskedEmail] = useState('');
  const [forgotCodeHint, setForgotCodeHint] = useState('');
  const [forgotCodeInput, setForgotCodeInput] = useState('');
  const [forgotNewPwd, setForgotNewPwd] = useState('');
  const [forgotConfirmPwd, setForgotConfirmPwd] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);

  // Account management state
  const [profileName, setProfileName] = useState(customer?.displayName || '');
  const [profilePhone, setProfilePhone] = useState(customer?.phone || '');
  const [profileNotifEmail, setProfileNotifEmail] = useState(
    customer?.notificationEmail || customer?.email || '',
  );
  const [savingProfile, setSavingProfile] = useState(false);

  // Change / Set password state
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmNewPwd, setConfirmNewPwd] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);
  const [pwdFeedback, setPwdFeedback] = useState<string | null>(null);

  // Pet creation state
  const [showAddForm, setShowAddForm] = useState<boolean>(false);
  const [name, setName] = useState<string>('');
  const [species, setSpecies] = useState<Species>('cat');
  const [breed, setBreed] = useState<string>('Mèo Anh Lông Ngắn (ALN)');
  const [birthDate, setBirthDate] = useState<string>('');
  const [ageYears, setAgeYears] = useState<string>('1.5');
  const [weightKg, setWeightKg] = useState<string>('4.0');
  const [heightCm, setHeightCm] = useState<string>('25');
  const [medicalNotes, setMedicalNotes] = useState<string>('');
  const [submittingPet, setSubmittingPet] = useState<boolean>(false);

  const vnToday = getVietnamNowInfo().todayIso;
  const calculatedBirthInfo = birthDate ? calculateAgeFromBirthDate(birthDate, vnToday) : null;

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  useEffect(() => {
    setProfileName(customer?.displayName || '');
    setProfilePhone(customer?.phone || '');
    setProfileNotifEmail(customer?.notificationEmail || customer?.email || '');
  }, [customer, isOpen]);

  useEffect(() => {
    if (isOpen && customer && userPets.length === 0) {
      setShowAddForm(true);
    } else if (isOpen && customer && userPets.length > 0) {
      setShowAddForm(false);
    }
  }, [isOpen, customer, userPets.length]);

  useEffect(() => {
    if (!isOpen) {
      setLocalFormError(null);
      setGoogleError(null);
      setPwdFeedback(null);
      return;
    }
  }, [isOpen, customer]);

  useEffect(() => {
    const handleMessage = async (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (!popupRef.current || event.source !== popupRef.current) return;

      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setGoogleConnecting(false);
        setGoogleError(null);
        setGoogleSetupHint(null);
        await onRefreshSession('Đăng nhập & đồng bộ tài khoản Google thành công!');
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setGoogleConnecting(false);
        setGoogleError(
          typeof event.data.error === 'string' && event.data.error
            ? event.data.error
            : 'Đăng nhập Google chưa thành công.',
        );
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [onRefreshSession]);

  if (!isOpen) return null;

  const handleGoogleCloudAuth = async (mode: 'login' | 'link' = 'login') => {
    if (googleConnecting) return;
    setGoogleError(null);
    setGoogleSetupHint(null);
    setLocalFormError(null);
    onClearAuthError();
    setGoogleConnecting(true);

    try {
      const res = await fetch(
        `/api/auth/google/url?mode=${mode}&origin=${encodeURIComponent(window.location.origin)}`,
        {
          credentials: 'include',
        },
      );
      const data = (await res.json()) as {
        url?: string;
        error?: string;
        message?: string;
        redirectUri?: string;
      };

      if (!res.ok || !data.url) {
        setGoogleConnecting(false);
        if (data.error === 'GOOGLE_OAUTH_NOT_CONFIGURED') {
          setGoogleSetupHint(
            data.redirectUri || `${window.location.origin}/auth/callback`,
          );
          setGoogleError(
            data.message ||
              'Chưa cấu hình Google Cloud OAuth Client ID/Secret trong Settings > Secrets.',
          );
        } else {
          setGoogleError(data.message || 'Không thể khởi tạo đăng nhập Google.');
        }
        return;
      }

      const popup = window.open(
        data.url,
        'oauth_popup',
        'width=560,height=680,scrollbars=yes,resizable=yes',
      );
      if (!popup) {
        setGoogleConnecting(false);
        setGoogleError(
          'Trình duyệt đang chặn cửa sổ bật lên (Popup). Vui lòng cho phép Popup cho trang web này và bấm lại.',
        );
        return;
      }

      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setGoogleConnecting(false);
        const ok = await onRefreshSession(
          mode === 'link'
            ? 'Đã liên kết & đồng bộ tài khoản Google!'
            : 'Đăng nhập Google thành công!',
        );
        if (!ok) {
          setGoogleError(
            'Chưa nhận được phiên đăng nhập từ máy chủ sau khi xác thực Google. Vui lòng thử lại và đảm bảo trình duyệt cho phép cookie cho trang web này.',
          );
        }
      }, 500);
    } catch {
      setGoogleConnecting(false);
      setGoogleError('Không thể kết nối Google lúc này.');
    }
  };

  const handleNativeLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalFormError(null);
    onClearAuthError();
    if (!loginEmail.trim() || !loginPassword) {
      setLocalFormError('Vui lòng nhập đầy đủ email và mật khẩu.');
      return;
    }
    const ok = await onNativeLogin(loginEmail.trim(), loginPassword);
    if (ok) {
      setLoginPassword('');
    }
  };

  const handleNativeRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalFormError(null);
    onClearAuthError();
    if (regName.trim().length < 2) {
      setLocalFormError('Vui lòng nhập họ tên tối thiểu 2 ký tự.');
      return;
    }
    if (!regEmail.includes('@')) {
      setLocalFormError('Vui lòng nhập địa chỉ email hợp lệ.');
      return;
    }
    if (regPhone.replace(/\D/g, '').length < 8) {
      setLocalFormError('Vui lòng nhập số điện thoại Zalo tối thiểu 8 chữ số.');
      return;
    }
    if (regPassword.length < 6) {
      setLocalFormError('Mật khẩu phải có ít nhất 6 ký tự.');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setLocalFormError('Mật khẩu xác nhận không khớp.');
      return;
    }

    const ok = await onNativeRegister({
      displayName: regName.trim(),
      email: regEmail.trim(),
      password: regPassword,
      phone: regPhone.trim(),
      notificationEmail: regNotificationEmail.trim() || undefined,
    });
    if (ok) {
      setRegPassword('');
      setRegConfirmPassword('');
    }
  };

  const handleForgotVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalFormError(null);
    onClearAuthError();
    if (!forgotEmail.includes('@') || forgotPhone.replace(/\D/g, '').length < 8) {
      setLocalFormError('Vui lòng nhập đúng Email và Số điện thoại đã đăng ký.');
      return;
    }
    setForgotLoading(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: forgotEmail.trim(),
          phone: forgotPhone.trim(),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        challengeId?: string;
        maskedEmail?: string;
        verificationCode?: string;
        message?: string;
      };
      if (!res.ok || !data.challengeId) {
        setLocalFormError(data.message || 'Không thể xác minh tài khoản.');
        return;
      }
      setForgotChallengeId(data.challengeId);
      setForgotMaskedEmail(data.maskedEmail || forgotEmail.trim());
      setForgotCodeHint(data.verificationCode || '');
      setForgotCodeInput(data.verificationCode || '');
      setForgotStep('reset');
    } catch {
      setLocalFormError('Lỗi kết nối máy chủ khi gửi yêu cầu khôi phục.');
    } finally {
      setForgotLoading(false);
    }
  };

  const handleForgotResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalFormError(null);
    if (forgotNewPwd.length < 6) {
      setLocalFormError('Mật khẩu mới phải có ít nhất 6 ký tự.');
      return;
    }
    if (forgotNewPwd !== forgotConfirmPwd) {
      setLocalFormError('Mật khẩu mới xác nhận không khớp.');
      return;
    }
    setForgotLoading(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeId: forgotChallengeId,
          email: forgotEmail.trim(),
          code: forgotCodeInput.trim(),
          newPassword: forgotNewPwd,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok || !data.ok) {
        setLocalFormError(data.message || 'Không thể đặt lại mật khẩu.');
        return;
      }
      setForgotStep('verify');
      setForgotNewPwd('');
      setForgotConfirmPwd('');
      setForgotCodeHint('');
      setForgotCodeInput('');
      await onRefreshSession('Đã đặt lại mật khẩu và đăng nhập thành công!');
    } catch {
      setLocalFormError('Lỗi kết nối máy chủ khi đặt lại mật khẩu.');
    } finally {
      setForgotLoading(false);
    }
  };

  const handleSaveAccountProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalFormError(null);
    setSavingProfile(true);
    try {
      await onUpdateAccountProfile({
        displayName: profileName.trim(),
        phone: profilePhone.trim(),
        notificationEmail: profileNotifEmail.trim(),
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalFormError(null);
    setPwdFeedback(null);
    if (customer?.hasPassword && !currentPwd) {
      setLocalFormError('Vui lòng nhập mật khẩu hiện tại.');
      return;
    }
    if (newPwd.length < 6) {
      setLocalFormError('Mật khẩu mới phải có ít nhất 6 ký tự.');
      return;
    }
    if (newPwd !== confirmNewPwd) {
      setLocalFormError('Mật khẩu mới xác nhận không khớp.');
      return;
    }

    setSavingPwd(true);
    try {
      const ok = await onChangeOrSetPassword({
        currentPassword: customer?.hasPassword ? currentPwd : undefined,
        newPassword: newPwd,
      });
      if (ok) {
        setCurrentPwd('');
        setNewPwd('');
        setConfirmNewPwd('');
        setPwdFeedback(
          customer?.hasPassword
            ? 'Đã đổi mật khẩu tài khoản thành công!'
            : 'Đã tạo mật khẩu đăng nhập website thành công!',
        );
      }
    } finally {
      setSavingPwd(false);
    }
  };

  const handleSpeciesChange = (next: Species) => {
    setSpecies(next);
    if (next === 'dog') {
      setBreed('Chó Poodle');
      setWeightKg('5.5');
      setHeightCm('32');
    } else {
      setBreed('Mèo Anh Lông Ngắn (ALN)');
      setWeightKg('4.0');
      setHeightCm('25');
    }
  };

  const handleCreatePet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || submittingPet) return;

    setSubmittingPet(true);
    const parsedAge = Number(ageYears.replace(',', '.'));
    const fallbackAge = Number.isFinite(parsedAge) && parsedAge > 0 ? Math.min(35, parsedAge) : 1;
    const ageNum = calculatedBirthInfo ? calculatedBirthInfo.ageYears : fallbackAge;
    const ageLabel = calculatedBirthInfo
      ? calculatedBirthInfo.ageLabel
      : formatAgeLabelFromYears(ageNum);
    const ageGroup = calculatedBirthInfo
      ? calculatedBirthInfo.ageGroup
      : ageNum < 1
        ? 'young'
        : ageNum >= 7
          ? 'senior'
          : 'adult';

    const weightNum = Math.max(0.3, Number(weightKg.replace(',', '.')) || 3.5);
    const heightNum = Math.max(10, Math.min(120, Number(heightCm) || 26));

    const lowerBreed = breed.toLowerCase();
    const avatarVariant: PetProfile['avatarVariant'] =
      species === 'dog'
        ? 'golden_dog'
        : lowerBreed.includes('xám') || lowerBreed.includes('anh')
          ? 'gray_cat'
          : 'calico';

    const newPet: PetProfile = {
      id: `pet-${Date.now()}`,
      name: name.trim(),
      species,
      breed: breed.trim() || (species === 'cat' ? 'Mèo nhà' : 'Chó cưng'),
      ageYears: ageNum,
      ageLabel,
      ageGroup,
      weightKg: weightNum,
      heightCm: heightNum,
      avatarVariant,
      medicalNotes: medicalNotes.trim() || 'Chưa có tiền sử bệnh đặc biệt.',
      adoptedDate: getTodayIso(),
      birthdayDate: calculatedBirthInfo ? calculatedBirthInfo.birthdayMmDd : getTodayIso().slice(5),
      ...(birthDate ? { birthDate } : {}),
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
      await onAddPet(newPet);
      onSelectPet(newPet.id);
      setName('');
      setBirthDate('');
      setMedicalNotes('');
      setShowAddForm(false);
      onClose();
    } finally {
      setSubmittingPet(false);
    }
  };

  const combinedError = localFormError || googleError || authError;

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Tài khoản và hồ sơ thú cưng"
    >
      <div className="bg-white rounded-md border border-[#CFECE6] max-w-lg w-full max-h-[92vh] overflow-y-auto p-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#CFECE6]">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#102A28]">
              {!customer
                ? authTab === 'register'
                  ? 'Đăng ký tài khoản Pet Health Care'
                  : authTab === 'forgot'
                    ? 'Khôi phục mật khẩu tài khoản'
                    : 'Đăng nhập tài khoản'
                : signedInTab === 'account'
                  ? 'Quản lý tài khoản & Thông báo'
                  : showAddForm
                    ? 'Điền thông tin thú cưng của bạn'
                    : 'Hồ sơ thú cưng & Tài khoản'}
            </h2>
            <p className="text-xs text-[#4E6B68] mt-0.5">
              {!customer
                ? 'Hỗ trợ đăng nhập Google Cloud Console (tự đồng bộ) hoặc tài khoản riêng của website.'
                : `${customer.displayName} · ${customer.email}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ"
            className="p-2 rounded-xl hover:bg-[#E6F8F4] text-[#4E6B68] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Unauthenticated Views */}
        {!customer ? (
          <div className="mt-4 space-y-4">
            {/* Mode Tabs */}
            <div className="grid grid-cols-3 gap-1 p-1 rounded-md bg-[#E6F8F4]">
              {(
                [
                  { id: 'login', label: 'Đăng nhập' },
                  { id: 'register', label: 'Đăng ký mới' },
                  { id: 'forgot', label: 'Quên mật khẩu' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setAuthTab(tab.id);
                    setLocalFormError(null);
                    setGoogleError(null);
                    onClearAuthError();
                  }}
                  className={`py-2 px-2 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                    authTab === tab.id
                      ? 'bg-[#0F766E] text-white shadow-sm'
                      : 'text-[#4E6B68] hover:text-[#102A28]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Google Cloud Console OAuth Button (shown on Login & Register) */}
            {authTab !== 'forgot' && (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => void handleGoogleCloudAuth('login')}
                  disabled={googleConnecting || authLoading}
                  className="w-full py-3 px-4 rounded-2xl border-2 border-[#CFECE6] bg-white hover:bg-[#F4FBF9] hover:border-[#0F766E] text-[#102A28] text-sm font-bold flex items-center justify-center gap-2.5 shadow-xs transition-colors cursor-pointer disabled:opacity-60"
                >
                  <GoogleIcon />
                  <span>
                    {googleConnecting
                      ? 'Đang mở Google...'
                      : authTab === 'register'
                        ? 'Đăng ký nhanh bằng Google'
                        : 'Đăng nhập bằng Google'}
                  </span>
                </button>

                <p className="text-[11px] text-center text-[#4E6B68]">
                  Tự động đồng bộ toàn bộ thú cưng &amp; lịch hẹn nếu bạn đã từng đăng ký bằng Google.
                </p>

                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-[#E2F4EF]" />
                  <span className="shrink mx-3 text-[11px] font-semibold uppercase tracking-wider text-[#4E6B68]">
                    Hoặc dùng tài khoản website
                  </span>
                  <div className="flex-grow border-t border-[#E2F4EF]" />
                </div>
              </div>
            )}

            {combinedError && (
              <div
                role="alert"
                className="p-3 rounded bg-[#FFF5F5] border border-[#FFD6D9] text-xs font-medium text-[#C81E2B] space-y-1.5"
              >
                <p>{combinedError}</p>
                {googleSetupHint && (
                  <p className="text-[11px] text-[#7F1D1D] break-all">
                    Callback URL cho Google Cloud Console: <strong>{googleSetupHint}</strong>
                  </p>
                )}
              </div>
            )}

            {/* Login Tab */}
            {authTab === 'login' && (
              <form onSubmit={handleNativeLoginSubmit} className="space-y-3">
                <div>
                  <label className="text-xs font-bold text-[#102A28] block mb-1">
                    Email tài khoản
                  </label>
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="vd: minhanh@gmail.com"
                    className="w-full px-3.5 py-2.5 rounded border border-[#CFECE6] bg-[#F3FBF9] text-sm text-[#102A28]"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-[#102A28]">Mật khẩu</label>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotEmail(loginEmail);
                        setForgotStep('verify');
                        setAuthTab('forgot');
                        setLocalFormError(null);
                      }}
                      className="text-xs font-semibold text-[#0F766E] hover:underline cursor-pointer"
                    >
                      Quên mật khẩu?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showLoginPwd ? 'text' : 'password'}
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Nhập mật khẩu của bạn"
                      className="w-full px-3.5 py-2.5 pr-10 rounded border border-[#CFECE6] bg-[#F3FBF9] text-sm text-[#102A28]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPwd((v) => !v)}
                      aria-label={showLoginPwd ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#4E6B68] hover:text-[#102A28] cursor-pointer"
                    >
                      {showLoginPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-3 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{authLoading ? 'Đang đăng nhập...' : 'Đăng nhập tài khoản'}</span>
                </button>
              </form>
            )}

            {/* Register Tab */}
            {authTab === 'register' && (
              <form onSubmit={handleNativeRegisterSubmit} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-[#102A28] block mb-1">
                      Họ và tên *
                    </label>
                    <input
                      type="text"
                      required
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="VD: Nguyễn Minh Anh"
                      className="w-full px-3.5 py-2.5 rounded border border-[#CFECE6] bg-[#F3FBF9] text-sm text-[#102A28]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-[#102A28] block mb-1">
                      Số điện thoại Zalo *
                    </label>
                    <input
                      type="tel"
                      required
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="VD: 0908 456 789"
                      className="w-full px-3.5 py-2.5 rounded border border-[#CFECE6] bg-[#F3FBF9] text-sm text-[#102A28] tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-[#102A28] block mb-1">
                    Email đăng nhập *
                  </label>
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="vd: minhanh@gmail.com"
                    className="w-full px-3.5 py-2.5 rounded border border-[#CFECE6] bg-[#F3FBF9] text-sm text-[#102A28]"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-[#102A28] block mb-1">
                    Email nhận thông báo tái khám &amp; tiêm phòng (tùy chọn)
                  </label>
                  <input
                    type="email"
                    value={regNotificationEmail}
                    onChange={(e) => setRegNotificationEmail(e.target.value)}
                    placeholder="Để trống nếu nhận qua email đăng nhập"
                    className="w-full px-3.5 py-2.5 rounded border border-[#CFECE6] bg-[#F3FBF9] text-sm text-[#102A28]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-[#102A28] block mb-1">
                      Mật khẩu (≥ 6 ký tự) *
                    </label>
                    <div className="relative">
                      <input
                        type={showRegPwd ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Tối thiểu 6 ký tự"
                        className="w-full px-3.5 py-2.5 pr-9 rounded border border-[#CFECE6] bg-[#F3FBF9] text-sm text-[#102A28]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPwd((v) => !v)}
                        aria-label={showRegPwd ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#4E6B68] cursor-pointer"
                      >
                        {showRegPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-[#102A28] block mb-1">
                      Nhập lại mật khẩu *
                    </label>
                    <input
                      type={showRegPwd ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={regConfirmPassword}
                      onChange={(e) => setRegConfirmPassword(e.target.value)}
                      placeholder="Nhập lại mật khẩu"
                      className="w-full px-3.5 py-2.5 rounded border border-[#CFECE6] bg-[#F3FBF9] text-sm text-[#102A28]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-3 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-bold cursor-pointer disabled:opacity-60 transition-colors"
                >
                  {authLoading ? 'Đang tạo tài khoản...' : 'Tạo tài khoản & Bắt đầu'}
                </button>
              </form>
            )}

            {/* Forgot Password Tab */}
            {authTab === 'forgot' && (
              <div className="space-y-3">
                {forgotStep === 'verify' ? (
                  <form onSubmit={handleForgotVerifySubmit} className="space-y-3">
                    <div className="p-3.5 rounded-md bg-[#F4FBF9] border border-[#CFECE6] text-xs text-[#4E6B68] leading-relaxed">
                      Nhập <strong className="text-[#102A28]">Email</strong> và{' '}
                      <strong className="text-[#102A28]">Số điện thoại đã đăng ký</strong> để xác minh quyền sở hữu và đặt lại mật khẩu mới.
                    </div>
                    <div>
                      <label className="text-xs font-bold text-[#102A28] block mb-1">
                        Email tài khoản *
                      </label>
                      <input
                        type="email"
                        required
                        value={forgotEmail}
                        onChange={(e) => setForgotEmail(e.target.value)}
                        placeholder="vd: minhanh@gmail.com"
                        className="w-full px-3.5 py-2.5 rounded border border-[#CFECE6] bg-[#F3FBF9] text-sm text-[#102A28]"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-[#102A28] block mb-1">
                        Số điện thoại đã đăng ký *
                      </label>
                      <input
                        type="tel"
                        required
                        value={forgotPhone}
                        onChange={(e) => setForgotPhone(e.target.value)}
                        placeholder="VD: 0908 456 789"
                        className="w-full px-3.5 py-2.5 rounded border border-[#CFECE6] bg-[#F3FBF9] text-sm text-[#102A28] tabular-nums"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={forgotLoading}
                      className="w-full py-3 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-bold cursor-pointer disabled:opacity-60 transition-colors"
                    >
                      {forgotLoading ? 'Đang xác minh...' : 'Xác minh & Lấy mã đặt lại mật khẩu'}
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleGoogleCloudAuth('login')}
                      disabled={googleConnecting}
                      className="w-full py-2.5 px-4 rounded-xl border border-[#CFECE6] bg-white hover:border-[#0F766E] text-xs font-bold text-[#102A28] inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <GoogleIcon />
                      <span>Tài khoản Google? Đăng nhập Google để đặt mật khẩu mới</span>
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleForgotResetSubmit} className="space-y-3">
                    <div className="p-3.5 rounded-md bg-[#ECFDF5] border border-[#A7F3D0] text-xs text-[#065F46] space-y-1">
                      <p className="font-bold">
                        Đã xác minh quyền sở hữu tài khoản {forgotMaskedEmail}!
                      </p>
                      {forgotCodeHint && (
                        <p>
                          Mã xác thực khôi phục 6 chữ số của bạn:{' '}
                          <strong className="text-sm tabular-nums bg-white px-2 py-0.5 rounded-md border border-[#A7F3D0]">
                            {forgotCodeHint}
                          </strong>
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="text-xs font-bold text-[#102A28] block mb-1">
                        Mã xác thực (6 chữ số)
                      </label>
                      <input
                        type="text"
                        required
                        value={forgotCodeInput}
                        onChange={(e) => setForgotCodeInput(e.target.value)}
                        placeholder="Nhập 6 chữ số"
                        className="w-full px-3.5 py-2.5 rounded border border-[#CFECE6] bg-[#F3FBF9] text-sm font-bold text-[#102A28] tabular-nums"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-bold text-[#102A28] block mb-1">
                          Mật khẩu mới (≥ 6 ký tự)
                        </label>
                        <input
                          type="password"
                          required
                          minLength={6}
                          value={forgotNewPwd}
                          onChange={(e) => setForgotNewPwd(e.target.value)}
                          placeholder="Mật khẩu mới"
                          className="w-full px-3.5 py-2.5 rounded border border-[#CFECE6] bg-[#F3FBF9] text-sm text-[#102A28]"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-bold text-[#102A28] block mb-1">
                          Xác nhận mật khẩu mới
                        </label>
                        <input
                          type="password"
                          required
                          minLength={6}
                          value={forgotConfirmPwd}
                          onChange={(e) => setForgotConfirmPwd(e.target.value)}
                          placeholder="Nhập lại mật khẩu"
                          className="w-full px-3.5 py-2.5 rounded border border-[#CFECE6] bg-[#F3FBF9] text-sm text-[#102A28]"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setForgotStep('verify')}
                        className="px-4 py-2.5 rounded-xl border border-[#CFECE6] text-xs font-bold text-[#4E6B68] cursor-pointer"
                      >
                        Quay lại
                      </button>
                      <button
                        type="submit"
                        disabled={forgotLoading}
                        className="flex-1 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-bold cursor-pointer disabled:opacity-60"
                      >
                        {forgotLoading ? 'Đang cập nhật...' : 'Đặt lại mật khẩu & Đăng nhập'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>
        ) : (
          /* Authenticated Views */
          <div className="mt-4 space-y-4">
            {/* Customer info strip */}
            <div className="flex items-center justify-between gap-3 p-3 rounded-md bg-[#F4FBF9] border border-[#CFECE6]">
              <div className="flex items-center gap-2.5 min-w-0">
                {customer.avatarUrl ? (
                  <img
                    src={customer.avatarUrl}
                    alt={customer.displayName}
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-full object-cover border border-[#CFECE6] shrink-0"
                  />
                ) : (
                  <UserCircle2 className="w-9 h-9 text-[#0F766E] shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-sm font-bold text-[#102A28] truncate">
                      {customer.displayName}
                    </p>
                    {customer.authProviders?.includes('google') && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] text-[10px] font-bold text-[#047857] shrink-0">
                        <CheckCircle2 className="w-3 h-3" />
                        Google Sync
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#4E6B68] truncate">{customer.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void onLogout()}
                className="px-3 py-1.5 rounded-xl border border-[#CFECE6] bg-white hover:border-[#C81E2B] hover:text-[#C81E2B] text-xs font-semibold text-[#4E6B68] inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Đăng xuất</span>
              </button>
            </div>

            {/* Signed-in Switcher: Pets vs Account Management */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-md bg-[#E6F8F4]">
              <button
                type="button"
                onClick={() => {
                  setSignedInTab('pets');
                  setLocalFormError(null);
                  setPwdFeedback(null);
                }}
                className={`py-2 px-3 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  signedInTab === 'pets'
                    ? 'bg-[#0F766E] text-white shadow-sm'
                    : 'text-[#4E6B68] hover:text-[#102A28]'
                }`}
              >
                <PawPrint className="w-4 h-4 shrink-0" />
                <span>Hồ sơ thú cưng ({userPets.length})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSignedInTab('account');
                  setLocalFormError(null);
                  setPwdFeedback(null);
                }}
                className={`py-2 px-3 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  signedInTab === 'account'
                    ? 'bg-[#0F766E] text-white shadow-sm'
                    : 'text-[#4E6B68] hover:text-[#102A28]'
                }`}
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Tài khoản &amp; Thông báo</span>
              </button>
            </div>

            {combinedError && (
              <div
                role="alert"
                className="p-3 rounded bg-[#FFF5F5] border border-[#FFD6D9] text-xs font-medium text-[#C81E2B]"
              >
                {combinedError}
              </div>
            )}

            {signedInTab === 'account' ? (
              <div className="space-y-4">
                {/* Google Account Auto-Sync Card */}
                <div className="p-3.5 rounded-md bg-[#F4FBF9] border border-[#CFECE6] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#102A28] inline-flex items-center gap-1.5">
                      <RefreshCw className="w-3.5 h-3.5 text-[#0F766E]" />
                      <span>Đồng bộ tài khoản Google</span>
                    </span>
                    {customer.authProviders?.includes('google') ? (
                      <span className="text-[11px] font-bold text-[#047857] bg-[#ECFDF5] border border-[#A7F3D0] px-2.5 py-0.5 rounded-full">
                        Đã đồng bộ
                      </span>
                    ) : (
                      <span className="text-[11px] font-semibold text-[#B45309] bg-[#FFFBEB] border border-[#FDE68A] px-2.5 py-0.5 rounded-full">
                        Chưa liên kết
                      </span>
                    )}
                  </div>

                  {customer.authProviders?.includes('google') ? (
                    <p className="text-xs text-[#4E6B68]">
                      Tài khoản đã tự động đồng bộ dữ liệu với Google (
                      <strong className="text-[#102A28]">
                        {customer.linkedGoogleEmail || customer.email}
                      </strong>
                      ). Bạn có thể đăng nhập bằng Google hoặc Email/Mật khẩu đều giữ nguyên thú cưng và lịch hẹn.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-xs text-[#4E6B68]">
                        Nếu bạn từng đăng ký tài khoản Google trước đây, bấm liên kết để tự động đồng bộ hồ sơ thú cưng &amp; lịch khám.
                      </p>
                      <button
                        type="button"
                        onClick={() => void handleGoogleCloudAuth('link')}
                        disabled={googleConnecting}
                        className="w-full py-2 px-3 rounded-xl border border-[#CFECE6] bg-white hover:border-[#0F766E] text-xs font-bold text-[#102A28] inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <GoogleIcon />
                        <span>
                          {googleConnecting
                            ? 'Đang kết nối Google...'
                            : 'Liên kết & Đồng bộ tài khoản Google'}
                        </span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Phone + Notification Email Form */}
                <form
                  onSubmit={handleSaveAccountProfile}
                  className="p-4 rounded-md bg-[#F4FBF9] border border-[#CFECE6] space-y-3"
                >
                  <p className="text-xs font-bold text-[#102A28] flex items-center gap-1.5">
                    <BellRing className="w-4 h-4 text-[#0F766E]" />
                    <span>Thông tin liên hệ &amp; Email nhận thông báo tái khám / tiêm phòng</span>
                  </p>

                  <div>
                    <label className="text-xs font-semibold text-[#4E6B68] block mb-1">
                      Tên hiển thị
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      className="w-full px-3 py-2 rounded border border-[#CFECE6] bg-white text-sm text-[#102A28]"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[#4E6B68] flex items-center gap-1 mb-1">
                      <Phone className="w-3.5 h-3.5 text-[#0F766E]" />
                      <span>Số điện thoại Zalo (nhận video bé mỗi 2h &amp; đặt lịch)</span>
                    </label>
                    <input
                      type="tel"
                      value={profilePhone}
                      onChange={(e) => setProfilePhone(e.target.value)}
                      placeholder="VD: 0908 456 789"
                      className="w-full px-3 py-2 rounded border border-[#CFECE6] bg-white text-sm text-[#102A28] tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-[#4E6B68] flex items-center gap-1 mb-1">
                      <Mail className="w-3.5 h-3.5 text-[#0F766E]" />
                      <span>Email nhận thông báo tái khám &amp; tiêm phòng</span>
                    </label>
                    <input
                      type="email"
                      required
                      value={profileNotifEmail}
                      onChange={(e) => setProfileNotifEmail(e.target.value)}
                      placeholder="VD: baongoc.pet@gmail.com"
                      className="w-full px-3 py-2 rounded border border-[#CFECE6] bg-white text-sm text-[#102A28]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="w-full py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-60 transition-colors"
                  >
                    {savingProfile
                      ? 'Đang lưu thay đổi...'
                      : 'Lưu SĐT & Email nhận thông báo'}
                  </button>
                </form>

                {/* Change or Set Password Form */}
                <form
                  onSubmit={handleChangePasswordSubmit}
                  className="p-4 rounded-md bg-white border border-[#CFECE6] space-y-3"
                >
                  <p className="text-xs font-bold text-[#102A28] flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4 text-[#0F766E]" />
                    <span>
                      {customer.hasPassword
                        ? 'Đổi mật khẩu tài khoản'
                        : 'Tạo mật khẩu đăng nhập website'}
                    </span>
                  </p>

                  {!customer.hasPassword && (
                    <p className="text-[11px] text-[#4E6B68]">
                      Tài khoản Google của bạn chưa đặt mật khẩu riêng. Tạo mật khẩu để đăng nhập linh hoạt cả bằng Email + Mật khẩu.
                    </p>
                  )}

                  {pwdFeedback && (
                    <div className="p-2.5 rounded bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-semibold text-[#047857]">
                      {pwdFeedback}
                    </div>
                  )}

                  {customer.hasPassword && (
                    <div>
                      <label className="text-xs font-semibold text-[#4E6B68] block mb-1">
                        Mật khẩu hiện tại
                      </label>
                      <input
                        type="password"
                        required
                        value={currentPwd}
                        onChange={(e) => setCurrentPwd(e.target.value)}
                        placeholder="Nhập mật khẩu hiện tại"
                        className="w-full px-3 py-2 rounded border border-[#CFECE6] bg-[#F3FBF9] text-sm text-[#102A28]"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-xs font-semibold text-[#4E6B68] block mb-1">
                        Mật khẩu mới (≥ 6 ký tự)
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={newPwd}
                        onChange={(e) => setNewPwd(e.target.value)}
                        placeholder="Mật khẩu mới"
                        className="w-full px-3 py-2 rounded border border-[#CFECE6] bg-[#F3FBF9] text-sm text-[#102A28]"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-[#4E6B68] block mb-1">
                        Xác nhận mật khẩu mới
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={confirmNewPwd}
                        onChange={(e) => setConfirmNewPwd(e.target.value)}
                        placeholder="Nhập lại mật khẩu"
                        className="w-full px-3 py-2 rounded border border-[#CFECE6] bg-[#F3FBF9] text-sm text-[#102A28]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={savingPwd}
                    className="w-full py-2.5 rounded-xl border border-[#0F766E] text-[#0F766E] hover:bg-[#0F766E] hover:text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-60 transition-colors"
                  >
                    {savingPwd
                      ? 'Đang cập nhật mật khẩu...'
                      : customer.hasPassword
                        ? 'Cập nhật mật khẩu mới'
                        : 'Tạo mật khẩu website'}
                  </button>
                </form>
              </div>
            ) : showAddForm ? (
              <form onSubmit={handleCreatePet} className="space-y-3.5">
                {userPets.length === 0 && (
                  <p className="text-xs text-[#4E6B68] bg-[#F4FBF9] border border-[#CFECE6] rounded p-3">
                    Bạn chưa có hồ sơ thú cưng nào. Hãy điền thông tin bé đầu tiên để thanh công cụ hiển thị thông tin bé của riêng bạn nhé!
                  </p>
                )}

                <div>
                  <label className="text-xs font-bold text-[#102A28] block mb-1">
                    Tên thú cưng *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="VD: Mochi, Sữa, Lucky, Mít..."
                    className="w-full px-3.5 py-2.5 rounded border border-[#CFECE6] bg-[#F3FBF9] text-sm text-[#102A28]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-[#102A28] block mb-1">Loài</label>
                    <select
                      value={species}
                      onChange={(e) => handleSpeciesChange(e.target.value as Species)}
                      className="w-full px-3.5 py-2.5 rounded border border-[#CFECE6] text-sm bg-white text-[#102A28]"
                    >
                      <option value="cat">Mèo</option>
                      <option value="dog">Chó</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-[#102A28] block mb-1">Giống</label>
                    <input
                      type="text"
                      list="breed-datalist"
                      value={breed}
                      onChange={(e) => setBreed(e.target.value)}
                      placeholder="Chọn hoặc nhập giống"
                      className="w-full px-3.5 py-2.5 rounded border border-[#CFECE6] bg-[#F3FBF9] text-sm text-[#102A28]"
                    />
                    <datalist id="breed-datalist">
                      {BREED_SUGGESTIONS[species].map((b) => (
                        <option key={b} value={b} />
                      ))}
                    </datalist>
                  </div>
                </div>

                {/* Exact Birth Date Picker + Real Age Auto-Calculation */}
                <div className="p-3 rounded-md bg-[#FFF7ED] border border-[#FED7AA] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="auth-pet-birthdate"
                      className="text-xs font-bold text-[#9A3412]"
                    >
                      Ngày bé chào đời (tính tuổi thật tự động)
                    </label>
                    {birthDate && (
                      <button
                        type="button"
                        onClick={() => setBirthDate('')}
                        className="text-[11px] font-semibold text-[#C2410C] hover:underline cursor-pointer"
                      >
                        Xóa ngày sinh
                      </button>
                    )}
                  </div>
                  <input
                    id="auth-pet-birthdate"
                    type="date"
                    max={vnToday}
                    value={birthDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      setBirthDate(val);
                      if (val) {
                        const calc = calculateAgeFromBirthDate(val, vnToday);
                        if (calc) {
                          setAgeYears(String(calc.ageYears));
                        }
                      }
                    }}
                    className="w-full px-3 py-2 rounded border border-[#FED7AA] bg-white text-sm text-[#102A28] tabular-nums"
                  />
                  {calculatedBirthInfo && (
                    <p className="text-xs font-semibold text-[#9A3412] tabular-nums">
                      Tuổi thật tính đến hôm nay: {calculatedBirthInfo.ageLabel}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label
                      htmlFor="auth-pet-age"
                      className="text-xs font-bold text-[#102A28] block mb-1"
                    >
                      Tuổi (năm)
                    </label>
                    <input
                      id="auth-pet-age"
                      type="text"
                      inputMode="decimal"
                      value={ageYears}
                      onChange={(e) => {
                        const clean = e.target.value.replace(',', '.').replace(/[^0-9.]/g, '');
                        if (clean.split('.').length <= 2) {
                          setAgeYears(clean);
                          if (birthDate) setBirthDate('');
                        }
                      }}
                      placeholder="VD: 0.5 hoặc 2"
                      className="w-full px-3 py-2.5 rounded border border-[#CFECE6] bg-[#F3FBF9] text-sm text-[#102A28] tabular-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="auth-pet-weight"
                      className="text-xs font-bold text-[#102A28] block mb-1"
                    >
                      Cân nặng (kg)
                    </label>
                    <input
                      id="auth-pet-weight"
                      type="text"
                      inputMode="decimal"
                      value={weightKg}
                      onChange={(e) => {
                        const clean = e.target.value.replace(',', '.').replace(/[^0-9.]/g, '');
                        if (clean.split('.').length <= 2) setWeightKg(clean);
                      }}
                      placeholder="VD: 4.2"
                      className="w-full px-3 py-2.5 rounded border border-[#CFECE6] bg-[#F3FBF9] text-sm text-[#102A28] tabular-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="auth-pet-height"
                      className="text-xs font-bold text-[#102A28] block mb-1"
                    >
                      Chiều cao (cm)
                    </label>
                    <input
                      id="auth-pet-height"
                      type="text"
                      inputMode="numeric"
                      value={heightCm}
                      onChange={(e) => setHeightCm(e.target.value.replace(/[^0-9]/g, ''))}
                      placeholder="VD: 25"
                      className="w-full px-3 py-2.5 rounded border border-[#CFECE6] bg-[#F3FBF9] text-sm text-[#102A28] tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-[#102A28] block mb-1">
                    Lưu ý sức khỏe / Thói quen
                  </label>
                  <textarea
                    rows={2}
                    value={medicalNotes}
                    onChange={(e) => setMedicalNotes(e.target.value)}
                    placeholder="VD: Dị ứng hải sản, nhát người lạ, đang theo dõi da liễu..."
                    className="w-full px-3.5 py-2.5 rounded border border-[#CFECE6] bg-[#F3FBF9] text-sm text-[#102A28]"
                  />
                </div>

                <div className="flex items-center gap-2 pt-1">
                  {userPets.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowAddForm(false)}
                      className="px-4 py-2.5 rounded-xl border border-[#CFECE6] text-sm font-semibold text-[#4E6B68] hover:text-[#102A28] cursor-pointer"
                    >
                      Quay lại
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={submittingPet}
                    className="flex-1 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold cursor-pointer disabled:opacity-60 transition-colors"
                  >
                    {submittingPet ? 'Đang lưu hồ sơ...' : 'Lưu thông tin thú cưng'}
                  </button>
                </div>
              </form>
            ) : (
              <>
                <div className="space-y-2.5">
                  {userPets.map((pet) => {
                    const selected = pet.id === activePetId;
                    return (
                      <div
                        key={pet.id}
                        className={`p-3.5 rounded-md border flex items-center justify-between gap-3 transition-colors ${
                          selected
                            ? 'border-[#0F766E] bg-[#EBFBF7]'
                            : 'border-[#CFECE6] bg-white hover:border-[#14B8A6]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onSelectPet(pet.id);
                            onClose();
                          }}
                          className="flex items-center gap-3 text-left flex-1 min-w-0 cursor-pointer"
                        >
                          <PetAvatar
                            variant={pet.avatarVariant}
                            species={pet.species}
                            avatarUrl={pet.avatarUrl}
                            alt={`Ảnh ${pet.name}`}
                            size={44}
                          />
                          <div className="min-w-0">
                            <p className="font-display text-lg font-bold text-[#102A28] truncate">
                              {pet.name}
                            </p>
                            <p className="text-xs text-[#4E6B68] tabular-nums truncate">
                              {pet.breed} · {pet.ageLabel} · {pet.weightKg}kg
                              {pet.heightCm ? ` · ${pet.heightCm}cm` : ''}
                            </p>
                          </div>
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {selected && (
                            <span className="w-7 h-7 rounded-full bg-[#0F766E] text-white flex items-center justify-center">
                              <Check className="w-4 h-4" />
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => void onDeletePet(pet.id)}
                            title={`Xóa hồ sơ ${pet.name}`}
                            aria-label={`Xóa hồ sơ ${pet.name}`}
                            className="p-2 rounded-xl text-[#4E6B68] hover:text-[#C81E2B] hover:bg-[#FFF0F1] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowAddForm(true)}
                    className="py-2.5 px-4 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Thêm thú cưng mới</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onNavigateProfiles();
                    }}
                    className="py-2.5 px-4 rounded-xl border border-[#CFECE6] hover:border-[#0F766E] text-sm font-semibold text-[#102A28] cursor-pointer transition-colors"
                  >
                    Mở sổ sức khỏe chi tiết
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
