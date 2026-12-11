const DB_NAME = 'claria_agenda_db';
const DB_VERSION = 1;
const STORE_NAME = 'kv';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB not supported'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onblocked = () => reject(new Error('IndexedDB blocked'));
    request.onerror = () => reject(request.error || new Error('Failed to open IndexedDB'));
  });
}

export async function idbSet(key: string, value: unknown): Promise<boolean> {
  try {
    const db = await openDatabase();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(value, key);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onabort = tx.onerror = () => {
        db.close();
        resolve(false);
      };
    });
  } catch {
    return false;
  }
}

export async function idbSetMany(entries: Record<string, unknown>): Promise<boolean> {
  try {
    const db = await openDatabase();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      for (const [k, v] of Object.entries(entries)) {
        store.put(v, k);
      }
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onabort = tx.onerror = () => {
        db.close();
        resolve(false);
      };
    });
  } catch {
    return false;
  }
}

export async function idbGetAll(keys: string[]): Promise<Record<string, unknown> | null> {
  try {
    const db = await openDatabase();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const result: Record<string, unknown> = {};

      for (const key of keys) {
        const req = store.get(key);
        req.onsuccess = () => {
          if (req.result !== undefined) {
            result[key] = req.result;
          }
        };
      }

      tx.oncomplete = () => {
        db.close();
        resolve(result);
      };
      tx.onabort = tx.onerror = () => {
        db.close();
        resolve(null);
      };
    });
  } catch {
    return null;
  }
}

export interface DeviceStorageInfo {
  idbActive: boolean;
  supportedPersist: boolean;
  persisted: boolean;
  usageBytes: number | null;
  quotaBytes: number | null;
  lastSavedAt: string | null;
}

export async function getDeviceStorageMetrics(): Promise<
  Omit<DeviceStorageInfo, 'idbActive' | 'lastSavedAt'>
> {
  if (typeof navigator === 'undefined' || !('storage' in navigator)) {
    return {
      supportedPersist: false,
      persisted: false,
      usageBytes: null,
      quotaBytes: null,
    };
  }

  let persisted = false;
  const supportedPersist = typeof navigator.storage.persist === 'function';

  try {
    if (typeof navigator.storage.persisted === 'function') {
      persisted = await navigator.storage.persisted();
    }
  } catch {
    persisted = false;
  }

  let usageBytes: number | null = null;
  let quotaBytes: number | null = null;
  try {
    if (typeof navigator.storage.estimate === 'function') {
      const est = await navigator.storage.estimate();
      if (typeof est.usage === 'number') usageBytes = est.usage;
      if (typeof est.quota === 'number') quotaBytes = est.quota;
    }
  } catch {
    // Ignore estimate failure on restricted browsers
  }

  return {
    supportedPersist,
    persisted,
    usageBytes,
    quotaBytes,
  };
}

export async function requestPersistentDeviceStorage(): Promise<boolean> {
  if (
    typeof navigator === 'undefined' ||
    !('storage' in navigator) ||
    typeof navigator.storage.persist !== 'function'
  ) {
    return false;
  }
  try {
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}
