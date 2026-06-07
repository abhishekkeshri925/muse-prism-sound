import { useEffect, useMemo, useState } from "react";
import { MoreHorizontal, Music, RefreshCw, Sparkles, Play } from "lucide-react";
import { usePlayer } from "@/lib/player-context";
import type { Song } from "@/lib/subsonic-config";
import { AddToPlaylistMenu } from "@/components/AddToPlaylistMenu";

type Mood = {
  id: string;
  title: string;
  tagline: string;
  keywords: string[]; // genre/keywords used to bias selection
  gradient: string; // CSS gradient string
};

const MOODS: Mood[] = [
  {
    id: "chill",
    title: "Chill Currents",
    tagline: "Easy listening to set the tone.",
    keywords: ["chill", "lofi", "ambient", "downtempo", "acoustic", "soul"],
    gradient:
      "linear-gradient(135deg, oklch(0.55 0.12 230), oklch(0.72 0.16 47))",
  },
  {
    id: "energy",
    title: "High Voltage",
    tagline: "Crank it up and move.",
    keywords: ["rock", "edm", "dance", "electronic", "metal", "punk", "house"],
    gradient:
      "linear-gradient(135deg, oklch(0.72 0.18 30), oklch(0.55 0.18 350))",
  },
  {
    id: "focus",
    title: "Deep Focus",
    tagline: "A quiet hour for deep work.",
    keywords: ["instrumental", "classical", "ambient", "jazz", "piano", "lofi"],
    gradient:
      "linear-gradient(135deg, oklch(0.35 0.05 250), oklch(0.55 0.12 200))",
  },
  {
    id: "latenight",
    title: "Late Night Drive",
    tagline: "Headlights, neon, no destination.",
    keywords: ["synthwave", "r&b", "soul", "electronic", "indie", "alternative"],
    gradient:
      "linear-gradient(135deg, oklch(0.28 0.06 280), oklch(0.65 0.18 20))",
  },
  {
    id: "sunny",
    title: "Sunlit Mornings",
    tagline: "Warm, bright, ready for anything.",
    keywords: ["pop", "indie", "folk", "acoustic", "reggae", "tropical"],
    gradient:
      "linear-gradient(135deg, oklch(0.82 0.17 80), oklch(0.72 0.18 30))",
  },
  {
    id: "melancholy",
    title: "Soft Melancholy",
    tagline: "Slow songs, soft feelings.",
    keywords: ["acoustic", "ballad", "folk", "indie", "blues", "singer"],
    gradient:
      "linear-gradient(135deg, oklch(0.45 0.08 270), oklch(0.6 0.1 230))",
  },
  {
    id: "party",
    title: "House Party",
    tagline: "Pick it up. Don't stop.",
    keywords: ["dance", "hip hop", "rap", "pop", "house", "funk", "disco"],
    gradient:
      "linear-gradient(135deg, oklch(0.6 0.22 350), oklch(0.78 0.18 60))",
  },
  {
    id: "romance",
    title: "Slow Burn",
    tagline: "Tender tracks for two.",
    keywords: ["r&b", "soul", "ballad", "love", "jazz", "acoustic"],
    gradient:
      "linear-gradient(135deg, oklch(0.55 0.18 10), oklch(0.4 0.1 320))",
  },
  {
    id: "workout",
    title: "Pulse Lift",
    tagline: "Pace yourself — then push.",
    keywords: ["edm", "hip hop", "rap", "rock", "electronic", "trap"],
    gradient:
      "linear-gradient(135deg, oklch(0.7 0.2 30), oklch(0.45 0.15 0))",
  },
  {
    id: "throwback",
    title: "Time Machine",
    tagline: "Familiar faces, fresh sequence.",
    keywords: ["classic", "oldies", "retro", "80s", "90s", "70s"],
    gradient:
      "linear-gradient(135deg, oklch(0.55 0.15 60), oklch(0.45 0.1 200))",
  },
];

