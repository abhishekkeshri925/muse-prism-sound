import { useEffect, useMemo, useState, useRef } from "react";
import { ArrowDown, ArrowUp, ChevronDown, Loader2, MoreHorizontal, Music, RefreshCw } from "lucide-react";
import { usePlayer } from "@/lib/player-context";
import type { SortKey } from "@/lib/player-context";
import { fetchLibrary } from "@/lib/music.functions";
import { useProfile } from "@/lib/user-profile";
import { getGreeting } from "@/lib/greetings";
import { AddToPlaylistMenu } from "@/components/AddToPlaylistMenu";

export function LibraryView() {
  const {
    config,
    songs,
    setSongs,
    loadingLibrary,
    setLoadingLibrary,
    libraryError,
    setLibraryError,
    playSong,
    currentSong,
    coverUrl,
  } = usePlayer();
  const { sortKey, sortDir, setSort } = usePlayer();
  const [sortOpen, setSortOpen] = useState(false);
  const sortRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (sortRef.current && !sortRef.current.contains(e.target as Node)) {
        setSortOpen(false);
      }
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);
  const profile = useProfile();
  // Compute the greeting once per mount; rotates on every page launch.
  const greeting = useMemo(
    () => getGreeting(profile?.name ?? null, profile?.lastGreetingIndex ?? -1),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const sortedSongs = useMemo(() => {
    const arr = [...songs];
    if (sortKey === "added") {
      return sortDir === "asc" ? arr : arr.reverse();
    }
    const cmp = (a: typeof arr[0], b: typeof arr[0]) => {
      const get = (s: typeof a) => {
        switch (sortKey) {
          case "title": return (s.title ?? "").toLowerCase();
          case "artist": return (s.artist ?? "").toLowerCase();
          case "album": return (s.album ?? "").toLowerCase();
          case "year": return s.year ?? 0;
          case "duration": return s.duration ?? 0;
          default: return "";
        }
      };
      const va = get(a), vb = get(b);
      if (va < vb) return -1;
      if (va > vb) return 1;
      return 0;
    };
    arr.sort(cmp);
    if (sortDir === "desc") arr.reverse();
    return arr;
  }, [songs, sortKey, sortDir]);

  const SORT_OPTIONS: { key: SortKey; label: string }[] = [
    { key: "added", label: "Recently added" },
    { key: "title", label: "Title" },
    { key: "artist", label: "Artist" },
    { key: "album", label: "Album" },
    { key: "year", label: "Year" },
    { key: "duration", label: "Duration" },
  ];
  const currentSortLabel =
    SORT_OPTIONS.find((o) => o.key === sortKey)?.label ?? "Sort";

  const load = async () => {
    setLoadingLibrary(true);
    setLibraryError(null);
    try {
      const res = await fetchLibrary({ data: config });
      if (res.error) {
        setLibraryError(res.error);
        setSongs([]);
      } else {
        setSongs(res.songs);
      }
    } catch (e) {
      setLibraryError(e instanceof Error ? e.message : "Failed to load library");
    } finally {
      setLoadingLibrary(false);
    }
  };

  // Auto-load once on mount
  useEffect(() => {
    if (songs.length === 0 && !loadingLibrary && !libraryError) {
      void load();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-end justify-between gap-4 px-4 pb-4 pt-6 sm:px-6 md:px-10 md:pb-6 md:pt-10">
        <div className="min-w-0">
          <div className="animate-fade-in truncate text-xs font-semibold uppercase tracking-widest text-primary sm:text-sm">
            {greeting}
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl">
            Library
          </h1>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            {songs.length} {songs.length === 1 ? "song" : "songs"}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <div ref={sortRef} className="relative">
            <button
              onClick={() => setSortOpen((p) => !p)}
              className="flex items-center gap-2 rounded-full border border-border bg-white/5 px-3 py-1.5 text-xs font-medium hover:bg-white/10 sm:px-4 sm:py-2"
              aria-haspopup="menu"
              aria-expanded={sortOpen}
            >
              <span className="text-muted-foreground">Sort:</span>
              <span>{currentSortLabel}</span>
              {sortDir === "asc" ? (
                <ArrowUp className="h-3.5 w-3.5" />
              ) : (
                <ArrowDown className="h-3.5 w-3.5" />
              )}
              <ChevronDown className="h-3.5 w-3.5 opacity-60" />
            </button>
            {sortOpen && (
              <div
                role="menu"
                className="absolute right-0 z-30 mt-2 w-52 overflow-hidden rounded-xl border border-border bg-popover/95 p-1 shadow-xl backdrop-blur-xl"
              >
                {SORT_OPTIONS.map((o) => {
                  const active = o.key === sortKey;
                  return (
                    <button
                      key={o.key}
                      onClick={() => {
                        setSort(o.key);
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition hover:bg-white/10 ${
                        active ? "text-primary" : "text-foreground"
                      }`}
                    >
                      <span>{o.label}</span>
                      {active &&
                        (sortDir === "asc" ? (
                          <ArrowUp className="h-3.5 w-3.5" />
                        ) : (
                          <ArrowDown className="h-3.5 w-3.5" />
                        ))}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <button
            onClick={load}
            disabled={loadingLibrary}
            className="flex items-center gap-2 rounded-full border border-border bg-white/5 px-3 py-1.5 text-xs font-medium hover:bg-white/10 disabled:opacity-50 sm:px-4 sm:py-2"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingLibrary ? "animate-spin" : ""}`} />
            {loadingLibrary ? "Loading…" : "Refresh"}
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto scrollbar-thin px-4 pb-40 sm:px-6 md:px-10 md:pb-32">
        {libraryError && (
          <div className="mb-6 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
            {libraryError}
          </div>
        )}

        {loadingLibrary && songs.length === 0 ? (
          <div className="flex h-64 items-center justify-center text-muted-foreground">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading your music…
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))] sm:gap-4 md:grid-cols-[repeat(auto-fill,minmax(180px,1fr))] md:gap-6">
            {sortedSongs.map((song) => {
              const active = currentSong?.id === song.id;
              const cover = coverUrl(song.coverArt ?? song.id, 400);
              return (
                <div
                  key={song.id}
                  className="group relative flex flex-col text-left transition-transform hover:-translate-y-1"
                >
                  <button
                    onClick={() => playSong(song)}
                    className="relative aspect-square w-full overflow-hidden rounded-2xl bg-surface-elevated text-left shadow-[0_10px_30px_-10px_rgba(0,0,0,0.6)]"
                  >
                    {cover ? (
                      <img
                        src={cover}
                        alt={song.title}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                        <Music className="h-10 w-10" />
                      </div>
                    )}
                    {active && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                        <div className="flex gap-1">
                          {[0, 1, 2].map((i) => (
                            <span
                              key={i}
                              className="block h-4 w-1 animate-pulse rounded-full bg-primary"
                              style={{ animationDelay: `${i * 0.15}s` }}
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </button>
                  <button
                    onClick={() => playSong(song)}
                    className="mt-3 truncate text-left text-sm font-semibold"
                  >
                    {song.title}
                  </button>
                  <div className="truncate text-xs text-muted-foreground">{song.artist}</div>
                  <div className="absolute right-2 top-2 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
                    <AddToPlaylistMenu
                      songId={song.id}
                      trigger={
                        <button
                          aria-label="Song options"
                          className="flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur transition hover:bg-black/80"
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </button>
                      }
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
