// Shared types + storage key for the user's Subsonic/Navidrome server.
// Credentials are stored in localStorage on the client and posted to server
// functions per request — they never live in code.

export type SubsonicConfig = {
  baseUrl: string; // e.g. https://music.example.com
  username: string;
  password: string;
};

export const SUBSONIC_STORAGE_KEY = "subsonic-config-v1";

export function loadSubsonicConfig(): SubsonicConfig | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SUBSONIC_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SubsonicConfig;
    if (!parsed.baseUrl || !parsed.username || !parsed.password) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveSubsonicConfig(cfg: SubsonicConfig) {
  window.localStorage.setItem(SUBSONIC_STORAGE_KEY, JSON.stringify(cfg));
}

export function clearSubsonicConfig() {
  window.localStorage.removeItem(SUBSONIC_STORAGE_KEY);
}

export type Song = {
  id: string;
  title: string;
  artist?: string;
  album?: string;
  year?: number;
  genre?: string;
  coverArt?: string;
  duration?: number;
  suffix?: string;
  bitRate?: number;
  sampleRate?: number;
  track?: number;
};
