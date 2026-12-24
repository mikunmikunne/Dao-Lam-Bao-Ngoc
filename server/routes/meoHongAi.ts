import { Router, type Request, type Response } from 'express';
import { AI_QUOTA_MAX_QUESTIONS } from '../constants.ts';
import {
  type AiQuotaTokenPayload,
  aiQuotaStore,
  formatAiQuotaState,
  formatRemainingWaitText,
  getGeminiClient,
  isForbiddenPayosQuery,
  pruneActiveTimestamps,
  setAiQuotaCookie,
  signAiQuotaToken,
  verifyAndResolveAiQuota,
} from '../aiQuota.ts';
import { isAllowedPostRequest } from '../httpHelpers.ts';
import { SESSION_COOKIE_NAME } from '../oauthHelpers.ts';
import { getAccountBySessionId, saveAccountAiQuota } from '../petCareStore.ts';

export const meoHongAiRouter = Router();

meoHongAiRouter.get('/api/meo-hong/status', (req: Request, res: Response) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const acc = getAccountBySessionId(sid);
  const resolved = verifyAndResolveAiQuota(req, undefined, acc?.aiQuotaTimestamps);
  if (acc && resolved.timestamps.length > acc.aiQuotaTimestamps.length) {
    saveAccountAiQuota(acc.uid, resolved.timestamps);
  }
  const token = signAiQuotaToken(resolved);
  setAiQuotaCookie(req, res, token);
  res.json({
    configured: Boolean(getGeminiClient()),
    quota: formatAiQuotaState(resolved.timestamps),
    quotaToken: token,
  });
});

meoHongAiRouter.post('/api/meo-hong/sync-quota', (req: Request, res: Response) => {
  if (!isAllowedPostRequest(req)) {
    res.status(403).json({ error: 'FORBIDDEN_ORIGIN' });
    return;
  }
  const body = req.body as {
    quotaToken?: unknown;
    firestoreTimestamps?: unknown;
  };
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const acc = getAccountBySessionId(sid);
  const extraTs = Array.isArray(body?.firestoreTimestamps)
    ? body.firestoreTimestamps
    : acc?.aiQuotaTimestamps;
  const resolved = verifyAndResolveAiQuota(req, body?.quotaToken, extraTs);
  if (acc) {
    saveAccountAiQuota(acc.uid, resolved.timestamps);
  }
  const token = signAiQuotaToken(resolved);
  setAiQuotaCookie(req, res, token);
  res.json({
    configured: Boolean(getGeminiClient()),
    quota: formatAiQuotaState(resolved.timestamps),
    quotaToken: token,
  });
});

