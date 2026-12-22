import type { AIMessage, ParsedDocument } from '../types/document.ts';

const DB_NAME = 'doclens-workspace-db';
const DB_VERSION = 1;
const MAX_RAW_BLOB_BYTES = 25 * 1024 * 1024; // 25 MB safety cap

interface StoredDocumentRecord {
  id: string;
  doc: ParsedDocument;
  savedAt: number;
}

interface StoredChatRecord {
  docId: string;
  messages: AIMessage[];
  updatedAt: number;
}

export interface StoredRawFileRecord {
  docId: string;
  blob: Blob;
  mimeType: string;
  fileName: string;
  savedAt: number;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openWorkspaceDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('documents')) {
          db.createObjectStore('documents', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('chats')) {
          db.createObjectStore('chats', { keyPath: 'docId' });
        }
        if (!db.objectStoreNames.contains('rawFiles')) {
          db.createObjectStore('rawFiles', { keyPath: 'docId' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadSavedDocuments(): Promise<ParsedDocument[]> {
  try {
    const db = await openWorkspaceDb();
    if (!db) return [];
    const tx = db.transaction('documents', 'readonly');
    const records = await reqToPromise(
      tx.objectStore('documents').getAll() as IDBRequest<StoredDocumentRecord[]>
    );
    records.sort((a, b) => a.savedAt - b.savedAt);
    return records.map((r) => r.doc);
  } catch {
    return [];
  }
}

export async function saveDocumentToDb(doc: ParsedDocument): Promise<void> {
  try {
    const db = await openWorkspaceDb();
    if (!db) return;
    const tx = db.transaction('documents', 'readwrite');
    const record: StoredDocumentRecord = {
      id: doc.id,
      doc,
      savedAt: Date.now(),
    };
    await reqToPromise(tx.objectStore('documents').put(record));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export async function deleteDocumentFromDb(docId: string): Promise<void> {
  try {
    const db = await openWorkspaceDb();
    if (!db) return;
    const tx = db.transaction(['documents', 'rawFiles'], 'readwrite');
    tx.objectStore('documents').delete(docId);
    tx.objectStore('rawFiles').delete(docId);
  } catch {
    // Ignore errors
  }
}

export async function loadAllChatsFromDb(): Promise<Record<string, AIMessage[]>> {
  try {
    const db = await openWorkspaceDb();
    if (!db) return {};
    const tx = db.transaction('chats', 'readonly');
    const records = await reqToPromise(
      tx.objectStore('chats').getAll() as IDBRequest<StoredChatRecord[]>
    );
    const result: Record<string, AIMessage[]> = {};
    for (const r of records) {
      result[r.docId] = (r.messages ?? []).map((m) => ({
        ...m,
        isStreaming: false,
      }));
    }
    return result;
  } catch {
    return {};
  }
}

export async function saveChatToDb(
  docId: string,
  messages: AIMessage[]
): Promise<void> {
  try {
    const db = await openWorkspaceDb();
    if (!db) return;
    const tx = db.transaction('chats', 'readwrite');
    const cleanMessages = messages.map((m) => ({ ...m, isStreaming: false }));
    const record: StoredChatRecord = {
      docId,
      messages: cleanMessages,
      updatedAt: Date.now(),
    };
    await reqToPromise(tx.objectStore('chats').put(record));
  } catch {
    // Ignore errors
  }
}

export async function deleteChatFromDb(docId: string): Promise<void> {
  try {
    const db = await openWorkspaceDb();
    if (!db) return;
    const tx = db.transaction('chats', 'readwrite');
    await reqToPromise(tx.objectStore('chats').delete(docId));
  } catch {
    // Ignore errors
  }
}

export async function saveRawFileToDb(
  docId: string,
  blob: Blob,
  mimeType: string,
  fileName: string
): Promise<void> {
  if (blob.size > MAX_RAW_BLOB_BYTES) return;
  try {
    const db = await openWorkspaceDb();
    if (!db) return;
    const tx = db.transaction('rawFiles', 'readwrite');
    const record: StoredRawFileRecord = {
      docId,
      blob,
      mimeType,
      fileName,
      savedAt: Date.now(),
    };
    await reqToPromise(tx.objectStore('rawFiles').put(record));
  } catch {
    // Ignore quota errors
  }
}

export async function loadRawFileFromDb(
  docId: string
): Promise<StoredRawFileRecord | null> {
  try {
    const db = await openWorkspaceDb();
    if (!db) return null;
    const tx = db.transaction('rawFiles', 'readonly');
    const record = await reqToPromise(
      tx.objectStore('rawFiles').get(docId) as IDBRequest<
        StoredRawFileRecord | undefined
      >
    );
    return record ?? null;
  } catch {
    return null;
  }
}

export async function loadAllRawFilesFromDb(): Promise<StoredRawFileRecord[]> {
  try {
    const db = await openWorkspaceDb();
    if (!db) return [];
    const tx = db.transaction('rawFiles', 'readonly');
    return await reqToPromise(
      tx.objectStore('rawFiles').getAll() as IDBRequest<StoredRawFileRecord[]>
    );
  } catch {
    return [];
  }
}
