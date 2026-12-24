import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  BookingRecord,
  CustomerAccount,
  DetailedShippingAddress,
  HealthLogEntry,
  PetProfile,
  PetReminder,
  ShopOrderRecord,
  ShopOrderStatus,
} from '../src/types/petCare.ts';
import { sha256Hex } from './oauthHelpers.ts';

export interface StoredAccountRecord {
  uid: string;
  email: string;
  notificationEmail: string;
  linkedGoogleEmail?: string;
  displayName: string;
  phone?: string;
  address?: string;
  avatarUrl?: string;
  googleSub?: string;
  authProviders: Array<'google' | 'password'>;
  passwordHash?: string;
  googleSyncedAt?: string;
  legacyFirebaseSynced?: boolean;
  aiQuotaTimestamps: number[];
  pets: PetProfile[];
  bookings: BookingRecord[];
  createdAt: string;
  updatedAt: string;
}

interface StoredSession {
  uid: string;
  expiresAt: number;
}

interface ResetChallenge {
  uid: string;
  email: string;
  nonceHash: string;
  codeHash: string;
  expiresAt: number;
  attempts: number;
}

interface PersistedDatabase {
  accounts: Record<string, StoredAccountRecord>;
  sessions: Record<string, StoredSession>;
  shopOrders: ShopOrderRecord[];
}

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const RESET_TTL_MS = 10 * 60 * 1000;
const MAX_RESET_CHALLENGES = 500;
const MAX_SESSIONS = 5000;
const AI_QUOTA_WINDOW_MS = 6 * 60 * 60 * 1000;
const AI_QUOTA_MAX_QUESTIONS = 19;

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_FILE = path.join(DATA_DIR, 'petcare-store.json');

const globalDb = globalThis as typeof globalThis & {
  __phcDatabase?: PersistedDatabase;
  __phcResetChallenges?: Map<string, ResetChallenge>;
};

const resetChallenges = (globalDb.__phcResetChallenges ??= new Map());

function loadDatabase(): PersistedDatabase {
  if (globalDb.__phcDatabase) {
    return globalDb.__phcDatabase;
  }
  let initial: PersistedDatabase = { accounts: {}, sessions: {}, shopOrders: [] };
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedDatabase>;
      if (parsed && typeof parsed === 'object') {
        initial = {
          accounts: parsed.accounts && typeof parsed.accounts === 'object' ? parsed.accounts : {},
          sessions: parsed.sessions && typeof parsed.sessions === 'object' ? parsed.sessions : {},
          shopOrders: Array.isArray(parsed.shopOrders) ? parsed.shopOrders : [],
        };
      }
    }
  } catch (err) {
    console.error('Failed to read petcare store, starting fresh:', err);
  }
  globalDb.__phcDatabase = initial;
  return initial;
}