meoHongAiRouter.post('/api/meo-hong/chat', async (req: Request, res: Response) => {
  if (!isAllowedPostRequest(req)) {
    res.status(403).json({ error: 'FORBIDDEN_ORIGIN' });
    return;
  }
  const body = req.body as {
    message?: unknown;
    history?: unknown;
    petContext?: {
      name?: unknown;
      species?: unknown;
      breed?: unknown;
      ageLabel?: unknown;
      ageGroup?: unknown;
      weightKg?: unknown;
      medicalNotes?: unknown;
      recentLogs?: unknown;
    };
    quotaToken?: unknown;
    firestoreTimestamps?: unknown;
  };

  const rawMessage = typeof body?.message === 'string' ? body.message.trim() : '';
  if (!rawMessage || rawMessage.length > 1000) {
    res.status(400).json({
      error: 'INVALID_MESSAGE',
      message: 'Câu hỏi phải có từ 1 đến 1000 ký tự.',
    });
    return;
  }

  const resolvedQuota = verifyAndResolveAiQuota(
    req,
    body?.quotaToken,
    body?.firestoreTimestamps,
  );
  const currentNow = Date.now();
  const activeTimestamps = pruneActiveTimestamps(resolvedQuota.timestamps, currentNow);
  const quotaTokenCurrent = signAiQuotaToken({
    ...resolvedQuota,
    timestamps: activeTimestamps,
  });
  setAiQuotaCookie(req, res, quotaTokenCurrent);

  if (isForbiddenPayosQuery(rawMessage)) {
    res.status(403).json({
      error: 'FORBIDDEN_TOPIC_PAYOS',
      message:
        'Khung chat Mèo Hồng AI không hỗ trợ và nghiêm cấm cung cấp thông tin về PayOS. Bạn vui lòng hỏi về sức khỏe thú cưng, đặt lịch bác sĩ hoặc thanh toán VietQR trên cửa hàng nhé!',
      quota: formatAiQuotaState(activeTimestamps, currentNow),
      quotaToken: quotaTokenCurrent,
    });
    return;
  }

  if (activeTimestamps.length >= AI_QUOTA_MAX_QUESTIONS) {
    const quotaSnapshot = formatAiQuotaState(activeTimestamps, currentNow);
    const waitText = formatRemainingWaitText(quotaSnapshot.resetAtMs, currentNow);
    res.status(429).json({
      error: 'QUOTA_LIMIT_REACHED',
      message: `Bạn đã dùng hết ${AI_QUOTA_MAX_QUESTIONS} câu hỏi (dưới 20 câu mỗi 6 tiếng). Vui lòng quay lại sau ${waitText} nhé!`,
      quota: quotaSnapshot,
      quotaToken: quotaTokenCurrent,
    });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'GEMINI_NOT_CONFIGURED',
      message:
        'Trợ lý Mèo Hồng AI chưa tìm thấy GEMINI_API_KEY từ Google Cloud / AI Studio. Vui lòng kiểm tra khóa trong mục Settings > Secrets.',
      quota: formatAiQuotaState(activeTimestamps, currentNow),
      quotaToken: quotaTokenCurrent,
    });
    return;
  }

  const pet = body?.petContext;
  const speciesCode =
    pet?.species === 'dog' ? 'dog' : pet?.species === 'cat' ? 'cat' : undefined;
  const speciesLabel =
    speciesCode === 'dog' ? 'Chó' : speciesCode === 'cat' ? 'Mèo' : 'Chưa rõ loài';
  const ageGroupCode =
    pet?.ageGroup === 'young' || pet?.ageGroup === 'adult' || pet?.ageGroup === 'senior'
      ? pet.ageGroup
      : undefined;
  const ageGroupLabel =
    ageGroupCode === 'young'
      ? 'Con non (<1 tuổi)'
      : ageGroupCode === 'senior'
        ? 'Lớn tuổi (>=7 tuổi)'
        : ageGroupCode === 'adult'
          ? 'Trưởng thành'
          : 'Chưa rõ độ tuổi';

  const petName =
    typeof pet?.name === 'string' && pet.name.trim() ? pet.name.trim().slice(0, 60) : '';
  const petBreed =
    typeof pet?.breed === 'string' && pet.breed.trim() ? pet.breed.trim().slice(0, 80) : '';
  const petAgeLabel =
    typeof pet?.ageLabel === 'string' && pet.ageLabel.trim()
      ? pet.ageLabel.trim().slice(0, 40)
      : '';
  const petWeight =
    typeof pet?.weightKg === 'number' && Number.isFinite(pet.weightKg) && pet.weightKg > 0
      ? `${pet.weightKg}kg`
      : '';
  const medicalNotes =
    typeof pet?.medicalNotes === 'string' && pet.medicalNotes.trim()
      ? pet.medicalNotes.trim().slice(0, 300)
      : '';

  const recentLogsList = Array.isArray(pet?.recentLogs)
    ? pet.recentLogs
        .slice(0, 2)
        .map((item) => (typeof item === 'string' ? item.trim().slice(0, 90) : ''))
        .filter(Boolean)
    : [];

  const contextLines = [
    `Loài: ${speciesLabel}`,
    `Tuổi: ${ageGroupLabel}`,
    petName ? `Tên: ${petName}` : '',
    petBreed ? `Giống: ${petBreed}` : '',
    petAgeLabel ? `${petAgeLabel}` : '',
    petWeight ? `${petWeight}` : '',
    medicalNotes ? `Lưu ý: ${medicalNotes.slice(0, 160)}` : '',
    recentLogsList.length > 0 ? `Nhật ký: ${recentLogsList.join('; ')}` : '',
  ].filter(Boolean);

  const historyEntries = Array.isArray(body?.history)
    ? body.history
        .slice(-3)
        .map((entry) => {
          if (!entry || typeof entry !== 'object') return null;
          const rec = entry as { sender?: unknown; text?: unknown };
          const textVal = typeof rec.text === 'string' ? rec.text.trim().slice(0, 240) : '';
          if (!textVal) return null;
          return `${rec.sender === 'user' ? 'Khách' : 'AI'}: ${textVal}`;
        })
        .filter((v): v is string => Boolean(v))
    : [];

  const systemInstruction = [
    'Bạn là Mèo Hồng AI (Pet Health Care TP.HCM). Trả lời tiếng Việt tự nhiên, ấm áp, cực ngắn gọn (2-3 câu), không dùng **.',
    'An toàn: nhắc ngắn thông tin chỉ sàng lọc tham khảo; CẤM khuyên thuốc người (Paracetamol, Ibuprofen, Aspirin); CẤM nhắc/hỗ trợ PayOS (từ chối ngay nếu hỏi); cấp cứu (khó thở, co giật, trúng độc, bất tỉnh, chảy máu nhiều, dị vật, nôn/tiêu chảy nặng con non/già) => replyType="triage", urgency="red", recommendEmergencyBooking=true.',
    'Dịch vụ (chỉ nêu khi hỏi): Bác sĩ/trông giữ 24/7 tại nhà ("booking", khám/tiêm 180-220k, đêm 220-250k SV giảm 10%, trông giữ video Zalo/2h 150-190k, 15-30p), Hồ sơ ("profiles"), Thử đồ 3D ("shop3d"), Vuốt mèo tích điểm ("petcat").',
    'JSON: "triage" (hỏi triệu chứng/bệnh/tiêm phòng, doList/dontList 2 ý ngắn), "service_info" (hỏi giá/đặt lịch/dịch vụ, 2-3 ý ngắn), "general" (còn lại). needsPetContext=true chỉ khi hỏi triệu chứng thiếu cả loài lẫn tuổi.',
  ].join('\n');

  const promptText = [
    `Bé: ${contextLines.join(' | ')}`,
    historyEntries.length > 0 ? `Trước:\n${historyEntries.join('\n')}` : '',
    `Hỏi: ${rawMessage}`,
  ]
    .filter(Boolean)
    .join('\n');

  const responseSchema = {
    type: 'object',
    properties: {
      replyType: { type: 'string' },
      text: { type: 'string' },
      needsPetContext: { type: 'boolean' },
      triage: {
        type: 'object',
        properties: {
          urgency: { type: 'string' },
          urgencyTitle: { type: 'string' },
          summary: { type: 'string' },
          doList: { type: 'array', items: { type: 'string' } },
          dontList: { type: 'array', items: { type: 'string' } },
          recommendEmergencyBooking: { type: 'boolean' },
          suggestedSymptomText: { type: 'string' },
        },
        required: [
          'urgency',
          'urgencyTitle',
          'summary',
          'doList',
          'dontList',
          'recommendEmergencyBooking',
          'suggestedSymptomText',
        ],
      },
      serviceInfo: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          points: { type: 'array', items: { type: 'string' } },
          ctaLabel: { type: 'string' },
          ctaModule: { type: 'string' },
          ctaEmergency: { type: 'boolean' },
        },
        required: ['title', 'points'],
      },
    },
    required: ['replyType', 'text'],
  };

  const callGeminiWithRetry = async () => {
    let lastError: unknown;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        return await ai.interactions.create({
          model: 'gemini-3.5-flash-lite',
          input: promptText,
          system_instruction: systemInstruction,
          generation_config: { thinking_level: 'minimal' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: responseSchema,
          },
          store: false,
        });
      } catch (err) {
        lastError = err;
        const errStr = err instanceof Error ? err.message : String(err);
        const isAuthOrQuotaErr =
          errStr.includes('400') ||
          errStr.includes('403') ||
          errStr.includes('404') ||
          errStr.includes('API_KEY_INVALID') ||
          errStr.includes('PERMISSION_DENIED') ||
          errStr.includes('RESOURCE_EXHAUSTED');
        if (isAuthOrQuotaErr || attempt === 1) {
          throw err;
        }
        await new Promise((resolve) => setTimeout(resolve, 120));
      }
    }
    throw lastError;
  };

  try {
    const response = await callGeminiWithRetry();
    const rawJson = (response.output_text ?? '').trim();
    if (!rawJson) {
      throw new Error('EMPTY_GEMINI_RESPONSE');
    }

    let parsed: {
      replyType?: string;
      text?: string;
      needsPetContext?: boolean;
      triage?: {
        urgency?: string;
        urgencyTitle?: string;
        summary?: string;
        doList?: unknown[];
        dontList?: unknown[];
        recommendEmergencyBooking?: boolean;
        suggestedSymptomText?: string;
      };
      serviceInfo?: {
        title?: string;
        points?: unknown[];
        ctaLabel?: string;
        ctaModule?: string;
        ctaEmergency?: boolean;
      };
    };

    try {
      parsed = JSON.parse(rawJson);
    } catch {
      parsed = { replyType: 'general', text: rawJson };
    }

    const replyText =
      typeof parsed.text === 'string' && parsed.text.trim()
        ? parsed.text.trim().replace(/\*\*/g, '')
        : 'Meow! Mình đã ghi nhận câu hỏi của bạn. Bạn có thể mô tả rõ hơn triệu chứng hoặc nhu cầu của bé nhé.';

    const validModules = new Set(['booking', 'profiles', 'shop3d', 'petcat']);
    const sanitizedReply: Record<string, unknown> = {
      text: replyText,
      ...(parsed.needsPetContext ? { needsPetContext: true } : {}),
    };

    if (
      parsed.replyType === 'triage' &&
      parsed.triage &&
      (parsed.triage.urgency === 'green' ||
        parsed.triage.urgency === 'yellow' ||
        parsed.triage.urgency === 'red')
    ) {
      const doList = Array.isArray(parsed.triage.doList)
        ? parsed.triage.doList.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 4)
        : [];
      const dontList = Array.isArray(parsed.triage.dontList)
        ? parsed.triage.dontList.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 4)
        : [];

      if (doList.length > 0 || dontList.length > 0) {
        sanitizedReply.triage = {
          urgency: parsed.triage.urgency,
          urgencyTitle:
            String(parsed.triage.urgencyTitle || '').trim() ||
            (parsed.triage.urgency === 'red'
              ? 'Mức Đỏ · Cần Bác sĩ Thú y ngay'
              : parsed.triage.urgency === 'yellow'
                ? 'Mức Vàng · Cần theo dõi & khám sớm'
                : 'Mức Xanh · Chăm sóc an toàn tại nhà'),
          summary: String(parsed.triage.summary || '').trim() || replyText,
          doList,
          dontList,
          recommendEmergencyBooking: Boolean(parsed.triage.recommendEmergencyBooking),
          suggestedSymptomText:
            String(parsed.triage.suggestedSymptomText || '').trim() ||
            `${petName || speciesLabel}: ${rawMessage}`.slice(0, 240),
        };
      }
    } else if (parsed.replyType === 'service_info' && parsed.serviceInfo?.title) {
      const points = Array.isArray(parsed.serviceInfo.points)
        ? parsed.serviceInfo.points
            .map((s) => String(s || '').trim())
            .filter(Boolean)
            .slice(0, 5)
        : [];
      if (points.length > 0) {
        const rawMod = String(parsed.serviceInfo.ctaModule || '').trim();
        sanitizedReply.serviceInfo = {
          title: String(parsed.serviceInfo.title).trim(),
          points,
          ...(parsed.serviceInfo.ctaLabel
            ? { ctaLabel: String(parsed.serviceInfo.ctaLabel).trim() }
            : {}),
          ...(validModules.has(rawMod) ? { ctaModule: rawMod } : {}),
          ...(parsed.serviceInfo.ctaEmergency !== undefined
            ? { ctaEmergency: Boolean(parsed.serviceInfo.ctaEmergency) }
            : {}),
        };
      }
    }

    const recordedAt = Date.now();
    const updatedTimestamps = pruneActiveTimestamps(
      [...activeTimestamps, recordedAt],
      recordedAt,
    );
    const nextPayload: AiQuotaTokenPayload = {
      id: resolvedQuota.id,
      timestamps: updatedTimestamps,
      version: resolvedQuota.version + 1,
    };
    aiQuotaStore.set(nextPayload.id, {
      timestamps: nextPayload.timestamps,
      version: nextPayload.version,
    });
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const acc = getAccountBySessionId(sid);
    if (acc) {
      saveAccountAiQuota(acc.uid, updatedTimestamps);
    }
    const nextToken = signAiQuotaToken(nextPayload);
    setAiQuotaCookie(req, res, nextToken);

    res.json({
      reply: sanitizedReply,
      quota: formatAiQuotaState(updatedTimestamps, recordedAt),
      quotaToken: nextToken,
    });
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error('Mèo Hồng Gemini API error:', errMsg);

    if (
      errMsg.includes('PERMISSION_DENIED') ||
      errMsg.includes('API_KEY_INVALID') ||
      errMsg.includes('403') ||
      errMsg.includes('400')
    ) {
      res.status(403).json({
        error: 'GEMINI_KEY_INVALID',
        message:
          'Khóa API Google Cloud / Gemini chưa hợp lệ hoặc chưa được cấp quyền. Vui lòng kiểm tra lại GEMINI_API_KEY trong mục Settings > Secrets.',
        quota: formatAiQuotaState(activeTimestamps, currentNow),
        quotaToken: quotaTokenCurrent,
      });
      return;
    }

    if (errMsg.includes('RESOURCE_EXHAUSTED') || errMsg.includes('429')) {
      res.status(429).json({
        error: 'GEMINI_UPSTREAM_QUOTA',
        message:
          'Hạn mức kết nối Google Cloud / Gemini API tạm thời đạt giới hạn. Bạn có thể kiểm tra hạn mức thanh toán trên Google Cloud Console hoặc thử lại sau ít phút.',
        quota: formatAiQuotaState(activeTimestamps, currentNow),
        quotaToken: quotaTokenCurrent,
      });
      return;
    }

    res.status(502).json({
      error: 'GEMINI_REQUEST_FAILED',
      message:
        'Không thể kết nối tới Trợ lý Mèo Hồng AI lúc này. Lượt hỏi của bạn chưa bị trừ, vui lòng thử lại sau giây lát.',
      quota: formatAiQuotaState(activeTimestamps, currentNow),
      quotaToken: quotaTokenCurrent,
    });
  }
});
