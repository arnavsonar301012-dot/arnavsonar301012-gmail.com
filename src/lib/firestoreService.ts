import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import {
  DEFAULT_MODEL_ID,
  DEFAULT_PROVIDER,
  type ModuleId,
  type ProviderId,
} from '../shared/models';
import {
  BLUEPRINT_LIMITS,
  clampString,
  getUtcDateKey,
  sanitizeConversationTitle,
  sanitizeMessageContent,
  sanitizeMessagePreview,
  type UiLanguage,
} from '../shared/validation';
import { db, handleFirestoreError, OperationType } from './firebase';

export interface UserProfileRecord {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  plan: 'free' | 'pro';
  createdAtMs: number;
  updatedAtMs: number;
}

export interface UserSettingsRecord {
  userId: string;
  theme: 'dark' | 'light';
  uiLanguage: UiLanguage;
  defaultProvider: ProviderId;
  defaultModel: string;
  voiceEnabled: boolean;
  ttsAutoSpeak: boolean;
  ttsRate: number;
  dailyTokenLimit: number;
  updatedAtMs: number;
}

export interface ConversationRecord {
  id: string;
  userId: string;
  title: string;
  module: ModuleId;
  provider: ProviderId;
  model: string;
  messageCount: number;
  lastMessagePreview: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface MessageRecord {
  id: string;
  conversationId: string;
  userId: string;
  role: 'user' | 'assistant';
  content: string;
  provider: ProviderId;
  model: string;
  hasImage: boolean;
  imageMimeType: string;
  attachmentName: string;
  sequence: number;
  tokensUsed: number;
  createdAtMs: number;
}

export interface UsageLogRecord {
  id: string;
  userId: string;
  dateKey: string;
  module: ModuleId;
  provider: ProviderId;
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  createdAtMs: number;
}

export interface SmartNoteRecord {
  id: string;
  userId: string;
  title: string;
  content: string;
  category: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface FavoritePromptRecord {
  id: string;
  userId: string;
  title: string;
  prompt: string;
  module: ModuleId;
  createdAtMs: number;
}

export interface FirestoreAppConfig {
  id: string;
  disabledModules: string[];
  disabledModels: string[];
  globalDailyTokenCap: number;
  updatedBy: string;
  updatedAtMs: number;
}

export interface FirestoreErrorLogRecord {
  id: string;
  userId: string;
  source: string;
  code: string;
  message: string;
  createdAtMs: number;
}

function toMs(val: unknown): number {
  if (!val) return Date.now();
  if (typeof val === 'object' && val !== null && 'toMillis' in val) {
    return (val as Timestamp).toMillis();
  }
  return Date.now();
}

export function createClientId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${random}`.slice(0, BLUEPRINT_LIMITS.ID_MAX);
}

export const DEFAULT_USER_SETTINGS: Omit<UserSettingsRecord, 'userId' | 'updatedAtMs'> = {
  theme: 'dark',
  uiLanguage: 'en',
  defaultProvider: DEFAULT_PROVIDER,
  defaultModel: DEFAULT_MODEL_ID,
  voiceEnabled: true,
  ttsAutoSpeak: false,
  ttsRate: 1.0,
  dailyTokenLimit: BLUEPRINT_LIMITS.DAILY_TOKEN_LIMIT_DEFAULT,
};

function sanitizeUiLanguage(val: unknown): UiLanguage {
  return val === 'hi' || val === 'mr' ? val : 'en';
}

export async function syncUserProfileAndSettings(user: User): Promise<{
  profile: UserProfileRecord;
  settings: UserSettingsRecord;
}> {
  const userPath = `users/${user.uid}`;
  const settingsPath = `userSettings/${user.uid}`;
  const safeEmail = clampString(user.email || `${user.uid}@users.local`, BLUEPRINT_LIMITS.EMAIL_MAX);
  const safeName = clampString(
    user.displayName || safeEmail.split('@')[0] || 'AGS User',
    BLUEPRINT_LIMITS.DISPLAY_NAME_MAX
  );
  const safePhoto = clampString(user.photoURL || '', BLUEPRINT_LIMITS.PHOTO_URL_MAX);

  let profile: UserProfileRecord;
  try {
    const userRef = doc(db, 'users', user.uid);
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        email: safeEmail,
        displayName: safeName,
        photoURL: safePhoto,
        plan: 'free',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      profile = {
        uid: user.uid,
        email: safeEmail,
        displayName: safeName,
        photoURL: safePhoto,
        plan: 'free',
        createdAtMs: Date.now(),
        updatedAtMs: Date.now(),
      };
    } else {
      const data = snap.data();
      await updateDoc(userRef, {
        email: safeEmail,
        displayName: safeName,
        photoURL: safePhoto,
        updatedAt: serverTimestamp(),
      });
      profile = {
        uid: user.uid,
        email: safeEmail,
        displayName: safeName,
        photoURL: safePhoto,
        plan: data.plan === 'pro' ? 'pro' : 'free',
        createdAtMs: toMs(data.createdAt),
        updatedAtMs: Date.now(),
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  let settings: UserSettingsRecord;
  try {
    const settingsRef = doc(db, 'userSettings', user.uid);
    const settingsSnap = await getDoc(settingsRef);
    if (!settingsSnap.exists()) {
      await setDoc(settingsRef, {
        userId: user.uid,
        ...DEFAULT_USER_SETTINGS,
        updatedAt: serverTimestamp(),
      });
      settings = {
        userId: user.uid,
        ...DEFAULT_USER_SETTINGS,
        updatedAtMs: Date.now(),
      };
    } else {
      const d = settingsSnap.data();
      const uiLang = sanitizeUiLanguage(d.uiLanguage);
      if (d.uiLanguage === undefined) {
        await updateDoc(settingsRef, {
          uiLanguage: uiLang,
          updatedAt: serverTimestamp(),
        });
      }
      settings = {
        userId: user.uid,
        theme: d.theme === 'light' ? 'light' : 'dark',
        uiLanguage: uiLang,
        defaultProvider: (d.defaultProvider as ProviderId) || DEFAULT_PROVIDER,
        defaultModel: typeof d.defaultModel === 'string' ? d.defaultModel : DEFAULT_MODEL_ID,
        voiceEnabled: typeof d.voiceEnabled === 'boolean' ? d.voiceEnabled : true,
        ttsAutoSpeak: typeof d.ttsAutoSpeak === 'boolean' ? d.ttsAutoSpeak : false,
        ttsRate:
          typeof d.ttsRate === 'number'
            ? Math.min(BLUEPRINT_LIMITS.TTS_RATE_MAX, Math.max(BLUEPRINT_LIMITS.TTS_RATE_MIN, d.ttsRate))
            : 1.0,
        dailyTokenLimit:
          typeof d.dailyTokenLimit === 'number'
            ? Math.min(
                BLUEPRINT_LIMITS.DAILY_TOKEN_LIMIT_MAX,
                Math.max(BLUEPRINT_LIMITS.DAILY_TOKEN_LIMIT_MIN, Math.round(d.dailyTokenLimit))
              )
            : BLUEPRINT_LIMITS.DAILY_TOKEN_LIMIT_DEFAULT,
        updatedAtMs: toMs(d.updatedAt),
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, settingsPath);
  }

  return { profile, settings };
}

export async function updateUserSettingsDoc(
  uid: string,
  patch: Partial<Omit<UserSettingsRecord, 'userId' | 'updatedAtMs'>>
): Promise<void> {
  const path = `userSettings/${uid}`;
  const sanitizedPatch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (patch.theme !== undefined) {
    sanitizedPatch.theme = patch.theme === 'light' ? 'light' : 'dark';
  }
  if (patch.uiLanguage !== undefined) {
    sanitizedPatch.uiLanguage = sanitizeUiLanguage(patch.uiLanguage);
  }
  if (patch.defaultProvider !== undefined) {
    sanitizedPatch.defaultProvider = clampString(patch.defaultProvider, BLUEPRINT_LIMITS.PROVIDER_MAX);
  }
  if (patch.defaultModel !== undefined) {
    sanitizedPatch.defaultModel = clampString(patch.defaultModel, BLUEPRINT_LIMITS.MODEL_MAX);
  }
  if (patch.voiceEnabled !== undefined) {
    sanitizedPatch.voiceEnabled = Boolean(patch.voiceEnabled);
  }
  if (patch.ttsAutoSpeak !== undefined) {
    sanitizedPatch.ttsAutoSpeak = Boolean(patch.ttsAutoSpeak);
  }
  if (patch.ttsRate !== undefined) {
    sanitizedPatch.ttsRate = Number(
      Math.min(BLUEPRINT_LIMITS.TTS_RATE_MAX, Math.max(BLUEPRINT_LIMITS.TTS_RATE_MIN, patch.ttsRate)).toFixed(2)
    );
  }
  if (patch.dailyTokenLimit !== undefined) {
    sanitizedPatch.dailyTokenLimit = Math.round(
      Math.min(
        BLUEPRINT_LIMITS.DAILY_TOKEN_LIMIT_MAX,
        Math.max(BLUEPRINT_LIMITS.DAILY_TOKEN_LIMIT_MIN, patch.dailyTokenLimit)
      )
    );
  }

  try {
    await updateDoc(doc(db, 'userSettings', uid), sanitizedPatch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeConversations(
  uid: string,
  onData: (items: ConversationRecord[]) => void,
  onError: (err: Error) => void
): () => void {
  const q = query(collection(db, 'conversations'), where('userId', '==', uid), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const items: ConversationRecord[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: String(d.id || docSnap.id),
          userId: String(d.userId || uid),
          title: String(d.title || 'Conversation'),
          module: (d.module as ModuleId) || 'chat',
          provider: (d.provider as ProviderId) || DEFAULT_PROVIDER,
          model: String(d.model || DEFAULT_MODEL_ID),
          messageCount: typeof d.messageCount === 'number' ? d.messageCount : 0,
          lastMessagePreview: String(d.lastMessagePreview || ''),
          createdAtMs: toMs(d.createdAt),
          updatedAtMs: toMs(d.updatedAt),
        };
      });
      items.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'conversations');
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createConversationDoc(params: {
  id: string;
  userId: string;
  title: string;
  module: ModuleId;
  provider: ProviderId;
  model: string;
}): Promise<ConversationRecord> {
  const safeTitle = sanitizeConversationTitle(params.title);
  const path = `conversations/${params.id}`;
  try {
    await setDoc(doc(db, 'conversations', params.id), {
      id: params.id,
      userId: params.userId,
      title: safeTitle,
      module: params.module,
      provider: clampString(params.provider, BLUEPRINT_LIMITS.PROVIDER_MAX),
      model: clampString(params.model, BLUEPRINT_LIMITS.MODEL_MAX),
      messageCount: 0,
      lastMessagePreview: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = Date.now();
    return {
      id: params.id,
      userId: params.userId,
      title: safeTitle,
      module: params.module,
      provider: params.provider,
      model: params.model,
      messageCount: 0,
      lastMessagePreview: '',
      createdAtMs: now,
      updatedAtMs: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateConversationMeta(params: {
  conversationId: string;
  title?: string;
  provider: ProviderId;
  model: string;
  messageCount: number;
  lastMessagePreview: string;
}): Promise<void> {
  const path = `conversations/${params.conversationId}`;
  const payload: Record<string, unknown> = {
    provider: clampString(params.provider, BLUEPRINT_LIMITS.PROVIDER_MAX),
    model: clampString(params.model, BLUEPRINT_LIMITS.MODEL_MAX),
    messageCount: Math.max(0, Math.round(params.messageCount)),
    lastMessagePreview: sanitizeMessagePreview(params.lastMessagePreview),
    updatedAt: serverTimestamp(),
  };
  if (params.title) {
    payload.title = sanitizeConversationTitle(params.title);
  }
  try {
    await updateDoc(doc(db, 'conversations', params.conversationId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteConversationWithMessages(
  uid: string,
  conversationId: string
): Promise<void> {
  // Check ownership and existence using a scoped list query so already-deleted docs exit cleanly
  let convExists = false;
  try {
    const convCheck = await getDocs(
      query(
        collection(db, 'conversations'),
        where('userId', '==', uid),
        where('id', '==', conversationId),
        limit(1)
      )
    );
    convExists = !convCheck.empty;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'conversations');
  }

  // Delete messages in bounded batches (handles threads of any length cleanly)
  while (true) {
    let snap;
    try {
      snap = await getDocs(
        query(
          collection(db, 'messages'),
          where('userId', '==', uid),
          where('conversationId', '==', conversationId),
          limit(200)
        )
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'messages');
    }

    if (snap.empty) break;

    try {
      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(doc(db, 'messages', d.id)));
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'messages');
    }

    if (snap.size < 200) break;
  }

  if (!convExists) return;

  try {
    await deleteDoc(doc(db, 'conversations', conversationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `conversations/${conversationId}`);
  }
}

export async function fetchConversationMessages(
  uid: string,
  conversationId: string
): Promise<MessageRecord[]> {
  try {
    const q = query(
      collection(db, 'messages'),
      where('userId', '==', uid),
      where('conversationId', '==', conversationId),
      limit(100)
    );
    const snap = await getDocs(q);
    const messages: MessageRecord[] = snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: String(d.id || docSnap.id),
        conversationId: String(d.conversationId || conversationId),
        userId: String(d.userId || uid),
        role: d.role === 'assistant' ? 'assistant' : 'user',
        content: String(d.content || ''),
        provider: (d.provider as ProviderId) || DEFAULT_PROVIDER,
        model: String(d.model || DEFAULT_MODEL_ID),
        hasImage: Boolean(d.hasImage),
        imageMimeType: String(d.imageMimeType || ''),
        attachmentName: String(d.attachmentName || ''),
        sequence: typeof d.sequence === 'number' ? d.sequence : 0,
        tokensUsed: typeof d.tokensUsed === 'number' ? d.tokensUsed : 0,
        createdAtMs: toMs(d.createdAt),
      };
    });
    messages.sort((a, b) => a.sequence - b.sequence || a.createdAtMs - b.createdAtMs);
    return messages;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'messages');
  }
}

export async function createMessageDoc(params: {
  id: string;
  conversationId: string;
  userId: string;
  role: 'user' | 'assistant';
  content: string;
  provider: ProviderId;
  model: string;
  hasImage?: boolean;
  imageMimeType?: string;
  attachmentName?: string;
  sequence: number;
  tokensUsed: number;
}): Promise<MessageRecord> {
  const safeContent = sanitizeMessageContent(params.content) || ' ';
  const safeMime = clampString(params.imageMimeType || '', BLUEPRINT_LIMITS.IMAGE_MIME_MAX);
  const safeAttachName = clampString(params.attachmentName || '', BLUEPRINT_LIMITS.ATTACHMENT_NAME_MAX);
  const path = `messages/${params.id}`;
  try {
    await setDoc(doc(db, 'messages', params.id), {
      id: params.id,
      conversationId: params.conversationId,
      userId: params.userId,
      role: params.role,
      content: safeContent,
      provider: clampString(params.provider, BLUEPRINT_LIMITS.PROVIDER_MAX),
      model: clampString(params.model, BLUEPRINT_LIMITS.MODEL_MAX),
      hasImage: Boolean(params.hasImage),
      imageMimeType: safeMime,
      attachmentName: safeAttachName,
      sequence: Math.max(0, Math.round(params.sequence)),
      tokensUsed: Math.max(0, Math.round(params.tokensUsed)),
      createdAt: serverTimestamp(),
    });
    return {
      id: params.id,
      conversationId: params.conversationId,
      userId: params.userId,
      role: params.role,
      content: safeContent,
      provider: params.provider,
      model: params.model,
      hasImage: Boolean(params.hasImage),
      imageMimeType: safeMime,
      attachmentName: safeAttachName,
      sequence: params.sequence,
      tokensUsed: params.tokensUsed,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createUsageRecordDoc(params: {
  userId: string;
  module: ModuleId;
  provider: ProviderId;
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  dateKey?: string;
}): Promise<UsageLogRecord> {
  const id = createClientId('use');
  const dateKey = params.dateKey || getUtcDateKey();
  const path = `usageRecords/${id}`;
  try {
    await setDoc(doc(db, 'usageRecords', id), {
      id,
      userId: params.userId,
      dateKey,
      module: params.module,
      provider: clampString(params.provider, BLUEPRINT_LIMITS.PROVIDER_MAX),
      model: clampString(params.model, BLUEPRINT_LIMITS.MODEL_MAX),
      promptTokens: Math.max(0, Math.round(params.promptTokens)),
      completionTokens: Math.max(0, Math.round(params.completionTokens)),
      totalTokens: Math.max(0, Math.round(params.totalTokens)),
      estimatedCostUsd: Math.max(0, Number(params.estimatedCostUsd.toFixed(6))),
      createdAt: serverTimestamp(),
    });
    return {
      id,
      userId: params.userId,
      dateKey,
      module: params.module,
      provider: params.provider,
      model: params.model,
      promptTokens: params.promptTokens,
      completionTokens: params.completionTokens,
      totalTokens: params.totalTokens,
      estimatedCostUsd: params.estimatedCostUsd,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchUsageRecords(uid: string): Promise<UsageLogRecord[]> {
  try {
    const q = query(collection(db, 'usageRecords'), where('userId', '==', uid), limit(100));
    const snap = await getDocs(q);
    const rows: UsageLogRecord[] = snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: String(d.id || docSnap.id),
        userId: String(d.userId || uid),
        dateKey: String(d.dateKey || getUtcDateKey()),
        module: (d.module as ModuleId) || 'chat',
        provider: (d.provider as ProviderId) || DEFAULT_PROVIDER,
        model: String(d.model || DEFAULT_MODEL_ID),
        promptTokens: typeof d.promptTokens === 'number' ? d.promptTokens : 0,
        completionTokens: typeof d.completionTokens === 'number' ? d.completionTokens : 0,
        totalTokens: typeof d.totalTokens === 'number' ? d.totalTokens : 0,
        estimatedCostUsd: typeof d.estimatedCostUsd === 'number' ? d.estimatedCostUsd : 0,
        createdAtMs: toMs(d.createdAt),
      };
    });
    rows.sort((a, b) => b.createdAtMs - a.createdAtMs);
    return rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'usageRecords');
  }
}

// Smart Notes
export async function fetchUserNotes(uid: string): Promise<SmartNoteRecord[]> {
  try {
    const q = query(collection(db, 'notes'), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    const rows: SmartNoteRecord[] = snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: String(d.id || docSnap.id),
        userId: String(d.userId || uid),
        title: String(d.title || 'Untitled Note'),
        content: String(d.content || ''),
        category: String(d.category || 'General'),
        createdAtMs: toMs(d.createdAt),
        updatedAtMs: toMs(d.updatedAt),
      };
    });
    rows.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
    return rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notes');
  }
}

export async function createNoteDoc(params: {
  userId: string;
  title: string;
  content: string;
  category: string;
}): Promise<SmartNoteRecord> {
  const id = createClientId('note');
  const title = clampString(params.title || 'Untitled Note', BLUEPRINT_LIMITS.NOTE_TITLE_MAX) || 'Note';
  const content = clampString(params.content, BLUEPRINT_LIMITS.NOTE_CONTENT_MAX) || ' ';
  const category = clampString(params.category || 'General', BLUEPRINT_LIMITS.NOTE_CATEGORY_MAX) || 'General';
  try {
    await setDoc(doc(db, 'notes', id), {
      id,
      userId: params.userId,
      title,
      content,
      category,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = Date.now();
    return { id, userId: params.userId, title, content, category, createdAtMs: now, updatedAtMs: now };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `notes/${id}`);
  }
}

export async function deleteNoteDoc(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'notes', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `notes/${id}`);
  }
}

// Favorite Prompts
export async function fetchFavoritePrompts(uid: string): Promise<FavoritePromptRecord[]> {
  try {
    const q = query(collection(db, 'favoritePrompts'), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    const rows: FavoritePromptRecord[] = snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: String(d.id || docSnap.id),
        userId: String(d.userId || uid),
        title: String(d.title || 'Saved Prompt'),
        prompt: String(d.prompt || ''),
        module: (d.module as ModuleId) || 'chat',
        createdAtMs: toMs(d.createdAt),
      };
    });
    rows.sort((a, b) => b.createdAtMs - a.createdAtMs);
    return rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'favoritePrompts');
  }
}

export async function createFavoritePromptDoc(params: {
  userId: string;
  title: string;
  prompt: string;
  module: ModuleId;
}): Promise<FavoritePromptRecord> {
  const id = createClientId('fav');
  const title = clampString(params.title || 'Saved Prompt', BLUEPRINT_LIMITS.FAV_TITLE_MAX) || 'Saved Prompt';
  const prompt = clampString(params.prompt, BLUEPRINT_LIMITS.FAV_PROMPT_MAX) || ' ';
  try {
    await setDoc(doc(db, 'favoritePrompts', id), {
      id,
      userId: params.userId,
      title,
      prompt,
      module: params.module,
      createdAt: serverTimestamp(),
    });
    return { id, userId: params.userId, title, prompt, module: params.module, createdAtMs: Date.now() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `favoritePrompts/${id}`);
  }
}

export async function deleteFavoritePromptDoc(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'favoritePrompts', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `favoritePrompts/${id}`);
  }
}

// Client error telemetry logging (write-only for standard users, read-only for Admins)
export async function logClientErrorDoc(params: {
  userId: string;
  source: string;
  code: string;
  message: string;
}): Promise<void> {
  const id = createClientId('err');
  try {
    await setDoc(doc(db, 'errorLogs', id), {
      id,
      userId: params.userId,
      source: clampString(params.source || 'client', 60) || 'client',
      code: clampString(params.code || 'ERROR', 64) || 'ERROR',
      message: clampString(params.message || 'Unknown error', 600) || 'Unknown error',
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking telemetry
  }
}

// Admin-only Firestore reads & config updates (enforced by firestore.rules isAdmin())
export async function fetchAllUsersForAdmin(): Promise<UserProfileRecord[]> {
  try {
    const q = query(collection(db, 'users'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        uid: String(d.uid || docSnap.id),
        email: String(d.email || ''),
        displayName: String(d.displayName || 'User'),
        photoURL: String(d.photoURL || ''),
        plan: d.plan === 'pro' ? 'pro' : 'free',
        createdAtMs: toMs(d.createdAt),
        updatedAtMs: toMs(d.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function fetchAllUsageForAdmin(): Promise<UsageLogRecord[]> {
  try {
    const q = query(collection(db, 'usageRecords'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: String(d.id || docSnap.id),
        userId: String(d.userId || ''),
        dateKey: String(d.dateKey || getUtcDateKey()),
        module: (d.module as ModuleId) || 'chat',
        provider: (d.provider as ProviderId) || DEFAULT_PROVIDER,
        model: String(d.model || DEFAULT_MODEL_ID),
        promptTokens: typeof d.promptTokens === 'number' ? d.promptTokens : 0,
        completionTokens: typeof d.completionTokens === 'number' ? d.completionTokens : 0,
        totalTokens: typeof d.totalTokens === 'number' ? d.totalTokens : 0,
        estimatedCostUsd: typeof d.estimatedCostUsd === 'number' ? d.estimatedCostUsd : 0,
        createdAtMs: toMs(d.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'usageRecords');
  }
}

export async function fetchErrorLogsForAdmin(): Promise<FirestoreErrorLogRecord[]> {
  try {
    const q = query(collection(db, 'errorLogs'), limit(50));
    const snap = await getDocs(q);
    const list: FirestoreErrorLogRecord[] = snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: String(d.id || docSnap.id),
        userId: String(d.userId || ''),
        source: String(d.source || ''),
        code: String(d.code || ''),
        message: String(d.message || ''),
        createdAtMs: toMs(d.createdAt),
      };
    });
    list.sort((a, b) => b.createdAtMs - a.createdAtMs);
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'errorLogs');
  }
}

export async function saveGlobalAppConfigDoc(params: {
  disabledModules: string[];
  disabledModels: string[];
  globalDailyTokenCap: number;
  updatedBy: string;
}): Promise<void> {
  const path = 'appConfig/global';
  try {
    await setDoc(doc(db, 'appConfig', 'global'), {
      id: 'global',
      disabledModules: params.disabledModules.slice(0, 20),
      disabledModels: params.disabledModels.slice(0, 30),
      globalDailyTokenCap: Math.round(params.globalDailyTokenCap),
      updatedBy: clampString(params.updatedBy, BLUEPRINT_LIMITS.EMAIL_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
