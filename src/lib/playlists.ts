import { useEffect, useState } from "react";

export type Playlist = {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  songIds: string[];
};

type Store = { playlists: Playlist[] };

const PREFIX = "resonance.playlists.";
const GUEST_KEY = "guest";

let activeUid: string = GUEST_KEY;
const listeners = new Set<() => void>();

function keyFor(uid: string) {
  return `${PREFIX}${uid}`;
}

function read(uid: string = activeUid): Store {
  if (typeof window === "undefined") return { playlists: [] };
  try {
    const raw = localStorage.getItem(keyFor(uid));
    if (!raw) return { playlists: [] };
    const parsed = JSON.parse(raw) as Partial<Store>;
    return { playlists: Array.isArray(parsed.playlists) ? parsed.playlists : [] };
  } catch {
    return { playlists: [] };
  }
}

function write(store: Store, uid: string = activeUid) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(keyFor(uid), JSON.stringify(store));
  } catch {
    /* ignore quota */
  }
  listeners.forEach((l) => l());
}

function nowIso() {
  return new Date().toISOString();
}

function genId() {
  return `pl_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
}

/** Switch the active playlists namespace (called on auth state change). */
export function setActivePlaylistOwner(uid: string | null) {
  const next = uid ?? GUEST_KEY;
  if (next === activeUid) return;
  activeUid = next;
  listeners.forEach((l) => l());
}

export function getPlaylists(): Playlist[] {
  return read().playlists;
}

export function getPlaylist(id: string): Playlist | null {
  return read().playlists.find((p) => p.id === id) ?? null;
}

export function createPlaylist(name: string): Playlist {
  const trimmed = name.trim() || "New playlist";
  const store = read();
  const pl: Playlist = {
    id: genId(),
    name: trimmed,
    createdAt: nowIso(),
    updatedAt: nowIso(),
    songIds: [],
  };
  write({ playlists: [pl, ...store.playlists] });
  return pl;
}

export function renamePlaylist(id: string, name: string) {
  const trimmed = name.trim();
  if (!trimmed) return;
  const store = read();
  write({
    playlists: store.playlists.map((p) =>
      p.id === id ? { ...p, name: trimmed, updatedAt: nowIso() } : p,
    ),
  });
}

export function deletePlaylist(id: string) {
  const store = read();
  write({ playlists: store.playlists.filter((p) => p.id !== id) });
}

export function addSongToPlaylist(playlistId: string, songId: string) {
  const store = read();
  write({
    playlists: store.playlists.map((p) => {
      if (p.id !== playlistId) return p;
      if (p.songIds.includes(songId)) return p;
      return { ...p, songIds: [...p.songIds, songId], updatedAt: nowIso() };
    }),
  });
}

export function removeSongFromPlaylist(playlistId: string, songId: string) {
  const store = read();
  write({
    playlists: store.playlists.map((p) =>
      p.id !== playlistId
        ? p
        : { ...p, songIds: p.songIds.filter((s) => s !== songId), updatedAt: nowIso() },
    ),
  });
}

export function reorderPlaylist(playlistId: string, fromIndex: number, toIndex: number) {
  const store = read();
  write({
    playlists: store.playlists.map((p) => {
      if (p.id !== playlistId) return p;
      const ids = [...p.songIds];
      if (fromIndex < 0 || fromIndex >= ids.length) return p;
      const clamped = Math.max(0, Math.min(ids.length - 1, toIndex));
      const [moved] = ids.splice(fromIndex, 1);
      ids.splice(clamped, 0, moved);
      return { ...p, songIds: ids, updatedAt: nowIso() };
    }),
  });
}

/** Move guest-owned playlists into the signed-in user's namespace. */
export function importGuestPlaylists(targetUid: string): number {
  if (typeof window === "undefined") return 0;
  const guest = read(GUEST_KEY);
  if (guest.playlists.length === 0) return 0;
  const target = read(targetUid);
  const merged: Store = {
    playlists: [
      ...guest.playlists.map((p) => ({ ...p, id: genId(), updatedAt: nowIso() })),
      ...target.playlists,
    ],
  };
  write(merged, targetUid);
  // Wipe guest store after import.
  try {
    localStorage.removeItem(keyFor(GUEST_KEY));
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
  return guest.playlists.length;
}

export function hasGuestPlaylists(): boolean {
  if (typeof window === "undefined") return false;
  return read(GUEST_KEY).playlists.length > 0;
}

export function usePlaylists(): Playlist[] {
  const [list, setList] = useState<Playlist[]>(() => read().playlists);
  useEffect(() => {
    const fn = () => setList(read().playlists);
    listeners.add(fn);
    const onStorage = (e: StorageEvent) => {
      if (e.key && e.key.startsWith(PREFIX)) fn();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(fn);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  return list;
}

export function usePlaylist(id: string | null): Playlist | null {
  const all = usePlaylists();
  if (!id) return null;
  return all.find((p) => p.id === id) ?? null;
}