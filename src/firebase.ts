import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { DEFAULT_SETTINGS } from './game/catalog';
import { GameMode, GameSettings, HouseData, RoofStyle, SavedGameState } from './game/types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: Array<{
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }>;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export async function signInWithGoogle(): Promise<User | null> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      return null;
    }
    throw err;
  }
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

function safeId(raw: string, fallback: string): string {
  const cleaned = String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
  return cleaned.length > 0 ? cleaned : fallback;
}

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? val : fallback;
  return Math.max(min, Math.min(max, n));
}

function sanitizeSettings(raw: Partial<GameSettings> | undefined): GameSettings {
  const merged = { ...DEFAULT_SETTINGS, ...(raw || {}) };
  return {
    timeOfDay: clampNum(merged.timeOfDay, 0, 24, DEFAULT_SETTINGS.timeOfDay),
    autoDayNight: Boolean(merged.autoDayNight),
    daySpeed: clampNum(merged.daySpeed, 0, 60, DEFAULT_SETTINGS.daySpeed),
    gridSnap: Boolean(merged.gridSnap),
    soundEnabled: Boolean(merged.soundEnabled),
    soundVolume: clampNum(merged.soundVolume, 0, 1, DEFAULT_SETTINGS.soundVolume),
    cameraSensitivity: clampNum(merged.cameraSensitivity, 0.2, 5, DEFAULT_SETTINGS.cameraSensitivity),
    highQualityShadows: Boolean(merged.highQualityShadows),
    showGrid: Boolean(merged.showGrid),
  };
}

function sanitizeMode(mode: unknown): GameMode {
  return mode === 'free' || mode === 'career' || mode === 'challenge' || mode === 'dream'
    ? mode
    : 'career';
}

function sanitizeRoofStyle(style: unknown): RoofStyle {
  return style === 'none' || style === 'flat' || style === 'gabled' || style === 'hip'
    ? style
    : 'flat';
}

function sanitizeHouseFields(house: HouseData, idx: number) {
  const id = safeId(house.id, `house_${idx + 1}`);
  return {
    id,
    name: String(house.name || 'My House').trim().slice(0, 80) || 'My House',
    templateId: String(house.templateId || 'empty_plot').trim().slice(0, 50) || 'empty_plot',
    gridCols: Math.round(clampNum(house.gridCols, 4, 24, 10)),
    gridRows: Math.round(clampNum(house.gridRows, 4, 24, 8)),
    hasSecondStorey: Boolean(house.hasSecondStorey),
    roofStyle: sanitizeRoofStyle(house.roofStyle),
    roofColor: String(house.roofColor || '#334155').slice(0, 20),
    showRoof: Boolean(house.showRoof),
    floors: (Array.isArray(house.floors) ? house.floors : []).slice(0, 450).map((f) => ({
      gx: f.gx,
      gz: f.gz,
      level: f.level === 1 ? 1 : 0,
      materialId: String(f.materialId || 'oak').slice(0, 40),
    })),
    walls: (Array.isArray(house.walls) ? house.walls : []).slice(0, 650).map((w) => ({
      gx: w.gx,
      gz: w.gz,
      side: w.side === 'W' ? 'W' : 'N',
      level: w.level === 1 ? 1 : 0,
      kind: String(w.kind || 'solid').slice(0, 24),
      materialId: String(w.materialId || 'plaster_white').slice(0, 40),
    })),
    items: (Array.isArray(house.items) ? house.items : []).slice(0, 250).map((it) => ({
      uid: String(it.uid || '').slice(0, 80),
      catalogId: String(it.catalogId || '').slice(0, 60),
      x: Number.isFinite(it.x) ? it.x : 0,
      y: Number.isFinite(it.y) ? it.y : 0,
      z: Number.isFinite(it.z) ? it.z : 0,
      level: it.level === 1 ? 1 : 0,
      rotationY: Number.isFinite(it.rotationY) ? it.rotationY : 0,
      scale: clampNum(it.scale, 0.3, 3, 1),
      color: String(it.color || '#ffffff').slice(0, 20),
    })),
  };
}

function toMillis(ts: unknown): number {
  if (ts instanceof Timestamp) return ts.toMillis();
  if (typeof ts === 'number' && Number.isFinite(ts)) return ts;
  return Date.now();
}