// Mulberry32 seeded RNG
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickMood(seed: number): Mood {
  const rand = mulberry32(seed);
  return MOODS[Math.floor(rand() * MOODS.length)];
}

function pickSongs(songs: Song[], mood: Mood, seed: number, count = 10): Song[] {
  if (songs.length === 0) return [];
  const rand = mulberry32(seed + 1);
  const matchesMood = (s: Song) => {
    const hay = `${s.genre ?? ""} ${s.album ?? ""} ${s.title ?? ""}`.toLowerCase();
    return mood.keywords.some((k) => hay.includes(k));
  };
  const preferred = songs.filter(matchesMood);
  const others = songs.filter((s) => !matchesMood(s));
  const shuffle = <T,>(arr: T[]) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const pool = [...shuffle(preferred), ...shuffle(others)];
  return pool.slice(0, Math.min(count, songs.length));
}

function dayStamp() {
  const d = new Date();
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}

export function DailySuggestions() {
  const { songs, playSong, currentSong, coverUrl } = usePlayer();

  // Refresh seed: changes on every page load. Manual refresh below bumps it.
  const [refreshTick, setRefreshTick] = useState(0);
  const [mountSeed] = useState(() => Math.floor(Math.random() * 1_000_000));

  const seed = useMemo(
    () => dayStamp() ^ mountSeed ^ (refreshTick * 9973),
    [mountSeed, refreshTick],
  );

  const mood = useMemo(() => pickMood(seed), [seed]);
  const picks = useMemo(() => pickSongs(songs, mood, seed, 10), [songs, mood, seed]);

  // Avoid SSR/CSR hydration mismatch — render on client only.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <div className="flex h-full flex-col">
      <header className="px-4 pb-4 pt-6 sm:px-6 md:px-10 md:pb-6 md:pt-10">
        <div
          className="relative overflow-hidden rounded-3xl border border-border/60 p-5 sm:p-7 md:p-9"
          style={{ backgroundImage: mood.gradient }}
        >
          <div className="absolute inset-0 bg-background/35 backdrop-blur-[2px]" />
          <div className="relative flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-primary-foreground/90 drop-shadow">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Daily Mix</span>
                <span className="opacity-60">·</span>
                <span className="opacity-90">
                  {mounted
                    ? new Date().toLocaleDateString(undefined, {
                        weekday: "long",
                        month: "short",
                        day: "numeric",
                      })
                    : ""}
                </span>
              </div>
              <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-foreground drop-shadow sm:text-4xl md:text-5xl">
                {mood.title}
              </h1>
              <p className="mt-2 max-w-xl text-sm text-foreground/85 sm:text-base">
                {mood.tagline}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                onClick={() => {
                  if (picks.length > 0) playSong(picks[0]);
                }}
                disabled={picks.length === 0}
                className="flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground shadow-lg transition hover:scale-[1.03] disabled:opacity-50 sm:text-sm"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Play mix
              </button>
              <button
                onClick={() => setRefreshTick((t) => t + 1)}
                className="flex items-center gap-2 rounded-full border border-border/60 bg-background/40 px-3 py-2 text-xs font-medium text-foreground backdrop-blur hover:bg-background/60 sm:px-4"
                title="Shuffle a new mix"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Reshuffle
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto scrollbar-thin px-4 pb-40 sm:px-6 md:px-10 md:pb-32">
        {songs.length === 0 ? (
          <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
            Load your library to see daily picks.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))] sm:gap-4 md:grid-cols-[repeat(auto-fill,minmax(180px,1fr))] md:gap-6">
            {picks.map((song, i) => {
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
                    <div className="absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-background/70 text-[10px] font-bold tabular-nums text-primary backdrop-blur">
                      {i + 1}
                    </div>
                    {active && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                        <div className="flex gap-1">
                          {[0, 1, 2].map((j) => (
                            <span
                              key={j}
                              className="block h-4 w-1 animate-pulse rounded-full bg-primary"
                              style={{ animationDelay: `${j * 0.15}s` }}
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