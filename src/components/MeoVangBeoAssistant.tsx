import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Loader2,
  Mic,
  Minimize2,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  X,
  XCircle,
} from 'lucide-react';
import {
  AgeGroup,
  AiQuotaState,
  AppModule,
  ChatMessage,
  PetProfile,
  Species,
} from '../types/petCare';
import { formatNowTime } from '../utils/formatters';
import { createInitialChatMessages, isForbiddenPayosTopic } from '../utils/triageEngine';
import { MeoVangBeoCompactIcon } from './MeoVangBeoCompactIcon';
import { PinkCatPose, PinkCatSpriteMascot, preloadPinkCatSprites } from './PinkCatSpriteMascot';
import pinkCatFace2dSrc from '../assets/images/pink_cat_face_2d_opt.webp';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
}

interface SpeechRecognitionLike extends EventTarget {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

interface WindowWithSpeech extends Window {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
}

interface MeoVangBeoAssistantProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  activePet: PetProfile;
  pendingPrompt: string | null;
  onConsumePendingPrompt: () => void;
  aiQuota: AiQuotaState;
  aiQuotaToken: string;
  onUpdateAiQuota: (nextQuota: AiQuotaState, nextToken: string) => void;
  onJumpToEmergencyBooking: (symptomText: string) => void;
  onNavigateModule: (module: AppModule) => void;
}

const SPEECH_LINES = [
  'Meow! Bé có dấu hiệu lạ? Hỏi mình nhé!',
  'Cần bác sĩ 24/7? Bấm mình chỉ cho!',
  'Nhớ lưu nhật ký sức khỏe cho bé nha!',
];

const QUICK_PROMPTS = [
  'Mèo nhà mình bỏ ăn, nôn ra dịch vàng',
  'Chó bị đau chân sau, đi khập khiễng',
  'Tư vấn đặt lịch bác sĩ khẩn cấp 24/7',
  'Cách tính phí dịch vụ & thuê người trông giữ',
];

export const MeoVangBeoSvg: React.FC<{
  isWalking: boolean;
  facingRight: boolean;
  compact?: boolean;
  pose?: PinkCatPose;
}> = ({ isWalking, facingRight, compact = false, pose }) => {
  if (compact) {
    return <MeoVangBeoCompactIcon facingRight={facingRight} />;
  }

  return (
    <PinkCatSpriteMascot
      pose={pose || (isWalking ? 'walk' : 'sit')}
      facingRight={facingRight}
    />
  );
};

