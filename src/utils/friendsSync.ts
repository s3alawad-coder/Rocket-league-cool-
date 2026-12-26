import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../firebase';

export interface FriendProfileRecord {
  ownerId: string;
  displayName: string;
  friendCode: string;
  updatedAtMs: number;
}

export interface FriendEntryRecord {
  ownerId: string;
  friendUid: string;
  displayName: string;
  friendCode: string;
  addedAtMs: number;
}

export interface RoomInviteRecord {
  id: string;
  fromUid: string;
  fromName: string;
  toUid: string;
  roomCode: string;
  roomMode: 'public' | 'private';
  createdAtMs: number;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateDeterministicFriendCode(uid: string): string {
  let hash = 2166136261;
  for (let i = 0; i < uid.length; i++) {
    hash ^= uid.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  let code = '';
  let state = hash >>> 0;
  for (let i = 0; i < 6; i++) {
    code += CODE_ALPHABET[state % CODE_ALPHABET.length];
    state = Math.imul(state ^ (i + 17), 1103515245) >>> 0;
  }
  return code;
}

function sanitizeName(name: string): string {
  const trimmed = (name || '').trim().slice(0, 40);
  return trimmed.length > 0 ? trimmed : 'Player';
}

export function normalizeCode6(raw: string): string {
  return (raw || '').toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, '').slice(0, 6);
}

function isValidCode6(code: string): boolean {
  return /^[A-HJ-NP-Z2-9]{6}$/.test(code);
}

function tsToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

/**
 * Ensures the signed-in user has a non-PII FriendProfile doc with a stable 6-char friend code.
 */
export async function ensureFriendProfile(uid: string, displayName: string): Promise<FriendProfileRecord> {
  const path = `friendProfiles/${uid}`;
  try {
    const ref = doc(db, 'friendProfiles', uid);
    const snap = await getDoc(ref);
    const safeName = sanitizeName(displayName);

    if (snap.exists()) {
      const data = snap.data();
      const existingCode = String(data.friendCode || '');
      const code = isValidCode6(existingCode) ? existingCode : generateDeterministicFriendCode(uid);
      if (data.displayName !== safeName || code !== existingCode) {
        await setDoc(
          ref,
          {
            ownerId: uid,
            displayName: safeName,
            friendCode: code,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }
      return {
        ownerId: uid,
        displayName: safeName,
        friendCode: code,
        updatedAtMs: tsToMs(data.updatedAt),
      };
    }

    const friendCode = generateDeterministicFriendCode(uid);
    await setDoc(ref, {
      ownerId: uid,
      displayName: safeName,
      friendCode,
      updatedAt: serverTimestamp(),
    });
    return {
      ownerId: uid,
      displayName: safeName,
      friendCode,
      updatedAtMs: Date.now(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchFriends(uid: string): Promise<FriendEntryRecord[]> {
  const path = `users/${uid}/friends`;
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        ownerId: String(data.ownerId || uid),
        friendUid: String(data.friendUid || d.id),
        displayName: String(data.displayName || 'Friend'),
        friendCode: String(data.friendCode || ''),
        addedAtMs: tsToMs(data.addedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function addFriendByCode(
  myUid: string,
  rawCode: string
): Promise<{ ok: true; friend: FriendEntryRecord } | { ok: false; errorAr: string; errorEn: string }> {
  const code = normalizeCode6(rawCode);
  if (!isValidCode6(code)) {
    return {
      ok: false,
      errorAr: 'يرجى إدخال كود صديق صحيح مكوّن من 6 أحرف أو أرقام.',
      errorEn: 'Please enter a valid 6-character friend code.',
    };
  }

  let matched: FriendProfileRecord | null = null;
  try {
    const q = query(
      collection(db, 'friendProfiles'),
      where('friendCode', '==', code),
      limit(5)
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      const d = snap.docs[0];
      const data = d.data();
      matched = {
        ownerId: String(data.ownerId || d.id),
        displayName: String(data.displayName || 'Player'),
        friendCode: String(data.friendCode || code),
        updatedAtMs: tsToMs(data.updatedAt),
      };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'friendProfiles');
  }

  if (!matched) {
    return {
      ok: false,
      errorAr: 'لم يتم العثور على لاعب بهذا الكود. تأكد أنه سجّل دخول على الأقل مرة.',
      errorEn: 'No player found with this code. Make sure they signed in at least once.',
    };
  }

  if (matched.ownerId === myUid) {
    return {
      ok: false,
      errorAr: 'لا يمكنك إضافة نفسك إلى قائمة الأصدقاء.',
      errorEn: 'You cannot add yourself as a friend.',
    };
  }

  const entryPath = `users/${myUid}/friends/${matched.ownerId}`;
  try {
    await setDoc(doc(db, 'users', myUid, 'friends', matched.ownerId), {
      ownerId: myUid,
      friendUid: matched.ownerId,
      displayName: sanitizeName(matched.displayName),
      friendCode: matched.friendCode,
      addedAt: serverTimestamp(),
    });
    return {
      ok: true,
      friend: {
        ownerId: myUid,
        friendUid: matched.ownerId,
        displayName: sanitizeName(matched.displayName),
        friendCode: matched.friendCode,
        addedAtMs: Date.now(),
      },
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, entryPath);
  }
}

export async function removeFriend(myUid: string, friendUid: string): Promise<void> {
  const path = `users/${myUid}/friends/${friendUid}`;
  try {
    await deleteDoc(doc(db, 'users', myUid, 'friends', friendUid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function sendRoomInvite(
  fromUid: string,
  fromName: string,
  toUid: string,
  roomCode: string,
  roomMode: 'public' | 'private'
): Promise<void> {
  const code = normalizeCode6(roomCode);
  if (!isValidCode6(code) || fromUid === toUid) return;
  const inviteId = `inv_${fromUid.slice(0, 8)}_${toUid.slice(0, 8)}_${Date.now()}`;
  const path = `roomInvites/${inviteId}`;
  try {
    await setDoc(doc(db, 'roomInvites', inviteId), {
      fromUid,
      fromName: sanitizeName(fromName),
      toUid,
      roomCode: code,
      roomMode,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchIncomingInvites(myUid: string): Promise<RoomInviteRecord[]> {
  const path = 'roomInvites';
  try {
    const q = query(
      collection(db, path),
      where('toUid', '==', myUid),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          fromUid: String(data.fromUid || ''),
          fromName: String(data.fromName || 'Friend'),
          toUid: String(data.toUid || myUid),
          roomCode: String(data.roomCode || ''),
          roomMode: (data.roomMode === 'public' ? 'public' : 'private') as 'public' | 'private',
          createdAtMs: tsToMs(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function deleteRoomInvite(inviteId: string): Promise<void> {
  const path = `roomInvites/${inviteId}`;
  try {
    await deleteDoc(doc(db, 'roomInvites', inviteId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
