import { useEffect } from "react";
import { Loader2, Music, RefreshCw } from "lucide-react";
import { usePlayer } from "@/lib/player-context";
import { fetchLibrary } from "@/lib/music.functions";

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
    setView,
  } = usePlayer();

  const load = async () => {
    if (!config) return;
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

  // Auto-load once when config exists and library is empty
  useEffect(() => {
    if (config && songs.length === 0 && !loadingLibrary && !libraryError) {
      void load();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config]);

  if (!config) {
    return (
      <div className="flex h-full flex-col items-center justify-center px-6 text-center">
        <div className="mb-4 rounded-full bg-primary/15 p-5">
          <Music className="h-10 w-10 text-primary" />
        </div>
        <h2 className="font-display text-3xl font-bold">Connect your music server</h2>
        <p className="mt-2 max-w-md text-muted-foreground">
          Resonance plays music from your Subsonic / Navidrome server. Add your server URL to get
          started.
        </p>
        <button
          onClick={() => setView("settings")}
          className="mt-6 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
        >
          Go to Settings
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-end justify-between px-10 pb-6 pt-10">
        <div>
          <div className="text-xs font-semibold uppercase tracking-widest text-primary">
            Your collection
          </div>
          <h1 className="font-display text-5xl font-bold tracking-tight">Library</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {songs.length} {songs.length === 1 ? "song" : "songs"}
          </p>
        </div>
        <button
          onClick={load}
          disabled={loadingLibrary}
          className="flex items-center gap-2 rounded-full border border-border bg-white/5 px-4 py-2 text-xs font-medium hover:bg-white/10 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loadingLibrary ? "animate-spin" : ""}`} />
          {loadingLibrary ? "Loading…" : "Refresh"}
        </button>
      </header>

      <div className="flex-1 overflow-y-auto scrollbar-thin px-10 pb-32">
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
          <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-6">
            {songs.map((song) => {
              const active = currentSong?.id === song.id;
              const cover = coverUrl(song.coverArt ?? song.id, 400);
              return (
                <button
                  key={song.id}
                  onClick={() => playSong(song)}
                  className="group flex flex-col text-left transition-transform hover:-translate-y-1"
                >
                  <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-surface-elevated shadow-[0_10px_30px_-10px_rgba(0,0,0,0.6)]">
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
                  </div>
                  <div className="mt-3 truncate text-sm font-semibold">{song.title}</div>
                  <div className="truncate text-xs text-muted-foreground">{song.artist}</div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
