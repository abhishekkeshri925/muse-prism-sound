import { useEffect, useState } from "react";

export type UserProfile = {
  name: string | null;
  photo: string | null;
  createdAt: string;
  lastGreetingIndex: number;
};

const KEY = "resonance.user";

const listeners = new Set<() => void>();

function read(): UserProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    return {
      name: parsed.name ?? null,
      photo: parsed.photo ?? null,
      createdAt: parsed.createdAt ?? new Date().toISOString(),
      lastGreetingIndex:
        typeof parsed.lastGreetingIndex === "number" ? parsed.lastGreetingIndex : -1,
    };
  } catch {
    return null;
  }
}

function write(profile: UserProfile) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(KEY, JSON.stringify(profile));
  } catch {
    /* quota exceeded — ignore */
  }
  listeners.forEach((l) => l());
}

export function getProfile(): UserProfile | null {
  return read();
}

export function hasProfile(): boolean {
  if (typeof window === "undefined") return true;
  return localStorage.getItem(KEY) !== null;
}

export function setProfile(partial: Partial<UserProfile>): UserProfile {
  const current =
    read() ?? {
      name: null,
      photo: null,
      createdAt: new Date().toISOString(),
      lastGreetingIndex: -1,
    };
  const next: UserProfile = { ...current, ...partial };
  write(next);
  return next;
}

export function useProfile(): UserProfile | null {
  const [profile, setLocal] = useState<UserProfile | null>(() => read());
  useEffect(() => {
    const fn = () => setLocal(read());
    listeners.add(fn);
    // also listen to cross-tab changes
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) fn();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(fn);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  return profile;
}