import { initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { collection, doc, getDoc, getDocs, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type {
  BookingRecord,
  HealthLogEntry,
  PetProfile,
  PetReminder,
} from './types/petCare';

export interface LegacyFirebaseSyncSnapshot {
  legacyEmail: string;
  phone?: string;
  pets: PetProfile[];
  bookings: BookingRecord[];
  aiQuotaTimestamps: number[];
}

const LEGACY_STORAGE_KEY = 'phc_legacy_google_sync_v1';

let cachedApp: ReturnType<typeof initializeApp> | null = null;

function getLegacyFirebaseHandles() {
  if (!firebaseConfig?.projectId || !firebaseConfig?.apiKey) return null;
  if (!cachedApp) {
    cachedApp = initializeApp(firebaseConfig);
  }
  const auth = getAuth(cachedApp);
  const db = getFirestore(cachedApp, firebaseConfig.firestoreDatabaseId);
  return { auth, db };
}

async function extractSnapshotForLegacyUser(
  db: ReturnType<typeof getFirestore>,
  user: User,
): Promise<LegacyFirebaseSyncSnapshot | null> {
  const email = (user.email || '').trim().toLowerCase();
  if (!email) return null;

  const uid = user.uid;
  let phone: string | undefined;
  try {
    const userSnap = await getDoc(doc(db, 'users', uid));
    const userData = userSnap.data();
    if (typeof userData?.phone === 'string' && userData.phone.trim()) {
      phone = userData.phone.trim();
    }
  } catch {
    // Ignore if user doc was never created
  }

  const pets: PetProfile[] = [];
  try {
    const petsSnap = await getDocs(collection(db, 'users', uid, 'pets'));
    for (const petDoc of petsSnap.docs) {
      const data = petDoc.data();
      const logs: HealthLogEntry[] = [];
      const reminders: PetReminder[] = [];

      try {
        const logsSnap = await getDocs(
          collection(db, 'users', uid, 'pets', petDoc.id, 'logs'),
        );
        for (const ld of logsSnap.docs) {
          const raw = ld.data();
          logs.push({
            id: ld.id,
            date: String(raw.date || ''),
            tag: raw.tag as HealthLogEntry['tag'],
            tagLabel: String(raw.tagLabel || ''),
            note: String(raw.note || ''),
            severity:
              raw.severity === 'urgent' || raw.severity === 'warning'
                ? raw.severity
                : 'good',
          });
        }
      } catch {
        // Ignore subcollection read errors
      }

      try {
        const remSnap = await getDocs(
          collection(db, 'users', uid, 'pets', petDoc.id, 'reminders'),
        );
        for (const rd of remSnap.docs) {
          const raw = rd.data();
          reminders.push({
            id: rd.id,
            title: String(raw.title || ''),
            category:
              raw.category === 'vaccine' || raw.category === 'deworm'
                ? raw.category
                : 'checkup',
            dueDate: String(raw.dueDate || ''),
            status:
              raw.status === 'completed' || raw.status === 'upcoming_soon'
                ? raw.status
                : 'on_schedule',
            note: raw.note ? String(raw.note) : undefined,
          });
        }
      } catch {
        // Ignore subcollection read errors
      }

      pets.push({
        id: petDoc.id,
        name: String(data.name || 'Thú cưng'),
        species: data.species === 'dog' ? 'dog' : 'cat',
        breed: String(data.breed || ''),
        ageYears: Number(data.ageYears) || 1,
        ageLabel: String(data.ageLabel || '1 tuổi'),
        ageGroup:
          data.ageGroup === 'young' || data.ageGroup === 'senior'
            ? data.ageGroup
            : 'adult',
        weightKg: Number(data.weightKg) || 3.5,
        heightCm: data.heightCm ? Number(data.heightCm) : undefined,
        avatarVariant:
          data.avatarVariant === 'gray_cat' ||
          data.avatarVariant === 'golden_dog' ||
          data.avatarVariant === 'default_pet'
            ? data.avatarVariant
            : 'calico',
        medicalNotes: String(data.medicalNotes || ''),
        adoptedDate: String(data.adoptedDate || ''),
        birthdayDate: String(data.birthdayDate || ''),
        birthDate: data.birthDate ? String(data.birthDate) : undefined,
        logs,
        reminders,
      });
    }
  } catch {
    // Ignore if no pets
  }

  const bookings: BookingRecord[] = [];
  try {
    const bookingsSnap = await getDocs(collection(db, 'users', uid, 'bookings'));
    for (const bd of bookingsSnap.docs) {
      const raw = bd.data();
      bookings.push({
        id: String(raw.bookingCode || bd.id),
        providerId: String(raw.providerId || ''),
        providerName: String(raw.providerName || ''),
        providerRole: raw.providerRole === 'sitter' ? 'sitter' : 'vet',
        serviceType: String(raw.serviceType || ''),
        isEmergency: Boolean(raw.isEmergency),
        petId: String(raw.petId || ''),
        petName: String(raw.petName || ''),
        petSummary: String(raw.petSummary || ''),
        date: String(raw.date || ''),
        timeSlot: String(raw.timeSlot || ''),
        address: String(raw.address || ''),
        phone: String(raw.phone || ''),
        symptomNote: String(raw.symptomNote || ''),
        priceVnd: Number(raw.priceVnd) || 0,
        status:
          raw.status === 'Đã xác nhận' ||
          raw.status === 'Đã hoàn thành' ||
          raw.status === 'Đã hủy'
            ? raw.status
            : 'Bác sĩ đang chuẩn bị di chuyển',
        etaText: String(raw.etaText || ''),
        createdAt: String(raw.createdAtLabel || ''),
      });
    }
  } catch {
    // Ignore if no bookings
  }

  let aiQuotaTimestamps: number[] = [];
  try {
    const quotaSnap = await getDoc(doc(db, 'users', uid, 'aiQuota', 'meo_hong'));
    const raw = quotaSnap.data()?.questionTimestamps;
    if (Array.isArray(raw)) {
      aiQuotaTimestamps = raw
        .map((v) => Math.floor(Number(v)))
        .filter((ts) => Number.isInteger(ts) && ts >= 1700000000000);
    }
  } catch {
    // Ignore if no quota doc
  }

  return {
    legacyEmail: email,
    phone,
    pets,
    bookings,
    aiQuotaTimestamps,
  };
}

/**
 * Passive one-time reader for any pre-existing Firebase Auth session cached in the browser
 * before migrating to Google Cloud Console OAuth. Never triggers sign-in UI or popups.
 */
export async function harvestLegacyFirebaseGoogleData(): Promise<LegacyFirebaseSyncSnapshot | null> {
  try {
    const existingCached = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (existingCached) {
      return JSON.parse(existingCached) as LegacyFirebaseSyncSnapshot;
    }
  } catch {
    // Ignore storage read errors
  }

  const handles = getLegacyFirebaseHandles();
  if (!handles) return null;

  return new Promise((resolve) => {
    let settled = false;
    const finish = (snap: LegacyFirebaseSyncSnapshot | null) => {
      if (settled) return;
      settled = true;
      resolve(snap);
    };

    const timer = window.setTimeout(() => finish(null), 2500);
    const unsubscribe = onAuthStateChanged(handles.auth, async (user) => {
      unsubscribe();
      window.clearTimeout(timer);
      if (!user) {
        finish(null);
        return;
      }
      try {
        const snapshot = await extractSnapshotForLegacyUser(handles.db, user);
        if (snapshot) {
          try {
            window.localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(snapshot));
          } catch {
            // Ignore storage write errors
          }
        }
        await signOut(handles.auth).catch(() => undefined);
        finish(snapshot);
      } catch {
        finish(null);
      }
    });
  });
}

export function clearLegacyFirebaseSyncCache(): void {
  try {
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}
