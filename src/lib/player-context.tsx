import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { Song, SubsonicConfig } from "./subsonic-config";

type View = "library" | "lyrics" | "settings";

type PlayerCtx = {
  config: SubsonicConfig | null;
  setConfig: (c: SubsonicConfig | null) => void;

  songs: Song[];
  setSongs: (s: Song[]) => void;
  loadingLibrary: boolean;
  setLoadingLibrary: (b: boolean) => void;
  libraryError: string | null;
  setLibraryError: (s: string | null) => void;

  currentSong: Song | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;

  view: View;
  setView: (v: View) => void;

  playSong: (s: Song) => void;
  togglePlay: () => void;
  next: () => void;
  prev: () => void;
  seek: (seconds: number) => void;
  setVolume: (v: number) => void;

  audioRef: React.RefObject<HTMLAudioElement | null>;

  coverUrl: (id: string | undefined, size?: number) => string | null;
  streamUrl: (id: string) => string | null;
};

const Ctx = createContext<PlayerCtx | null>(null);

export function PlayerProvider({ children }: { children: ReactNode }) {
  const [config, setConfigState] = useState<SubsonicConfig | null>(null);
  const [songs, setSongs] = useState<Song[]>([]);
  const [loadingLibrary, setLoadingLibrary] = useState(false);
  const [libraryError, setLibraryError] = useState<string | null>(null);
  const [currentSong, setCurrentSong] = useState<Song | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.8);
  const [view, setView] = useState<View>("library");

  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Hydrate config from localStorage
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("subsonic-config-v1");
      if (raw) setConfigState(JSON.parse(raw));
    } catch {
      /* noop */
    }
  }, []);

  const setConfig = (c: SubsonicConfig | null) => {
    setConfigState(c);
    if (c) window.localStorage.setItem("subsonic-config-v1", JSON.stringify(c));
    else window.localStorage.removeItem("subsonic-config-v1");
  };

  // Sync volume to element
  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  // Sync play/pause
  useEffect(() => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.play().catch(() => setIsPlaying(false));
    } else {
      audioRef.current.pause();
    }
  }, [isPlaying, currentSong]);

  const coverUrl = (id: string | undefined, size = 600): string | null => {
    if (!id || !config) return null;
    const params = new URLSearchParams({
      baseUrl: config.baseUrl,
      username: config.username,
      password: config.password,
      id,
      size: String(size),
    });
    return `/api/cover?${params.toString()}`;
  };

  const streamUrl = (id: string): string | null => {
    if (!config) return null;
    const params = new URLSearchParams({
      baseUrl: config.baseUrl,
      username: config.username,
      password: config.password,
      id,
    });
    return `/api/stream?${params.toString()}`;
  };

  const playSong = (song: Song) => {
    setCurrentSong(song);
    setIsPlaying(true);
    setCurrentTime(0);
  };

  const togglePlay = () => {
    if (!currentSong) return;
    setIsPlaying((p) => !p);
  };

  const next = () => {
    if (!currentSong || songs.length === 0) return;
    const idx = songs.findIndex((s) => s.id === currentSong.id);
    const nextSong = songs[(idx + 1) % songs.length];
    setCurrentSong(nextSong);
    setIsPlaying(true);
    setCurrentTime(0);
  };

  const prev = () => {
    if (!currentSong || songs.length === 0) return;
    if (audioRef.current && audioRef.current.currentTime > 3) {
      audioRef.current.currentTime = 0;
      return;
    }
    const idx = songs.findIndex((s) => s.id === currentSong.id);
    const prevSong = songs[(idx - 1 + songs.length) % songs.length];
    setCurrentSong(prevSong);
    setIsPlaying(true);
    setCurrentTime(0);
  };

  const seek = (sec: number) => {
    if (audioRef.current) audioRef.current.currentTime = sec;
  };

  const setVolume = (v: number) => setVolumeState(Math.max(0, Math.min(1, v)));

  const value = useMemo<PlayerCtx>(
    () => ({
      config,
      setConfig,
      songs,
      setSongs,
      loadingLibrary,
      setLoadingLibrary,
      libraryError,
      setLibraryError,
      currentSong,
      isPlaying,
      currentTime,
      duration,
      volume,
      view,
      setView,
      playSong,
      togglePlay,
      next,
      prev,
      seek,
      setVolume,
      audioRef,
      coverUrl,
      streamUrl,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      config,
      songs,
      loadingLibrary,
      libraryError,
      currentSong,
      isPlaying,
      currentTime,
      duration,
      volume,
      view,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePlayer() {
  const v = useContext(Ctx);
  if (!v) throw new Error("usePlayer must be used inside PlayerProvider");
  return v;
}
