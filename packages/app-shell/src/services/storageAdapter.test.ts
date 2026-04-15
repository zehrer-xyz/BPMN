import { describe, expect, it, vi } from 'vitest';
import { createStorageAdapter } from './storageAdapter';

describe('storageAdapter', () => {
  it('stores and restores recovery data when localStorage is available', () => {
    const data = new Map<string, string>();
    const storageMock = {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => {
        data.set(key, value);
      },
      removeItem: (key: string) => {
        data.delete(key);
      },
    } as Storage;

    vi.spyOn(window, 'localStorage', 'get').mockReturnValue(storageMock);

    const adapter = createStorageAdapter();

    expect(adapter.isAvailable()).toBe(true);

    adapter.saveRecovery({
      version: 1,
      kind: 'bpmn-fork-editor',
      name: 'Recovered',
      bpmnXml: '<xml />',
      updatedAt: '2026-04-15T00:00:00.000Z',
    });

    expect(adapter.loadRecovery()).toMatchObject({
      name: 'Recovered',
      bpmnXml: '<xml />',
    });

    adapter.clearRecovery();
    expect(adapter.loadRecovery()).toBeNull();
  });

  it('degrades safely when localStorage access throws', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });

    const adapter = createStorageAdapter();

    expect(adapter.isAvailable()).toBe(false);
    expect(adapter.loadRecovery()).toBeNull();
    expect(() => adapter.clearRecovery()).not.toThrow();
  });
});
