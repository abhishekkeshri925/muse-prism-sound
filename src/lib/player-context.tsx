import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { SUBSONIC_CONFIG, type Song, type SubsonicConfig } from "./subsonic-config";
import { getPlaylist } from "./playlists";

type View = "library" | "lyrics" | "playlist" | "daily";

export type SortKey =
  | "title"
  | "artist"
  | "album"
  | "year"
  | "duration"
  | "added";
export type SortDir = "asc" | "desc";
export type RepeatMode = "off" | "all" | "one";

type PlayerCtx = {
  config: SubsonicConfig;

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
  currentPlaylistId: string | null;
  setCurrentPlaylistId: (id: string | null) => void;

  sortKey: SortKey;
  sortDir: SortDir;
  setSort: (k: SortKey, d?: SortDir) => void;
  shuffle: boolean;
  toggleShuffle: () => void;
  repeat: RepeatMode;
  cycleRepeat: () => void;

  playSong: (s: Song) => void;
  playPlaylist: (playlistId: string, startSongId?: string) => void;
  togglePlay: () => void;
  next: () => void;
  prev: () => void;
  seek: (seconds: number) => void;
  setVolume: (v: number) => void;

  audioRef: React.RefObject<HTMLAudioElement | null>;
  onAudioTimeUpdate: () => void;
  onAudioDurationChange: () => void;
  onAudioEnded: () => void;

  coverUrl: (id: string | undefined, size?: number) => string | null;
  streamUrl: (id: string) => string | null;
};

const Ctx = createContext<PlayerCtx | null>(null);