function persistDatabase(): void {
  const db = loadDatabase();
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpFile = `${STORE_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
    fs.renameSync(tmpFile, STORE_FILE);
  } catch (err) {
    console.error('Failed to persist petcare store:', err);
  }
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 160;
}

export function normalizePhoneDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('84') && digits.length >= 10) {
    return `0${digits.slice(2)}`;
  }
  return digits;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    return derived.length === expectedBuf.length && crypto.timingSafeEqual(derived, expectedBuf);
  } catch {
    return false;
  }
}

function pruneQuota(raw: number[], now = Date.now()): number[] {
  const cutoff = now - AI_QUOTA_WINDOW_MS;
  return raw
    .map((n) => Math.floor(Number(n)))
    .filter((ts) => Number.isInteger(ts) && ts >= 1700000000000 && ts > cutoff && ts <= now + 5000)
    .sort((a, b) => a - b)
    .slice(-AI_QUOTA_MAX_QUESTIONS);
}

function mergeQuota(a: number[], b: number[]): number[] {
  const combined = [...pruneQuota(a), ...pruneQuota(b)].sort((x, y) => x - y);
  const deduped: number[] = [];
  for (const ts of combined) {
    if (deduped.length === 0 || ts - deduped[deduped.length - 1] > 1500) {
      deduped.push(ts);
    }
  }
  return deduped.slice(-AI_QUOTA_MAX_QUESTIONS);
}

function findAccountByEmail(email: string): StoredAccountRecord | null {
  const normalized = normalizeEmail(email);
  const db = loadDatabase();
  for (const acc of Object.values(db.accounts)) {
    if (
      normalizeEmail(acc.email) === normalized ||
      (acc.linkedGoogleEmail && normalizeEmail(acc.linkedGoogleEmail) === normalized)
    ) {
      return acc;
    }
  }
  return null;
}

function findAccountByGoogleSub(sub: string): StoredAccountRecord | null {
  const db = loadDatabase();
  for (const acc of Object.values(db.accounts)) {
    if (acc.googleSub === sub) {
      return acc;
    }
  }
  return null;
}

function mergeAccountsIntoTarget(
  target: StoredAccountRecord,
  source: StoredAccountRecord,
): void {
  if (target.uid === source.uid) return;
  const db = loadDatabase();

  const existingPetIds = new Set(target.pets.map((p) => p.id));
  for (const pet of source.pets) {
    if (!existingPetIds.has(pet.id)) {
      target.pets.push(pet);
      existingPetIds.add(pet.id);
    }
  }

  const existingBookingIds = new Set(target.bookings.map((b) => b.id));
  for (const booking of source.bookings) {
    if (!existingBookingIds.has(booking.id)) {
      target.bookings.push(booking);
      existingBookingIds.add(booking.id);
    }
  }
  target.bookings.sort((a, b) => b.id.localeCompare(a.id));

  target.aiQuotaTimestamps = mergeQuota(target.aiQuotaTimestamps, source.aiQuotaTimestamps);
  if (!target.phone && source.phone) target.phone = source.phone;
  if (!target.address && source.address) target.address = source.address;
  if (!target.avatarUrl && source.avatarUrl) target.avatarUrl = source.avatarUrl;
  if (!target.passwordHash && source.passwordHash) {
    target.passwordHash = source.passwordHash;
  }
  for (const prov of source.authProviders) {
    if (!target.authProviders.includes(prov)) {
      target.authProviders.push(prov);
    }
  }

  for (const sess of Object.values(db.sessions)) {
    if (sess.uid === source.uid) {
      sess.uid = target.uid;
    }
  }
  delete db.accounts[source.uid];
}

export function toCustomerDto(acc: StoredAccountRecord): CustomerAccount {
  return {
    uid: acc.uid,
    displayName: acc.displayName,
    email: acc.email,
    notificationEmail: acc.notificationEmail || acc.email,
    ...(acc.linkedGoogleEmail ? { linkedGoogleEmail: acc.linkedGoogleEmail } : {}),
    ...(acc.phone ? { phone: acc.phone } : {}),
    ...(acc.address ? { address: acc.address } : {}),
    ...(acc.avatarUrl ? { avatarUrl: acc.avatarUrl } : {}),
    authProviders: [...acc.authProviders],
    hasPassword: Boolean(acc.passwordHash),
    ...(acc.googleSyncedAt ? { googleSyncedAt: acc.googleSyncedAt } : {}),
  };
}

export function createUserSession(uid: string): string {
  const db = loadDatabase();
  const now = Date.now();
  for (const [hashKey, entry] of Object.entries(db.sessions)) {
    if (entry.expiresAt <= now) {
      delete db.sessions[hashKey];
    }
  }
  const keys = Object.keys(db.sessions);
  if (keys.length >= MAX_SESSIONS) {
    const excess = keys.length - MAX_SESSIONS + 1;
    for (let i = 0; i < excess; i++) {
      delete db.sessions[keys[i]];
    }
  }

  const rawSessionId = crypto.randomBytes(32).toString('hex');
  db.sessions[sha256Hex(rawSessionId)] = {
    uid,
    expiresAt: now + SESSION_TTL_MS,
  };
  persistDatabase();
  return rawSessionId;
}

export function getAccountBySessionId(rawSessionId: string | undefined): StoredAccountRecord | null {
  if (!rawSessionId || typeof rawSessionId !== 'string') return null;
  const db = loadDatabase();
  const hashed = sha256Hex(rawSessionId);
  const sess = db.sessions[hashed];
  if (!sess) return null;
  if (sess.expiresAt <= Date.now()) {
    delete db.sessions[hashed];
    persistDatabase();
    return null;
  }
  return db.accounts[sess.uid] || null;
}

export function revokeUserSession(rawSessionId: string | undefined): void {
  if (!rawSessionId) return;
  const db = loadDatabase();
  const hashed = sha256Hex(rawSessionId);
  if (db.sessions[hashed]) {
    delete db.sessions[hashed];
    persistDatabase();
  }
}

export function upsertOrSyncGoogleAccount(params: {
  sub: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  linkUid?: string;
}): { account: StoredAccountRecord; syncedExisting: boolean } {
  const db = loadDatabase();
  const cleanEmail = normalizeEmail(params.email);
  const nowIso = new Date().toISOString();

  // Case 1: Explicitly linking Google to an already logged-in website account
  if (params.linkUid && db.accounts[params.linkUid]) {
    const target = db.accounts[params.linkUid];
    const existingGoogleAcc = findAccountByGoogleSub(params.sub) || findAccountByEmail(cleanEmail);
    if (existingGoogleAcc && existingGoogleAcc.uid !== target.uid) {
      mergeAccountsIntoTarget(target, existingGoogleAcc);
    }
    target.googleSub = params.sub;
    target.linkedGoogleEmail = cleanEmail;
    if (!target.authProviders.includes('google')) {
      target.authProviders.push('google');
    }
    if (!target.avatarUrl && params.avatarUrl) {
      target.avatarUrl = params.avatarUrl;
    }
    target.googleSyncedAt = nowIso;
    target.updatedAt = nowIso;
    persistDatabase();
    return { account: target, syncedExisting: true };
  }

  // Case 2: Login / Sign-up via GoogleAuth -> auto-sync by sub or matching email
  const existing = findAccountByGoogleSub(params.sub) || findAccountByEmail(cleanEmail);
  if (existing) {
    existing.googleSub = params.sub;
    existing.linkedGoogleEmail = cleanEmail;
    if (!existing.authProviders.includes('google')) {
      existing.authProviders.push('google');
    }
    if (!existing.displayName && params.displayName) {
      existing.displayName = params.displayName.trim().slice(0, 100);
    }
    if (!existing.avatarUrl && params.avatarUrl) {
      existing.avatarUrl = params.avatarUrl;
    }
    if (!existing.notificationEmail) {
      existing.notificationEmail = existing.email;
    }
    existing.googleSyncedAt = nowIso;
    existing.updatedAt = nowIso;
    persistDatabase();
    return { account: existing, syncedExisting: true };
  }

  const uid = `acc_${crypto.randomBytes(10).toString('hex')}`;
  const created: StoredAccountRecord = {
    uid,
    email: cleanEmail,
    notificationEmail: cleanEmail,
    linkedGoogleEmail: cleanEmail,
    displayName: params.displayName.trim().slice(0, 100) || cleanEmail.split('@')[0],
    avatarUrl: params.avatarUrl,
    googleSub: params.sub,
    authProviders: ['google'],
    googleSyncedAt: nowIso,
    aiQuotaTimestamps: [],
    pets: [],
    bookings: [],
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  db.accounts[uid] = created;
  persistDatabase();
  return { account: created, syncedExisting: false };
}

export function registerNativeAccount(params: {
  displayName: string;
  email: string;
  password: string;
  phone: string;
  notificationEmail?: string;
}): StoredAccountRecord {
  const db = loadDatabase();
  const cleanEmail = normalizeEmail(params.email);
  const cleanNotif = normalizeEmail(params.notificationEmail || cleanEmail);
  const cleanName = params.displayName.trim().slice(0, 100);
  const cleanPhone = params.phone.trim().slice(0, 30);

  if (cleanName.length < 2) {
    throw new Error('INVALID_NAME');
  }
  if (!isValidEmail(cleanEmail) || !isValidEmail(cleanNotif)) {
    throw new Error('INVALID_EMAIL');
  }
  if (params.password.length < 6 || params.password.length > 128) {
    throw new Error('INVALID_PASSWORD');
  }
  if (normalizePhoneDigits(cleanPhone).length < 8) {
    throw new Error('INVALID_PHONE');
  }

  const existing = findAccountByEmail(cleanEmail);
  if (existing) {
    if (existing.authProviders.includes('password') || existing.passwordHash) {
      throw new Error('EMAIL_ALREADY_REGISTERED');
    }
    throw new Error('GOOGLE_ACCOUNT_EXISTS');
  }

  const nowIso = new Date().toISOString();
  const uid = `acc_${crypto.randomBytes(10).toString('hex')}`;
  const created: StoredAccountRecord = {
    uid,
    email: cleanEmail,
    notificationEmail: cleanNotif,
    displayName: cleanName,
    phone: cleanPhone,
    authProviders: ['password'],
    passwordHash: hashPassword(params.password),
    aiQuotaTimestamps: [],
    pets: [],
    bookings: [],
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  db.accounts[uid] = created;
  persistDatabase();
  return created;
}

export function loginNativeAccount(params: {
  email: string;
  password: string;
}): StoredAccountRecord {
  const cleanEmail = normalizeEmail(params.email);
  const existing = findAccountByEmail(cleanEmail);
  if (!existing) {
    throw new Error('INVALID_CREDENTIALS');
  }
  if (!existing.passwordHash) {
    throw new Error('GOOGLE_ONLY_ACCOUNT');
  }
  if (!verifyPassword(params.password, existing.passwordHash)) {
    throw new Error('INVALID_CREDENTIALS');
  }
  return existing;
}

export function startPasswordReset(params: {
  email: string;
  phone: string;
}): {
  challengeId: string;
  challengeNonce: string;
  verificationCode: string;
  maskedEmail: string;
} {
  const cleanEmail = normalizeEmail(params.email);
  const existing = findAccountByEmail(cleanEmail);
  if (!existing) {
    throw new Error('ACCOUNT_NOT_FOUND');
  }
  if (!existing.phone) {
    if (existing.authProviders.includes('google')) {
      throw new Error('USE_GOOGLE_RECOVERY');
    }
    throw new Error('PHONE_VERIFICATION_UNAVAILABLE');
  }

  const expectedDigits = normalizePhoneDigits(existing.phone);
  const providedDigits = normalizePhoneDigits(params.phone);
  if (!expectedDigits || expectedDigits !== providedDigits) {
    throw new Error('PHONE_MISMATCH');
  }

  const now = Date.now();
  for (const [k, entry] of resetChallenges.entries()) {
    if (entry.expiresAt <= now) resetChallenges.delete(k);
  }
  while (resetChallenges.size >= MAX_RESET_CHALLENGES) {
    const oldest = resetChallenges.keys().next().value;
    if (!oldest) break;
    resetChallenges.delete(oldest);
  }

  const challengeId = crypto.randomBytes(24).toString('hex');
  const challengeNonce = crypto.randomBytes(24).toString('hex');
  const verificationCode = String(crypto.randomInt(100000, 1000000));

  resetChallenges.set(challengeId, {
    uid: existing.uid,
    email: cleanEmail,
    nonceHash: sha256Hex(challengeNonce),
    codeHash: sha256Hex(verificationCode),
    expiresAt: now + RESET_TTL_MS,
    attempts: 0,
  });

  const [localPart, domainPart] = existing.email.split('@');
  const maskedLocal =
    localPart.length <= 2
      ? `${localPart[0] || '*'}*`
      : `${localPart.slice(0, 2)}${'*'.repeat(Math.min(5, localPart.length - 2))}`;

  return {
    challengeId,
    challengeNonce,
    verificationCode,
    maskedEmail: `${maskedLocal}@${domainPart}`,
  };
}

export function completePasswordReset(params: {
  challengeId: string;
  challengeNonce: string | undefined;
  email: string;
  code: string;
  newPassword: string;
}): StoredAccountRecord {
  if (params.newPassword.length < 6 || params.newPassword.length > 128) {
    throw new Error('INVALID_PASSWORD');
  }
  const entry = resetChallenges.get(params.challengeId);
  if (!entry || entry.expiresAt <= Date.now()) {
    resetChallenges.delete(params.challengeId);
    throw new Error('RESET_EXPIRED');
  }
  if (!params.challengeNonce) {
    throw new Error('RESET_FORBIDDEN');
  }

  const expectedNonceBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualNonceBuf = Buffer.from(sha256Hex(params.challengeNonce), 'utf8');
  if (
    expectedNonceBuf.length !== actualNonceBuf.length ||
    !crypto.timingSafeEqual(expectedNonceBuf, actualNonceBuf)
  ) {
    throw new Error('RESET_FORBIDDEN');
  }

  if (normalizeEmail(params.email) !== entry.email) {
    throw new Error('RESET_FORBIDDEN');
  }

  entry.attempts += 1;
  if (entry.attempts > 5) {
    resetChallenges.delete(params.challengeId);
    throw new Error('TOO_MANY_ATTEMPTS');
  }

  const expectedCodeBuf = Buffer.from(entry.codeHash, 'utf8');
  const actualCodeBuf = Buffer.from(sha256Hex(params.code.trim()), 'utf8');
  if (
    expectedCodeBuf.length !== actualCodeBuf.length ||
    !crypto.timingSafeEqual(expectedCodeBuf, actualCodeBuf)
  ) {
    throw new Error('INVALID_CODE');
  }

  resetChallenges.delete(params.challengeId);
  const db = loadDatabase();
  const acc = db.accounts[entry.uid];
  if (!acc) {
    throw new Error('ACCOUNT_NOT_FOUND');
  }

  acc.passwordHash = hashPassword(params.newPassword);
  if (!acc.authProviders.includes('password')) {
    acc.authProviders.push('password');
  }
  acc.updatedAt = new Date().toISOString();
  persistDatabase();
  return acc;
}

export function updateAccountProfile(
  uid: string,
  patch: {
    displayName?: string;
    phone?: string;
    notificationEmail?: string;
    address?: string;
  },
): StoredAccountRecord {
  const db = loadDatabase();
  const acc = db.accounts[uid];
  if (!acc) throw new Error('ACCOUNT_NOT_FOUND');

  if (typeof patch.displayName === 'string') {
    const clean = patch.displayName.trim().slice(0, 100);
    if (clean.length < 2) throw new Error('INVALID_NAME');
    acc.displayName = clean;
  }
  if (typeof patch.phone === 'string') {
    const cleanPhone = patch.phone.trim().slice(0, 30);
    if (cleanPhone && normalizePhoneDigits(cleanPhone).length < 8) {
      throw new Error('INVALID_PHONE');
    }
    acc.phone = cleanPhone || undefined;
  }
  if (typeof patch.notificationEmail === 'string') {
    const cleanNotif = normalizeEmail(patch.notificationEmail);
    if (!isValidEmail(cleanNotif)) {
      throw new Error('INVALID_EMAIL');
    }
    acc.notificationEmail = cleanNotif;
  }
  if (typeof patch.address === 'string') {
    acc.address = patch.address.trim().slice(0, 240) || undefined;
  }

  acc.updatedAt = new Date().toISOString();
  persistDatabase();
  return acc;
}

export function changeOrSetAccountPassword(
  uid: string,
  params: { currentPassword?: string; newPassword: string },
): StoredAccountRecord {
  const db = loadDatabase();
  const acc = db.accounts[uid];
  if (!acc) throw new Error('ACCOUNT_NOT_FOUND');

  if (params.newPassword.length < 6 || params.newPassword.length > 128) {
    throw new Error('INVALID_PASSWORD');
  }

  if (acc.passwordHash) {
    if (!params.currentPassword || !verifyPassword(params.currentPassword, acc.passwordHash)) {
      throw new Error('WRONG_CURRENT_PASSWORD');
    }
  }

  acc.passwordHash = hashPassword(params.newPassword);
  if (!acc.authProviders.includes('password')) {
    acc.authProviders.push('password');
  }
  acc.updatedAt = new Date().toISOString();
  persistDatabase();
  return acc;
}

export function syncLegacyAccountData(
  uid: string,
  payload: {
    legacyEmail?: string;
    phone?: string;
    pets?: PetProfile[];
    bookings?: BookingRecord[];
    aiQuotaTimestamps?: number[];
  },
): { account: StoredAccountRecord; importedPets: number; importedBookings: number } {
  const db = loadDatabase();
  const acc = db.accounts[uid];
  if (!acc) throw new Error('ACCOUNT_NOT_FOUND');

  if (payload.legacyEmail) {
    const cleanLegacy = normalizeEmail(payload.legacyEmail);
    const matchesPrimary = normalizeEmail(acc.email) === cleanLegacy;
    const matchesLinked =
      Boolean(acc.linkedGoogleEmail) && normalizeEmail(acc.linkedGoogleEmail!) === cleanLegacy;
    if (!matchesPrimary && !matchesLinked) {
      throw new Error('LEGACY_EMAIL_MISMATCH');
    }
  }

  let importedPets = 0;
  if (Array.isArray(payload.pets)) {
    const existingPetIds = new Set(acc.pets.map((p) => p.id));
    for (const rawPet of payload.pets.slice(0, 25)) {
      if (!rawPet || typeof rawPet.id !== 'string' || !rawPet.name) continue;
      if (existingPetIds.has(rawPet.id)) continue;
      acc.pets.push(rawPet);
      existingPetIds.add(rawPet.id);
      importedPets += 1;
    }
  }

  let importedBookings = 0;
  if (Array.isArray(payload.bookings)) {
    const existingBookingIds = new Set(acc.bookings.map((b) => b.id));
    for (const rawBooking of payload.bookings.slice(0, 50)) {
      if (!rawBooking || typeof rawBooking.id !== 'string' || !rawBooking.providerName) continue;
      if (existingBookingIds.has(rawBooking.id)) continue;
      acc.bookings.push(rawBooking);
      existingBookingIds.add(rawBooking.id);
      importedBookings += 1;
    }
  }

  if (!acc.phone && typeof payload.phone === 'string' && payload.phone.trim()) {
    acc.phone = payload.phone.trim().slice(0, 30);
  }
  if (Array.isArray(payload.aiQuotaTimestamps)) {
    acc.aiQuotaTimestamps = mergeQuota(acc.aiQuotaTimestamps, payload.aiQuotaTimestamps);
  }

  const nowIso = new Date().toISOString();
  acc.legacyFirebaseSynced = true;
  acc.googleSyncedAt = acc.googleSyncedAt || nowIso;
  acc.updatedAt = nowIso;
  persistDatabase();
  return { account: acc, importedPets, importedBookings };
}

export function createPetForAccount(uid: string, pet: PetProfile): PetProfile[] {
  const db = loadDatabase();
  const acc = db.accounts[uid];
  if (!acc) throw new Error('ACCOUNT_NOT_FOUND');

  const cleanPet: PetProfile = {
    ...pet,
    id: String(pet.id || `pet-${Date.now()}`).slice(0, 128),
    name: String(pet.name || 'Thú cưng').trim().slice(0, 60),
    breed: String(pet.breed || '').trim().slice(0, 80) || (pet.species === 'dog' ? 'Chó cưng' : 'Mèo nhà'),
    medicalNotes: String(pet.medicalNotes || 'Chưa có tiền sử bệnh đặc biệt.').trim().slice(0, 500),
    logs: Array.isArray(pet.logs) ? pet.logs : [],
    reminders: Array.isArray(pet.reminders) ? pet.reminders : [],
  };

  acc.pets = [...acc.pets.filter((p) => p.id !== cleanPet.id), cleanPet];
  acc.updatedAt = new Date().toISOString();
  persistDatabase();
  return acc.pets;
}

export function deletePetForAccount(uid: string, petId: string): PetProfile[] {
  const db = loadDatabase();
  const acc = db.accounts[uid];
  if (!acc) throw new Error('ACCOUNT_NOT_FOUND');
  acc.pets = acc.pets.filter((p) => p.id !== petId);
  acc.updatedAt = new Date().toISOString();
  persistDatabase();
  return acc.pets;
}

export function addHealthLogForAccount(
  uid: string,
  petId: string,
  entry: HealthLogEntry,
): PetProfile[] {
  const db = loadDatabase();
  const acc = db.accounts[uid];
  if (!acc) throw new Error('ACCOUNT_NOT_FOUND');
  const pet = acc.pets.find((p) => p.id === petId);
  if (!pet) throw new Error('PET_NOT_FOUND');

  pet.logs = [
    {
      ...entry,
      id: String(entry.id || `log-${Date.now()}`).slice(0, 128),
      note: String(entry.note || '').trim().slice(0, 500),
    },
    ...pet.logs,
  ];
  acc.updatedAt = new Date().toISOString();
  persistDatabase();
  return acc.pets;
}

export function addReminderForAccount(
  uid: string,
  petId: string,
  reminder: PetReminder,
): PetProfile[] {
  const db = loadDatabase();
  const acc = db.accounts[uid];
  if (!acc) throw new Error('ACCOUNT_NOT_FOUND');
  const pet = acc.pets.find((p) => p.id === petId);
  if (!pet) throw new Error('PET_NOT_FOUND');

  pet.reminders = [
    ...pet.reminders,
    {
      ...reminder,
      id: String(reminder.id || `rem-${Date.now()}`).slice(0, 128),
      title: String(reminder.title || '').trim().slice(0, 140),
    },
  ].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  acc.updatedAt = new Date().toISOString();
  persistDatabase();
  return acc.pets;
}

export function toggleReminderForAccount(
  uid: string,
  petId: string,
  reminderId: string,
  status: PetReminder['status'],
): PetProfile[] {
  const db = loadDatabase();
  const acc = db.accounts[uid];
  if (!acc) throw new Error('ACCOUNT_NOT_FOUND');
  const pet = acc.pets.find((p) => p.id === petId);
  if (!pet) throw new Error('PET_NOT_FOUND');

  pet.reminders = pet.reminders.map((r) => (r.id === reminderId ? { ...r, status } : r));
  acc.updatedAt = new Date().toISOString();
  persistDatabase();
  return acc.pets;
}

export function createBookingForAccount(
  uid: string,
  booking: BookingRecord,
): BookingRecord[] {
  const db = loadDatabase();
  const acc = db.accounts[uid];
  if (!acc) throw new Error('ACCOUNT_NOT_FOUND');

  acc.bookings = [booking, ...acc.bookings];
  acc.updatedAt = new Date().toISOString();
  persistDatabase();
  return acc.bookings;
}

export function cancelBookingForAccount(uid: string, bookingId: string): BookingRecord[] {
  const db = loadDatabase();
  const acc = db.accounts[uid];
  if (!acc) throw new Error('ACCOUNT_NOT_FOUND');

  acc.bookings = acc.bookings.map((b) =>
    b.id === bookingId && (b.status === 'Bác sĩ đang chuẩn bị di chuyển' || b.status === 'Đã xác nhận')
      ? { ...b, status: 'Đã hủy' }
      : b,
  );
  acc.updatedAt = new Date().toISOString();
  persistDatabase();
  return acc.bookings;
}

export function cancelAllBookingsForAccount(
  uid: string,
  bookingIds: string[],
): BookingRecord[] {
  const db = loadDatabase();
  const acc = db.accounts[uid];
  if (!acc) throw new Error('ACCOUNT_NOT_FOUND');

  const targetSet = new Set(bookingIds);
  acc.bookings = acc.bookings.map((b) =>
    targetSet.has(b.id) && (b.status === 'Bác sĩ đang chuẩn bị di chuyển' || b.status === 'Đã xác nhận')
      ? { ...b, status: 'Đã hủy' }
      : b,
  );
  acc.updatedAt = new Date().toISOString();
  persistDatabase();
  return acc.bookings;
}

export function saveAccountAiQuota(uid: string, timestamps: number[]): number[] {
  const db = loadDatabase();
  const acc = db.accounts[uid];
  if (!acc) return pruneQuota(timestamps);
  acc.aiQuotaTimestamps = mergeQuota(acc.aiQuotaTimestamps, timestamps);
  acc.updatedAt = new Date().toISOString();
  persistDatabase();
  return acc.aiQuotaTimestamps;
}

const VALID_SHOP_ORDER_STATUSES = new Set<ShopOrderStatus>([
  'Chờ xác nhận',
  'Đang đóng gói',
  'Đang giao hàng',
  'Đã giao hàng',
  'Đã hủy',
]);

export function sanitizeDetailedShippingAddress(
  raw: Partial<DetailedShippingAddress>,
): DetailedShippingAddress | null {
  const city = String(raw.city || '').trim().slice(0, 80);
  const district = String(raw.district || '').trim().slice(0, 80);
  const ward = String(raw.ward || '').trim().slice(0, 100);
  const streetAddress = String(raw.streetAddress || '').trim().slice(0, 180);
  const deliveryNote = String(raw.deliveryNote || '').trim().slice(0, 200);
  if (!city || !district || !streetAddress) return null;
  const fullAddress = [streetAddress, ward, district, city].filter(Boolean).join(', ');
  return {
    city,
    district,
    ward,
    streetAddress,
    ...(deliveryNote ? { deliveryNote } : {}),
    fullAddress,
  };
}

export function createShopOrder(
  order: ShopOrderRecord,
  accountUid?: string,
): ShopOrderRecord {
  const db = loadDatabase();
  const cleanCode = String(order.orderCode || '')
    .replace(/[^a-zA-Z0-9-]/g, '')
    .slice(0, 32);
  if (!cleanCode) {
    throw new Error('INVALID_ORDER_CODE');
  }

  const sanitizedAddress = sanitizeDetailedShippingAddress(order.shippingAddress);
  if (!sanitizedAddress) {
    throw new Error('INVALID_ADDRESS');
  }

  const cleanOrder: ShopOrderRecord = {
    ...order,
    orderCode: cleanCode,
    customerUid: accountUid || order.customerUid,
    customerName: String(order.customerName || 'Quý khách').trim().slice(0, 80),
    customerPhone: String(order.customerPhone || '').trim().slice(0, 30),
    shippingAddress: sanitizedAddress,
    paymentMethod: 'VietQR',
    status: VALID_SHOP_ORDER_STATUSES.has(order.status) ? order.status : 'Chờ xác nhận',
    createdAtMs: Number(order.createdAtMs) || Date.now(),
    updatedAt: new Date().toISOString(),
  };

  db.shopOrders = [cleanOrder, ...db.shopOrders.filter((o) => o.orderCode !== cleanCode)].slice(
    0,
    500,
  );

  if (accountUid && db.accounts[accountUid]) {
    const acc = db.accounts[accountUid];
    acc.address = sanitizedAddress.fullAddress;
    if (!acc.phone && cleanOrder.customerPhone) {
      acc.phone = cleanOrder.customerPhone;
    }
    acc.updatedAt = new Date().toISOString();
  }

  persistDatabase();
  return cleanOrder;
}

export function listShopOrders(params: {
  uid?: string;
  code?: string;
  phone?: string;
}): ShopOrderRecord[] {
  const db = loadDatabase();
  const orders = db.shopOrders || [];
  const rawCode = (params.code || '').replace(/^#/, '').trim().toLowerCase();
  const rawPhoneDigits = normalizePhoneDigits(params.phone || '');

  if (rawCode || rawPhoneDigits.length >= 4) {
    return orders.filter((order) => {
      const codeMatch = rawCode
        ? order.orderCode.toLowerCase().includes(rawCode)
        : false;
      const phoneMatch =
        rawPhoneDigits.length >= 4
          ? normalizePhoneDigits(order.customerPhone).includes(rawPhoneDigits)
          : false;
      return codeMatch || phoneMatch;
    });
  }

  if (params.uid) {
    const acc = db.accounts[params.uid];
    const accPhoneDigits = acc?.phone ? normalizePhoneDigits(acc.phone) : '';
    return orders.filter(
      (order) =>
        order.customerUid === params.uid ||
        (accPhoneDigits.length >= 8 &&
          normalizePhoneDigits(order.customerPhone) === accPhoneDigits),
    );
  }

  return [];
}

export function updateShopOrder(params: {
  orderCode: string;
  actorUid?: string;
  verifyPhone?: string;
  status?: ShopOrderStatus;
  shippingAddress?: Partial<DetailedShippingAddress>;
  customerName?: string;
  customerPhone?: string;
}): ShopOrderRecord {
  const db = loadDatabase();
  const cleanCode = params.orderCode.replace(/^#/, '').trim();
  const idx = (db.shopOrders || []).findIndex(
    (o) => o.orderCode.toLowerCase() === cleanCode.toLowerCase(),
  );
  if (idx === -1) {
    throw new Error('ORDER_NOT_FOUND');
  }

  const existing = db.shopOrders[idx];
  if (existing.customerUid) {
    const uidMatches = Boolean(params.actorUid && existing.customerUid === params.actorUid);
    const phoneMatches =
      Boolean(params.verifyPhone) &&
      normalizePhoneDigits(params.verifyPhone!) === normalizePhoneDigits(existing.customerPhone);
    if (!uidMatches && !phoneMatches) {
      throw new Error('FORBIDDEN_ORDER_ACCESS');
    }
  }

  if (params.shippingAddress) {
    if (existing.status === 'Đã giao hàng' || existing.status === 'Đã hủy') {
      throw new Error('ORDER_LOCKED_FOR_ADDRESS_EDIT');
    }
    const nextAddr = sanitizeDetailedShippingAddress(params.shippingAddress);
    if (!nextAddr) {
      throw new Error('INVALID_ADDRESS');
    }
    existing.shippingAddress = nextAddr;
  }

  if (params.status) {
    if (!VALID_SHOP_ORDER_STATUSES.has(params.status)) {
      throw new Error('INVALID_ORDER_STATUS');
    }
    if (params.status === 'Đã hủy' && existing.status === 'Đã giao hàng') {
      throw new Error('CANNOT_CANCEL_DELIVERED');
    }
    existing.status = params.status;
  }

  if (typeof params.customerName === 'string' && params.customerName.trim().length >= 2) {
    existing.customerName = params.customerName.trim().slice(0, 80);
  }
  if (typeof params.customerPhone === 'string' && normalizePhoneDigits(params.customerPhone).length >= 8) {
    existing.customerPhone = params.customerPhone.trim().slice(0, 30);
  }

  existing.updatedAt = new Date().toISOString();
  db.shopOrders[idx] = existing;
  persistDatabase();
  return existing;
}