export async function loadCloudGame(user: User): Promise<SavedGameState | null> {
  const profilePath = `users/${user.uid}`;
  const housesPath = `users/${user.uid}/houses`;
  try {
    const profileSnap = await getDoc(doc(db, 'users', user.uid));
    if (!profileSnap.exists()) return null;

    const p = profileSnap.data();
    const housesQ = query(
      collection(db, 'users', user.uid, 'houses'),
      where('ownerId', '==', user.uid),
      limit(25),
    );
    const housesSnap = await getDocs(housesQ);
    if (housesSnap.empty) return null;

    const houses: HouseData[] = housesSnap.docs.map((d) => {
      const h = d.data();
      return {
        id: d.id,
        name: String(h.name || 'My House'),
        templateId: String(h.templateId || 'empty_plot'),
        gridCols: Number(h.gridCols) || 10,
        gridRows: Number(h.gridRows) || 8,
        hasSecondStorey: Boolean(h.hasSecondStorey),
        roofStyle: sanitizeRoofStyle(h.roofStyle),
        roofColor: String(h.roofColor || '#334155'),
        showRoof: Boolean(h.showRoof),
        floors: Array.isArray(h.floors) ? h.floors : [],
        walls: Array.isArray(h.walls) ? h.walls : [],
        items: Array.isArray(h.items) ? h.items : [],
        updatedAt: toMillis(h.updatedAt),
      };
    });

    houses.sort((a, b) => b.updatedAt - a.updatedAt);
    const activeHouseId = houses.some((h) => h.id === p.activeHouseId)
      ? String(p.activeHouseId)
      : houses[0].id;

    return {
      version: 1,
      coins: clampNum(p.coins, 0, 100000000, 50000),
      xp: clampNum(p.xp, 0, 100000000, 0),
      level: Math.round(clampNum(p.level, 1, 1000, 1)),
      mode: sanitizeMode(p.mode),
      houses,
      activeHouseId,
      completedMissionIds: Array.isArray(p.completedMissionIds)
        ? p.completedMissionIds.filter((x): x is string => typeof x === 'string').slice(0, 50)
        : [],
      settings: sanitizeSettings(p.settings as Partial<GameSettings>),
      lastSavedAt: toMillis(p.updatedAt),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `${profilePath} | ${housesPath}`);
  }
}

export async function saveCloudGame(user: User, state: SavedGameState): Promise<void> {
  const uid = user.uid;
  const profileRef = doc(db, 'users', uid);
  const profilePath = `users/${uid}`;

  const sanitizedHouses = state.houses.slice(0, 20).map((h, i) => sanitizeHouseFields(h, i));
  const rawActiveId = safeId(state.activeHouseId, sanitizedHouses[0]?.id || 'house_1');
  const activeHouseId = sanitizedHouses.some((h) => h.id === rawActiveId)
    ? rawActiveId
    : sanitizedHouses[0]?.id || 'house_1';

  const mutableProfileFields = {
    displayName: String(user.displayName || user.email?.split('@')[0] || 'Architect').trim().slice(0, 100) || 'Architect',
    email: String(user.email || '').slice(0, 160),
    photoURL: String(user.photoURL || '').slice(0, 500),
    coins: Math.round(clampNum(state.coins, 0, 100000000, 50000)),
    xp: Math.round(clampNum(state.xp, 0, 100000000, 0)),
    level: Math.round(clampNum(state.level, 1, 1000, 1)),
    mode: sanitizeMode(state.mode),
    activeHouseId,
    completedMissionIds: Array.from(
      new Set(state.completedMissionIds.filter((id) => typeof id === 'string')),
    ).slice(0, 50),
    settings: sanitizeSettings(state.settings),
    updatedAt: serverTimestamp(),
  };

  try {
    const existingProfile = await getDoc(profileRef);
    if (!existingProfile.exists()) {
      await setDoc(profileRef, {
        uid,
        ...mutableProfileFields,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(profileRef, mutableProfileFields);
    }

    const existingHousesQ = query(
      collection(db, 'users', uid, 'houses'),
      where('ownerId', '==', uid),
      limit(25),
    );
    const existingHousesSnap = await getDocs(existingHousesQ);
    const existingIds = new Set(existingHousesSnap.docs.map((d) => d.id));
    const desiredIds = new Set(sanitizedHouses.map((h) => h.id));

    const batch = writeBatch(db);
    for (const h of sanitizedHouses) {
      const hRef = doc(db, 'users', uid, 'houses', h.id);
      if (!existingIds.has(h.id)) {
        batch.set(hRef, {
          ...h,
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.update(hRef, {
          name: h.name,
          templateId: h.templateId,
          gridCols: h.gridCols,
          gridRows: h.gridRows,
          hasSecondStorey: h.hasSecondStorey,
          roofStyle: h.roofStyle,
          roofColor: h.roofColor,
          showRoof: h.showRoof,
          floors: h.floors,
          walls: h.walls,
          items: h.items,
          updatedAt: serverTimestamp(),
        });
      }
    }

    // Remove deleted houses from cloud
    for (const exId of existingIds) {
      if (!desiredIds.has(exId)) {
        batch.delete(doc(db, 'users', uid, 'houses', exId));
      }
    }

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, profilePath);
  }
}

export async function deleteCloudHouse(user: User, houseId: string): Promise<void> {
  const id = safeId(houseId, '');
  if (!id) return;
  const path = `users/${user.uid}/houses/${id}`;
  try {
    await deleteDoc(doc(db, 'users', user.uid, 'houses', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