export function PlayerProvider({ children }: { children: ReactNode }) {
  const config = SUBSONIC_CONFIG;
  const [songs, setSongs] = useState<Song[]>([]);
  const [loadingLibrary, setLoadingLibrary] = useState(false);
  const [libraryError, setLibraryError] = useState<string | null>(null);
  const [currentSong, setCurrentSong] = useState<Song | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.8);
  const [view, setView] = useState<View>("library");
  const [currentPlaylistId, setCurrentPlaylistId] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>("added");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>("off");
  const shuffleRef = useRef(shuffle);
  const repeatRef = useRef(repeat);
  useEffect(() => {
    shuffleRef.current = shuffle;
  }, [shuffle]);
  useEffect(() => {
    repeatRef.current = repeat;
  }, [repeat]);

  const setSort = (k: SortKey, d?: SortDir) => {
    setSortKey(k);
    if (d) setSortDir(d);
    else if (k === sortKey) setSortDir((p) => (p === "asc" ? "desc" : "asc"));
    else setSortDir("asc");
  };
  const toggleShuffle = () => setShuffle((p) => !p);
  const cycleRepeat = () =>
    setRepeat((p) => (p === "off" ? "all" : p === "all" ? "one" : "off"));

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const songsRef = useRef(songs);
  const currentSongRef = useRef(currentSong);
  const queueSourceRef = useRef<"library" | "playlist">("library");
  // Active queue: playlist songs when playing a playlist, full library otherwise.
  const queueRef = useRef<Song[]>(songs);
  useEffect(() => {
    songsRef.current = songs;
    // If no playlist is the active queue, mirror library into the queue.
    if (queueSourceRef.current === "library") {
      queueRef.current = songs;
    }
  }, [songs]);
  useEffect(() => {
    currentSongRef.current = currentSong;
  }, [currentSong]);

  // Sync volume to element
  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  // Sync play/pause + load new src
  useEffect(() => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.play().catch(() => setIsPlaying(false));
    } else {
      audioRef.current.pause();
    }
  }, [isPlaying, currentSong]);

  const coverUrl = (id: string | undefined, size = 600): string | null => {
    if (!id) return null;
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
    const params = new URLSearchParams({
      baseUrl: config.baseUrl,
      username: config.username,
      password: config.password,
      id,
    });
    return `/api/stream?${params.toString()}`;
  };

  const playSong = (song: Song) => {
    queueSourceRef.current = "library";
    queueRef.current = songsRef.current;
    setCurrentSong(song);
    setIsPlaying(true);
    setCurrentTime(0);
    setDuration(0);
  };

  const playPlaylist = (playlistId: string, startSongId?: string) => {
    const pl = getPlaylist(playlistId);
    if (!pl) return;
    const byId = new Map(songsRef.current.map((s) => [s.id, s]));
    const resolved = pl.songIds
      .map((id) => byId.get(id))
      .filter((s): s is Song => Boolean(s));
    if (resolved.length === 0) return;
    queueSourceRef.current = "playlist";
    queueRef.current = resolved;
    setCurrentPlaylistId(playlistId);
    const start =
      (startSongId && resolved.find((s) => s.id === startSongId)) || resolved[0];
    setCurrentSong(start);
    setIsPlaying(true);
    setCurrentTime(0);
    setDuration(0);
  };

  const togglePlay = () => {
    if (!currentSong) return;
    setIsPlaying((p) => !p);
  };

  const next = () => {
    const list = queueRef.current.length ? queueRef.current : songsRef.current;
    const cs = currentSongRef.current;
    if (!cs || list.length === 0) return;
    let nextSong: Song;
    if (shuffleRef.current && list.length > 1) {
      let r = cs;
      while (r.id === cs.id) r = list[Math.floor(Math.random() * list.length)];
      nextSong = r;
    } else {
      const idx = list.findIndex((s) => s.id === cs.id);
      nextSong = list[(idx + 1) % list.length];
    }
    setCurrentSong(nextSong);
    setIsPlaying(true);
    setCurrentTime(0);
    setDuration(0);
  };

  const prev = () => {
    const list = queueRef.current.length ? queueRef.current : songsRef.current;
    const cs = currentSongRef.current;
    if (!cs || list.length === 0) return;
    if (audioRef.current && audioRef.current.currentTime > 3) {
      audioRef.current.currentTime = 0;
      return;
    }
    const idx = list.findIndex((s) => s.id === cs.id);
    const prevSong = list[(idx - 1 + list.length) % list.length];
    setCurrentSong(prevSong);
    setIsPlaying(true);
    setCurrentTime(0);
    setDuration(0);
  };

  const seek = (sec: number) => {
    if (audioRef.current) {
      audioRef.current.currentTime = sec;
      setCurrentTime(sec);
    }
  };

  const setVolume = (v: number) => setVolumeState(Math.max(0, Math.min(1, v)));

  const onAudioTimeUpdate = () => {
    if (audioRef.current) setCurrentTime(audioRef.current.currentTime);
  };
  const onAudioDurationChange = () => {
    if (audioRef.current && isFinite(audioRef.current.duration)) {
      setDuration(audioRef.current.duration);
    }
  };
  const onAudioEnded = () => {
    if (repeatRef.current === "one" && audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => setIsPlaying(false));
      return;
    }
    const list = queueRef.current.length ? queueRef.current : songsRef.current;
    const cs = currentSongRef.current;
    if (cs && list.length > 0 && repeatRef.current === "off" && !shuffleRef.current) {
      const idx = list.findIndex((s) => s.id === cs.id);
      if (idx === list.length - 1) {
        setIsPlaying(false);
        return;
      }
    }
    next();
  };

  const value = useMemo<PlayerCtx>(
    () => ({
      config,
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
      currentPlaylistId,
      setCurrentPlaylistId,
      playSong,
      playPlaylist,
      togglePlay,
      next,
      prev,
      seek,
      setVolume,
      sortKey,
      sortDir,
      setSort,
      shuffle,
      toggleShuffle,
      repeat,
      cycleRepeat,
      audioRef,
      onAudioTimeUpdate,
      onAudioDurationChange,
      onAudioEnded,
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
      currentPlaylistId,
      sortKey,
      sortDir,
      shuffle,
      repeat,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePlayer() {
  const v = useContext(Ctx);
  if (!v) throw new Error("usePlayer must be used inside PlayerProvider");
  return v;
}
