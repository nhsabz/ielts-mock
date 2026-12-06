import { describe, expect, it } from "vitest";
import { backupKey, clearBackup, readBackup, writeBackup } from "@/lib/attempts/backup";

function memoryStorage() {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
}

const ID = "6f1c2b9e-5d1a-4c55-9e0a-0c3c8a7d9f10";

describe("attempt backup", () => {
  it("round-trips answers and state", () => {
    const store = memoryStorage();
    const backup = { answers: { "1": "TRUE", task1: "My essay" }, state: { flags: [3], notes: "check para B" } };
    expect(writeBackup(ID, backup, store)).toBe(true);
    expect(readBackup(ID, store)).toEqual(backup);
  });

  it("ignores missing, broken or invalid copies", () => {
    const store = memoryStorage();
    expect(readBackup(ID, store)).toBeNull();
    store.setItem(backupKey(ID), "{not json");
    expect(readBackup(ID, store)).toBeNull();
    store.setItem(backupKey(ID), JSON.stringify({ answers: { "99": "x" }, state: {} }));
    expect(readBackup(ID, store)).toBeNull();
  });

  it("clears the copy after submit", () => {
    const store = memoryStorage();
    writeBackup(ID, { answers: {}, state: {} }, store);
    clearBackup(ID, store);
    expect(store.items.size).toBe(0);
  });

  it("reports a refused write instead of throwing", () => {
    const full = {
      getItem: () => null,
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
      removeItem: () => {},
    };
    expect(writeBackup(ID, { answers: {}, state: {} }, full)).toBe(false);
    expect(writeBackup(ID, { answers: {}, state: {} }, null)).toBe(false);
  });
});