export const MeoVangBeoAssistant: React.FC<MeoVangBeoAssistantProps> = ({
  isOpen,
  onOpenChange,
  activePet,
  pendingPrompt,
  onConsumePendingPrompt,
  aiQuota,
  aiQuotaToken,
  onUpdateAiQuota,
  onJumpToEmergencyBooking,
  onNavigateModule,
}) => {
  const [isDismissed, setIsDismissed] = useState<boolean>(false);
  const [isResting, setIsResting] = useState<boolean>(false);
  const [isHovered, setIsHovered] = useState<boolean>(false);
  const [speechIndex, setSpeechIndex] = useState<number>(0);

  // Patrol & 4-pose life cycle state (walk -> stand -> sit -> lie -> turn & walk)
  const [posX, setPosX] = useState<number>(28);
  const [facingRight, setFacingRight] = useState<boolean>(true);
  const [catPose, setCatPose] = useState<PinkCatPose>('walk');
  const posRef = useRef<number>(28);
  const dirRef = useRef<number>(1);

  // Chat state
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    createInitialChatMessages(activePet),
  );
  const [inputText, setInputText] = useState<string>('');
  const [isSending, setIsSending] = useState<boolean>(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [useActivePetContext, setUseActivePetContext] = useState<boolean>(true);
  const [manualSpecies, setManualSpecies] = useState<Species | undefined>(undefined);
  const [manualAge, setManualAge] = useState<AgeGroup | undefined>(undefined);
  const [lastPendingQuestion, setLastPendingQuestion] = useState<string>('');
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const isSendingRef = useRef<boolean>(false);

  // Voice-to-text search & confirmation state
  const [isListening, setIsListening] = useState<boolean>(false);
  const [interimTranscript, setInterimTranscript] = useState<string>('');
  const [voiceConfirmText, setVoiceConfirmText] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const latestVoiceTextRef = useRef<string>('');
  const voiceErrorOccurredRef = useRef<boolean>(false);

  useEffect(() => {
    void preloadPinkCatSprites();
    const timer = window.setInterval(() => {
      setSpeechIndex((prev) => (prev + 1) % SPEECH_LINES.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (isDismissed || isOpen) return;
    if (isResting) {
      setCatPose('lie');
      return;
    }
    if (isHovered) {
      setCatPose('stand');
      return;
    }
    if (prefersReduced) {
      setCatPose('sit');
      return;
    }

    // Natural living cat rhythm: walk -> stand -> sit -> lie -> stand -> walk
    const sequence: Array<{ pose: PinkCatPose; durationSec: number }> = [
      { pose: 'walk', durationSec: 5.0 },
      { pose: 'stand', durationSec: 1.8 },
      { pose: 'sit', durationSec: 2.8 },
      { pose: 'lie', durationSec: 3.4 },
      { pose: 'stand', durationSec: 1.2 },
    ];
    let stepIdx = 0;
    let stepElapsed = 0;
    let currentPose: PinkCatPose = 'walk';
    setCatPose('walk');

    let rafId = 0;
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (!document.hidden) {
        stepElapsed += dt;
        const activeStep = sequence[stepIdx];
        if (stepElapsed >= activeStep.durationSec) {
          stepElapsed = 0;
          stepIdx = (stepIdx + 1) % sequence.length;
          currentPose = sequence[stepIdx].pose;
          setCatPose(currentPose);
        }

        // Only move horizontally across the floor while in the WALK pose!
        if (currentPose === 'walk') {
          const maxX = Math.max(40, window.innerWidth - 260);
          const speed = 46;
          let next = posRef.current + dirRef.current * speed * dt;

          if (next >= maxX) {
            next = maxX;
            dirRef.current = -1;
            setFacingRight(false);
          } else if (next <= 20) {
            next = 20;
            dirRef.current = 1;
            setFacingRight(true);
          }

          posRef.current = next;
          setPosX(next);
        }
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isDismissed, isResting, isHovered, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    setNowMs(Date.now());
    const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, [isOpen]);

  useEffect(() => {
    if (pendingPrompt && isOpen) {
      void sendUserMessage(pendingPrompt);
      onConsumePendingPrompt();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingPrompt, isOpen]);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages, isOpen, isListening, voiceConfirmText, isSending]);

  useEffect(() => {
    if (!isOpen && recognitionRef.current) {
      recognitionRef.current.abort();
      recognitionRef.current = null;
      setIsListening(false);
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
        recognitionRef.current = null;
      }
    };
  }, []);

  const quotaTimestamps = Array.isArray(aiQuota?.timestamps) ? aiQuota.timestamps : [];
  const activeWindowTimestamps = quotaTimestamps.filter(
    (ts) => ts > nowMs - (aiQuota?.windowHours || 6) * 60 * 60 * 1000,
  );
  const remainingQuestions = Math.max(0, aiQuota.maxQuestions - activeWindowTimestamps.length);
  const oldestResetAtMs =
    activeWindowTimestamps.length > 0
      ? activeWindowTimestamps[0] + aiQuota.windowHours * 60 * 60 * 1000
      : aiQuota.resetAtMs;
  const isQuotaExhausted = remainingQuestions <= 0;

  const formatWaitDuration = (targetMs: number | null): string => {
    if (!targetMs || targetMs <= nowMs) return 'ít phút nữa';
    const totalMins = Math.max(1, Math.ceil((targetMs - nowMs) / 60000));
    const h = Math.floor(totalMins / 60);
    const m = totalMins % 60;
    if (h > 0 && m > 0) return `${h} giờ ${m} phút`;
    if (h > 0) return `${h} giờ`;
    return `${m} phút`;
  };

  const sendUserMessage = async (
    text: string,
    overrideSpecies?: Species,
    overrideAge?: AgeGroup,
  ) => {
    const trimmed = text.trim();
    if (!trimmed || isSendingRef.current) return;

    if (isQuotaExhausted) {
      const limitMsg: ChatMessage = {
        id: `c-limit-${Date.now()}`,
        sender: 'cat',
        isError: true,
        text: `Bạn đã dùng hết ${aiQuota.maxQuestions} câu hỏi (dưới 20 câu mỗi ${aiQuota.windowHours} tiếng). Lượt hỏi mới sẽ mở lại sau ${formatWaitDuration(oldestResetAtMs)}.`,
        timestamp: formatNowTime(),
      };
      setMessages((prev) => [...prev, limitMsg]);
      return;
    }

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: trimmed,
      timestamp: formatNowTime(),
    };

    if (isForbiddenPayosTopic(trimmed)) {
      const blockedMsg: ChatMessage = {
        id: `c-blocked-${Date.now()}`,
        sender: 'cat',
        isError: true,
        text: 'Khung chat Mèo Hồng AI không hỗ trợ và nghiêm cấm mọi câu hỏi hoặc thông tin về PayOS. Lượt hỏi của bạn không bị trừ — hãy hỏi mình về sức khỏe thú cưng hoặc thanh toán VietQR nhé!',
        timestamp: formatNowTime(),
      };
      setMessages((prev) => [...prev, userMsg, blockedMsg]);
      return;
    }

    const historySnapshot = messages
      .filter((m) => !m.isError)
      .slice(-3)
      .map((m) => ({ sender: m.sender, text: m.text.slice(0, 240) }));

    setMessages((prev) => [...prev, userMsg]);
    isSendingRef.current = true;
    setIsSending(true);

    const species = overrideSpecies ?? (useActivePetContext ? activePet.species : manualSpecies);
    const ageGroup = overrideAge ?? (useActivePetContext ? activePet.ageGroup : manualAge);

    const petContext =
      useActivePetContext && !overrideSpecies && !overrideAge
        ? {
            name: activePet.name,
            species: activePet.species,
            breed: activePet.breed,
            ageLabel: activePet.ageLabel,
            ageGroup: activePet.ageGroup,
            weightKg: activePet.weightKg,
            medicalNotes: activePet.medicalNotes,
            recentLogs: activePet.logs
              .slice(0, 3)
              .map((l) => `${l.date} (${l.tagLabel}): ${l.note}`),
          }
        : {
            species,
            ageGroup,
          };

    try {
      const response = await fetch('/api/meo-hong/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PetHealthCareClient',
          ...(aiQuotaToken ? { 'x-meo-quota-token': aiQuotaToken } : {}),
        },
        body: JSON.stringify({
          message: trimmed,
          history: historySnapshot,
          petContext,
          quotaToken: aiQuotaToken,
          firestoreTimestamps: aiQuota.timestamps,
        }),
      });

      const payload = (await response.json()) as {
        reply?: Omit<ChatMessage, 'id' | 'sender' | 'timestamp'>;
        quota?: AiQuotaState;
        quotaToken?: string;
        error?: string;
        message?: string;
      };

      if (payload.quota && typeof payload.quotaToken === 'string') {
        onUpdateAiQuota(payload.quota, payload.quotaToken);
      }

      if (!response.ok || !payload.reply) {
        const errorText =
          payload.message ||
          'Mèo Hồng AI tạm thời không thể phản hồi. Lượt hỏi của bạn chưa bị trừ, vui lòng thử lại sau nhé.';
        setMessages((prev) => [
          ...prev,
          {
            id: `c-err-${Date.now()}`,
            sender: 'cat',
            isError: true,
            text: errorText,
            timestamp: formatNowTime(),
          },
        ]);
        return;
      }

      if (payload.reply.needsPetContext) {
        setLastPendingQuestion(trimmed);
      }

      const catMsg: ChatMessage = {
        id: `c-${Date.now() + 1}`,
        sender: 'cat',
        timestamp: formatNowTime(),
        ...payload.reply,
      };
      setMessages((prev) => [...prev, catMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `c-net-${Date.now()}`,
          sender: 'cat',
          isError: true,
          text: 'Mất kết nối tới máy chủ Trợ lý Mèo Hồng AI. Lượt hỏi của bạn chưa bị trừ, vui lòng kiểm tra mạng và thử lại.',
          timestamp: formatNowTime(),
        },
      ]);
    } finally {
      isSendingRef.current = false;
      setIsSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || isSending || isQuotaExhausted) return;
    const textToSend = inputText;
    setInputText('');
    void sendUserMessage(textToSend);
  };

  const stopVoiceSearch = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        setIsListening(false);
      }
    } else {
      setIsListening(false);
    }
  };

  const startVoiceSearch = () => {
    setVoiceError(null);
    setVoiceConfirmText(null);
    setInterimTranscript('');
    latestVoiceTextRef.current = '';
    voiceErrorOccurredRef.current = false;

    const speechWin = window as unknown as WindowWithSpeech;
    const SpeechRec = speechWin.SpeechRecognition || speechWin.webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceError(
        'Trình duyệt hiện tại chưa hỗ trợ nhận diện giọng nói. Bạn có thể gõ câu hỏi vào ô bên dưới nhé!',
      );
      return;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignore abort errors
      }
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = 'vi-VN';
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;

      recognition.onresult = (event) => {
        let finalPart = '';
        let interimPart = '';

        for (let i = 0; i < event.results.length; i += 1) {
          const result = event.results[i];
          const text = result[0]?.transcript || '';
          if (result.isFinal) {
            finalPart += `${text} `;
          } else {
            interimPart += `${text} `;
          }
        }

        const combined = `${finalPart}${interimPart}`.trim();
        latestVoiceTextRef.current = combined;
        setInterimTranscript(combined);
      };

      recognition.onerror = (event) => {
        voiceErrorOccurredRef.current = true;
        setIsListening(false);
        recognitionRef.current = null;

        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setVoiceError('Bạn chưa cấp quyền micro. Hãy cho phép micro trên trình duyệt rồi thử lại.');
        } else if (event.error === 'no-speech') {
          setVoiceError('Chưa nghe thấy giọng nói. Bạn hãy bấm micro và nói lại rõ hơn nhé.');
        } else if (event.error === 'audio-capture') {
          setVoiceError('Không tìm thấy thiết bị micro khả dụng trên máy của bạn.');
        } else if (event.error !== 'aborted') {
          setVoiceError('Không thể thu âm lúc này. Vui lòng thử nói lại hoặc nhập văn bản.');
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
        const spokenText = latestVoiceTextRef.current.trim();
        setInterimTranscript('');

        if (spokenText) {
          setVoiceConfirmText(spokenText);
        } else if (!voiceErrorOccurredRef.current) {
          setVoiceError('Chưa ghi nhận được nội dung nói. Bạn bấm micro thử lại nhé!');
        }
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      recognitionRef.current = null;
      setVoiceError('Không thể khởi động micro. Vui lòng kiểm tra quyền truy cập micro.');
    }
  };

  const handleConfirmVoiceText = () => {
    const confirmed = (voiceConfirmText || '').trim();
    if (!confirmed || isSending || isQuotaExhausted) return;
    setVoiceConfirmText(null);
    setVoiceError(null);
    void sendUserMessage(confirmed);
  };

  const handleResolvePetContext = (species: Species, ageGroup: AgeGroup) => {
    setUseActivePetContext(false);
    setManualSpecies(species);
    setManualAge(ageGroup);
    if (lastPendingQuestion && !isSending && !isQuotaExhausted) {
      const pending = lastPendingQuestion;
      setLastPendingQuestion('');
      void sendUserMessage(pending, species, ageGroup);
    }
  };

  return (
    <>
      {/* Patrolling or Docked Mascot (hidden completely when user clicks X) */}
      {!isOpen && !isDismissed && (
        <div
          className="fixed bottom-3 z-40 pointer-events-none select-none"
          style={
            isResting
              ? { right: '16px', transform: 'translate3d(0, 0, 0)' }
              : { left: 0, transform: `translate3d(${posX}px, 0, 0)` }
          }
        >
          <div
            className="pointer-events-auto relative flex flex-col items-start sm:items-center"
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
          >
            {/* Speech Bubble with Pause & Dismiss X */}
            <div className="mb-1.5 bg-white border border-[#CFECE6] shadow-md shadow-teal-900/10 rounded-md px-3 py-2 max-w-[250px] flex items-start gap-1.5">
              <button
                type="button"
                onClick={() => onOpenChange(true)}
                className="text-left text-xs font-medium text-[#102A28] leading-snug hover:text-[#0F766E] cursor-pointer pr-1"
              >
                {isHovered
                  ? 'Bấm để trò chuyện với Mèo Hồng!'
                  : isResting
                    ? 'Meow! Mình đang nghỉ ở góc, bấm để hỏi nhé!'
                    : SPEECH_LINES[speechIndex]}
              </button>
              <button
                type="button"
                onClick={() => setIsResting(!isResting)}
                title={isResting ? 'Cho mèo đi dạo lại' : 'Cho mèo đứng nghỉ ở góc'}
                aria-label={isResting ? 'Cho mèo đi dạo lại' : 'Cho mèo đứng nghỉ ở góc'}
                className="text-[#4E6B68] hover:text-[#0F766E] p-1 rounded-lg hover:bg-[#E6F8F4] shrink-0 cursor-pointer"
              >
                <Minimize2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsDismissed(true)}
                title="Tắt chú mèo di chuyển khỏi màn hình"
                aria-label="Tắt Mèo Hồng AI"
                className="text-[#4E6B68] hover:text-[#C81E2B] p-1 rounded-lg hover:bg-[#FFF0F1] shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Interactive Cat Button with direct quick-dismiss X badge */}
            <div className="relative">
              <button
                type="button"
                onClick={() => onOpenChange(true)}
                aria-label="Mở trợ lý Mèo Hồng AI"
                className="cursor-pointer transition-transform hover:scale-105 active:scale-95 focus-visible:outline-none"
              >
                <MeoVangBeoSvg
                  isWalking={catPose === 'walk' && !isResting && !isHovered}
                  facingRight={isResting ? false : facingRight}
                  pose={catPose}
                />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Restore 2D Pink Cat Face Button at bottom-right when dismissed */}
      {!isOpen && isDismissed && (
        <button
          type="button"
          onClick={() => setIsDismissed(false)}
          title="Bật lại Mèo Hồng AI"
          aria-label="Bật lại Mèo Hồng AI"
          className="fixed bottom-4 right-4 z-40 w-14 h-14 rounded-full bg-white border-2 border-[#F472B6] shadow-lg shadow-pink-900/18 hover:scale-108 active:scale-95 transition-transform flex items-center justify-center p-1 cursor-pointer focus-visible:outline-none overflow-hidden"
        >
          <img
            src={pinkCatFace2dSrc}
            alt="Mở lại Mèo Hồng AI"
            width={48}
            height={48}
            referrerPolicy="no-referrer"
            className="w-12 h-12 object-contain select-none"
          />
        </button>
      )}

      {/* AI Triage Chat Drawer */}
      {isOpen && (
        <aside
          aria-label="Trợ lý AI Mèo Hồng"
          className="fixed bottom-4 right-4 z-50 w-[calc(100vw-2rem)] sm:w-[420px] max-h-[82vh] bg-white rounded-md border border-[#CFECE6] shadow-2xl shadow-teal-950/15 flex flex-col overflow-hidden"
        >
          {/* Drawer Header */}
          <div className="bg-[#0F766E] text-white px-5 py-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-md bg-[#F4FBF9] flex items-center justify-center shrink-0 overflow-hidden">
                <MeoVangBeoSvg isWalking={false} facingRight={true} compact />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-lg font-bold leading-tight truncate">
                  Trợ lý Mèo Hồng AI
                </h2>
                <p className="text-xs text-white/90 truncate">
                  Sàng lọc triệu chứng & Sơ cứu chuẩn Thú y
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setIsDismissed(!isDismissed)}
                title={isDismissed ? 'Hiện lại mèo di chuyển' : 'Ẩn mèo di chuyển'}
                aria-label={isDismissed ? 'Hiện lại mèo di chuyển' : 'Ẩn mèo di chuyển'}
                className="p-2 rounded-xl hover:bg-white/15 transition-colors cursor-pointer"
              >
                {isDismissed ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                aria-label="Đóng khung chat"
                className="p-2 rounded-xl hover:bg-white/15 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Pet Context Switcher inside Chat */}
          <div className="px-4 py-2.5 bg-[#F4FBF9] border-b border-[#CFECE6] flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[#4E6B68]">
              Ngữ cảnh:{' '}
              <strong className="text-[#102A28]">
                {useActivePetContext
                  ? `${activePet.name} (${activePet.species === 'cat' ? 'Mèo' : 'Chó'}, ${activePet.ageLabel})`
                  : manualSpecies && manualAge
                    ? `${manualSpecies === 'cat' ? 'Mèo' : 'Chó'} · ${
                        manualAge === 'young'
                          ? 'Con non'
                          : manualAge === 'senior'
                            ? 'Già'
                            : 'Trưởng thành'
                      }`
                    : 'Chưa chọn loài & tuổi'}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => setUseActivePetContext(!useActivePetContext)}
              className="font-semibold text-[#0F766E] hover:text-[#0F766E] hover:underline cursor-pointer"
            >
              {useActivePetContext ? 'Hỏi cho bé khác' : `Dùng hồ sơ ${activePet.name}`}
            </button>
          </div>

          {/* 6-Hour Question Quota Bar (< 20 questions every 6 hours) */}
          <div
            className={`px-4 py-2 border-b text-xs flex items-center justify-between gap-2 ${
              isQuotaExhausted
                ? 'bg-[#FFF5F5] border-[#FFD6D9] text-[#C81E2B]'
                : 'bg-white border-[#CFECE6] text-[#4E6B68]'
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <Clock className="w-3.5 h-3.5 shrink-0 text-[#0F766E]" />
              {isQuotaExhausted ? (
                <span className="font-semibold truncate">
                  Đã hết lượt hỏi · Mở lại sau {formatWaitDuration(oldestResetAtMs)}
                </span>
              ) : (
                <span className="truncate">
                  Giới hạn <strong className="text-[#102A28]">&lt; 20 câu / {aiQuota.windowHours} giờ</strong>
                </span>
              )}
            </div>
            <span
              className={`shrink-0 font-bold tabular-nums px-2 py-0.5 rounded ${
                isQuotaExhausted
                  ? 'bg-[#FFE4E6] text-[#C81E2B]'
                  : remainingQuestions <= 4
                    ? 'bg-[#FFFBEB] text-[#B45309]'
                    : 'bg-[#E6F8F4] text-[#0F766E]'
              }`}
            >
              Còn {remainingQuestions}/{aiQuota.maxQuestions} câu
            </span>
          </div>

          {/* Quick Prompts */}
          <div className="px-4 py-2.5 border-b border-[#CFECE6] bg-white flex items-center gap-2 overflow-x-auto">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={isSending || isQuotaExhausted}
                onClick={() => void sendUserMessage(prompt)}
                className="shrink-0 px-3 py-1.5 rounded-xl bg-[#E6F8F4] hover:bg-[#CCFBF1] disabled:opacity-50 disabled:cursor-not-allowed border border-[#CFECE6] text-xs font-medium text-[#102A28] transition-colors cursor-pointer whitespace-nowrap"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Messages Stream */}
          <div
            ref={chatScrollRef}
            className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#F9FDFC]"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[90%] rounded-md px-4 py-3 text-sm leading-relaxed ${
                    msg.sender === 'user'
                      ? 'bg-[#0F766E] text-white rounded-br-sm'
                      : msg.isError
                        ? 'bg-[#FFF5F5] border border-[#FECACA] text-[#991B1B] rounded-bl-sm'
                        : 'bg-white border border-[#CFECE6] text-[#102A28] rounded-bl-sm'
                  }`}
                >
                  <p className="whitespace-pre-line">{msg.text.replace(/\*\*/g, '')}</p>

                  {msg.needsPetContext && (
                    <div className="mt-3 pt-3 border-t border-[#CFECE6] space-y-2">
                      <p className="text-xs font-bold text-[#102A28]">
                        Chọn nhanh Loài & Độ tuổi để mèo phân tích đúng:
                      </p>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleResolvePetContext('cat', 'young')}
                          className="px-2.5 py-2 rounded-xl bg-[#E6F8F4] hover:bg-[#CCFBF1] text-xs font-semibold text-[#102A28] cursor-pointer"
                        >
                          🐱 Mèo con (&lt;1 tuổi)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResolvePetContext('cat', 'adult')}
                          className="px-2.5 py-2 rounded-xl bg-[#E6F8F4] hover:bg-[#CCFBF1] text-xs font-semibold text-[#102A28] cursor-pointer"
                        >
                          🐱 Mèo trưởng thành
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResolvePetContext('cat', 'senior')}
                          className="px-2.5 py-2 rounded-xl bg-[#E6F8F4] hover:bg-[#CCFBF1] text-xs font-semibold text-[#102A28] cursor-pointer"
                        >
                          🐱 Mèo lớn tuổi (&ge;7t)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResolvePetContext('dog', 'adult')}
                          className="px-2.5 py-2 rounded-xl bg-[#E6F8F4] hover:bg-[#CCFBF1] text-xs font-semibold text-[#102A28] cursor-pointer"
                        >
                          🐶 Chó trưởng thành
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResolvePetContext('dog', 'young')}
                          className="px-2.5 py-2 rounded-xl bg-[#E6F8F4] hover:bg-[#CCFBF1] text-xs font-semibold text-[#102A28] cursor-pointer"
                        >
                          🐶 Chó con (&lt;1 tuổi)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResolvePetContext('dog', 'senior')}
                          className="px-2.5 py-2 rounded-xl bg-[#E6F8F4] hover:bg-[#CCFBF1] text-xs font-semibold text-[#102A28] cursor-pointer"
                        >
                          🐶 Chó lớn tuổi (&ge;7t)
                        </button>
                      </div>
                    </div>
                  )}

                  {msg.triage && (
                    <div className="mt-3 space-y-3">
                      <div
                        className={`p-3 rounded border text-xs font-bold flex items-center gap-2 ${
                          msg.triage.urgency === 'red'
                            ? 'bg-[#FFF5F5] border-[#FFD6D9] text-[#C81E2B]'
                            : msg.triage.urgency === 'yellow'
                              ? 'bg-[#FFFBEB] border-[#FCD34D] text-[#B45309]'
                              : 'bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]'
                        }`}
                      >
                        {msg.triage.urgency === 'green' ? (
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                        )}
                        <span>{msg.triage.urgencyTitle}</span>
                      </div>

                      <p className="text-xs text-[#4E6B68]">{msg.triage.summary}</p>

                      <div className="space-y-2 text-xs">
                        <div className="p-2.5 rounded bg-[#F0FDF4] border border-[#BBF7D0]">
                          <p className="font-bold text-[#166534] mb-1 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            NÊN làm tại nhà:
                          </p>
                          <ul className="space-y-1 text-[#14532D] list-disc pl-4">
                            {msg.triage.doList.map((item) => (
                              <li key={item}>{item}</li>
                            ))}
                          </ul>
                        </div>

                        <div className="p-2.5 rounded bg-[#FFF5F5] border border-[#FECACA]">
                          <p className="font-bold text-[#991B1B] mb-1 flex items-center gap-1">
                            <XCircle className="w-3.5 h-3.5" />
                            KHÔNG NÊN làm:
                          </p>
                          <ul className="space-y-1 text-[#7F1D1D] list-disc pl-4">
                            {msg.triage.dontList.map((item) => (
                              <li key={item}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <div className="flex items-start gap-1.5 text-[11px] text-[#4E6B68] pt-1">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#059669] shrink-0 mt-0.5" />
                        <span>
                          Nội dung tham khảo đã được Bác sĩ Thú y kiểm duyệt · Không thay thế chẩn đoán trực tiếp
                        </span>
                      </div>

                      {msg.triage.recommendEmergencyBooking && (
                        <button
                          type="button"
                          onClick={() =>
                            onJumpToEmergencyBooking(msg.triage!.suggestedSymptomText)
                          }
                          className="w-full py-2.5 px-3 rounded-xl bg-[#C81E2B] hover:bg-[#A81622] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <span>🚨 Đặt Bác sĩ đến nhà 24/7 ngay</span>
                        </button>
                      )}
                    </div>
                  )}

                  {msg.serviceInfo && (
                    <div className="mt-3 p-3 rounded bg-[#F4FBF9] border border-[#CFECE6] space-y-2">
                      <p className="text-xs font-bold text-[#102A28] flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#0F766E]" />
                        {msg.serviceInfo.title}
                      </p>
                      <ul className="space-y-1 text-xs text-[#4E6B68] list-disc pl-4">
                        {msg.serviceInfo.points.map((pt) => (
                          <li key={pt}>{pt}</li>
                        ))}
                      </ul>
                      {msg.serviceInfo.ctaLabel && msg.serviceInfo.ctaModule && (
                        <button
                          type="button"
                          onClick={() => {
                            if (msg.serviceInfo!.ctaEmergency) {
                              onJumpToEmergencyBooking('');
                            } else {
                              onNavigateModule(msg.serviceInfo!.ctaModule!);
                            }
                          }}
                          className={`w-full mt-1 py-2 px-3 rounded-xl text-white text-xs font-bold cursor-pointer ${
                            msg.serviceInfo.ctaEmergency
                              ? 'bg-[#C81E2B] hover:bg-[#A81622]'
                              : 'bg-[#0F766E] hover:bg-[#0F766E]'
                          }`}
                        >
                          {msg.serviceInfo.ctaLabel}
                        </button>
                      )}
                    </div>
                  )}
                </div>
                <span className="mt-1 text-[10px] text-[#4E6B68] tabular-nums px-1">
                  {msg.timestamp}
                </span>
              </div>
            ))}

            {isSending && (
              <div className="flex flex-col items-start">
                <div className="rounded-md rounded-bl-sm px-4 py-3 bg-white border border-[#CFECE6] text-sm text-[#4E6B68] flex items-center gap-2">
                  <Loader2 className="w-4 h-4 text-[#0F766E] animate-spin shrink-0" />
                  <span>Mèo Hồng AI đang phân tích câu hỏi...</span>
                </div>
              </div>
            )}
          </div>

          {/* Voice Listening Status / Transcript Confirmation Panel */}
          {(isListening || voiceConfirmText !== null || voiceError) && (
            <div className="px-3.5 py-3 bg-[#F4FBF9] border-t border-[#CFECE6] space-y-2.5">
              {isListening && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-xs font-bold text-[#C81E2B]">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#C81E2B] animate-ping" />
                      Đang nghe giọng nói (Tiếng Việt)...
                    </span>
                    <button
                      type="button"
                      onClick={stopVoiceSearch}
                      className="px-2.5 py-1 rounded-lg bg-[#C81E2B] hover:bg-[#A81622] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Square className="w-2.5 h-2.5 fill-current" />
                      <span>Dừng lại</span>
                    </button>
                  </div>
                  <p className="text-xs text-[#102A28] bg-white border border-[#CFECE6] rounded px-3 py-2 min-h-[36px] italic">
                    {interimTranscript || 'Hãy nói triệu chứng của bé hoặc dịch vụ bạn cần tìm...'}
                  </p>
                </div>
              )}

              {!isListening && voiceConfirmText !== null && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#102A28] inline-flex items-center gap-1.5">
                      <Mic className="w-3.5 h-3.5 text-[#0F766E]" />
                      Xác nhận thông tin bạn vừa hỏi:
                    </span>
                    <button
                      type="button"
                      onClick={() => setVoiceConfirmText(null)}
                      aria-label="Đóng bảng xác nhận giọng nói"
                      className="text-[#4E6B68] hover:text-[#102A28] p-0.5 rounded cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={voiceConfirmText}
                    onChange={(e) => setVoiceConfirmText(e.target.value)}
                    aria-label="Chỉnh sửa hoặc xác nhận nội dung vừa nói"
                    className="w-full px-3 py-2 rounded border border-[#BFEAE0] bg-white text-xs sm:text-sm text-[#102A28] resize-none focus:border-[#0F766E] focus:outline-none"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={startVoiceSearch}
                      className="px-3 py-1.5 rounded-xl border border-[#CFECE6] bg-white hover:bg-[#E6F8F4] text-xs font-semibold text-[#102A28] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-[#0F766E]" />
                      <span>Nói lại</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmVoiceText}
                      disabled={!voiceConfirmText.trim()}
                      className="px-3.5 py-1.5 rounded-xl bg-[#0F766E] hover:bg-[#0F766E] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Xác nhận &amp; Tìm câu trả lời</span>
                    </button>
                  </div>
                </div>
              )}

              {!isListening && voiceError && (
                <div className="flex items-start justify-between gap-2 text-xs text-[#991B1B] bg-[#FFF0F1] border border-[#FECACA] rounded px-3 py-2">
                  <span>{voiceError}</span>
                  <button
                    type="button"
                    onClick={() => setVoiceError(null)}
                    aria-label="Đóng thông báo lỗi micro"
                    className="shrink-0 p-0.5 hover:text-[#7F1D1D] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="p-3 bg-white border-t border-[#CFECE6] flex items-center gap-2"
          >
            <button
              type="button"
              disabled={isSending || isQuotaExhausted}
              onClick={isListening ? stopVoiceSearch : startVoiceSearch}
              title={isListening ? 'Dừng thu âm giọng nói' : 'Nói vào micro để tìm kiếm'}
              aria-label={isListening ? 'Dừng thu âm giọng nói' : 'Tìm kiếm bằng giọng nói'}
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                isListening
                  ? 'bg-[#C81E2B] text-white animate-pulse'
                  : 'bg-[#E6F8F4] hover:bg-[#CCFBF1] border border-[#CFECE6] text-[#0F766E]'
              }`}
            >
              {isListening ? <Square className="w-4 h-4 fill-current" /> : <Mic className="w-4 h-4" />}
            </button>
            <input
              type="text"
              value={inputText}
              disabled={isSending || isQuotaExhausted}
              maxLength={1000}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={
                isQuotaExhausted
                  ? `Đã hết lượt hỏi, mở lại sau ${formatWaitDuration(oldestResetAtMs)}`
                  : isSending
                    ? 'Đang chờ Mèo Hồng AI trả lời...'
                    : 'Nhập hoặc bấm micro để hỏi...'
              }
              className="flex-1 min-w-0 px-3.5 py-2.5 rounded border border-[#CFECE6] bg-[#F3FBF9] text-sm text-[#102A28] disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={isSending || isQuotaExhausted || !inputText.trim()}
              aria-label="Gửi tin nhắn"
              className="w-10 h-10 rounded-xl bg-[#0F766E] hover:bg-[#0D9488] disabled:opacity-50 disabled:cursor-not-allowed text-white flex items-center justify-center shrink-0 cursor-pointer transition-colors"
            >
              {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </button>
          </form>
        </aside>
      )}
    </>
  );
};
