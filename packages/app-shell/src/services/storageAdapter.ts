import type { JsonSnapshotV1 } from '@/types/documents';

const RECOVERY_KEY = 'bpmn-fork-editor:recovery';

export interface StorageAdapter {
  isAvailable(): boolean;
  loadRecovery(): JsonSnapshotV1 | null;
  saveRecovery(snapshot: JsonSnapshotV1): void;
  clearRecovery(): void;
}

function getLocalStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }

    const probe = '__bpmn_probe__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    return null;
  }
}

export function createStorageAdapter(): StorageAdapter {
  const storage = getLocalStorage();

  return {
    isAvailable() {
      return storage !== null;
    },
    loadRecovery() {
      if (!storage) {
        return null;
      }

      const raw = storage.getItem(RECOVERY_KEY);
      if (!raw) {
        return null;
      }

      try {
        return JSON.parse(raw) as JsonSnapshotV1;
      } catch {
        return null;
      }
    },
    saveRecovery(snapshot) {
      if (!storage) {
        return;
      }

      storage.setItem(RECOVERY_KEY, JSON.stringify(snapshot));
    },
    clearRecovery() {
      if (!storage) {
        return;
      }

      storage.removeItem(RECOVERY_KEY);
    },
  };
}

