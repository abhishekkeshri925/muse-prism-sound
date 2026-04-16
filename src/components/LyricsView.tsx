import { useEffect, useMemo, useState } from "react";
import { Loader2, Mic2 } from "lucide-react";
import { usePlayer } from "@/lib/player-context";
import { fetchLyrics } from "@/lib/music.functions";

type SyncedLine = { time: number; text: string };

function parseSynced(synced: string): SyncedLine[] {
  const lines: SyncedLine[] = [];
  for (const raw of synced.split("\n")) {
    const m = raw.match(/^\[(\d+):(\d+(?:\.\d+)?)\](.*)$/);
    if (!m) continue;
    const min = parseInt(m[1], 10);
    const sec = parseFloat(m[2]);
    const text = m[3].trim();
    lines.push({ time: min * 60 + sec, text });
  }
  return lines.sort((a, b) => a.time - b.time);
}

export function LyricsView() {
  const { currentSong, currentTime } = usePlayer();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [plain, setPlain] = useState<string | null>(null);
  const [synced, setSynced] = useState<string | null>(null);

  useEffect(() => {
    if (!currentSong) {
      setPlain(null);
      setSynced(null);
      setError(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    setPlain(null);
    setSynced(null);
    fetchLyrics({
      data: {
        title: currentSong.title,
        artist: currentSong.artist,
        album: currentSong.album,
        duration: currentSong.duration,
      },
    })
      .then((res) => {
        if (cancelled) return;
        if (res.error) setError(res.error);
        setPlain(res.plain);
        setSynced(res.synced);
      })
      .catch((e) => {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : "Failed to fetch lyrics");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [currentSong?.id]);

  const syncedLines = useMemo(() => (synced ? parseSynced(synced) : []), [synced]);
  const activeIdx = useMemo(() => {
    if (!syncedLines.length) return -1;
    let i = -1;
    for (let k = 0; k < syncedLines.length; k++) {
      if (syncedLines[k].time <= currentTime) i = k;
      else break;
    }
    return i;
  }, [syncedLines, currentTime]);

  if (!currentSong) {
    return (
      <div className="flex h-full flex-col items-center justify-center text-center text-muted-foreground">
        <Mic2 className="mb-4 h-10 w-10 opacity-40" />
        <div className="font-display text-2xl font-semibold text-foreground">Nothing playing</div>
        <p className="mt-1 text-sm">Pick a song to see its lyrics here.</p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <header className="px-10 pb-6 pt-10">
        <div className="text-xs font-semibold uppercase tracking-widest text-primary">Lyrics</div>
        <h1 className="font-display text-4xl font-bold tracking-tight">{currentSong.title}</h1>
        <p className="mt-1 text-base text-muted-foreground">{currentSong.artist}</p>
      </header>

      <div className="flex-1 overflow-y-auto scrollbar-thin px-10 pb-32">
        {loading ? (
          <div className="flex h-40 items-center text-muted-foreground">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Searching lyrics…
          </div>
        ) : syncedLines.length > 0 ? (
          <div className="mx-auto max-w-2xl space-y-4">
            {syncedLines.map((line, i) => (
              <p
                key={i}
                className={`font-display text-2xl leading-snug font-semibold transition-all duration-500 ${
                  i === activeIdx
                    ? "text-primary scale-[1.02]"
                    : i < activeIdx
                      ? "text-foreground/30"
                      : "text-foreground/60"
                }`}
              >
                {line.text || "♪"}
              </p>
            ))}
          </div>
        ) : plain ? (
          <pre className="mx-auto max-w-2xl whitespace-pre-wrap font-sans text-lg leading-relaxed text-foreground/80">
            {plain}
          </pre>
        ) : (
          <div className="rounded-2xl border border-border bg-surface/60 p-8 text-center text-muted-foreground">
            {error ?? "No lyrics found for this track."}
            <div className="mt-1 text-xs opacity-70">Powered by lrclib.net</div>
          </div>
        )}
      </div>
    </div>
  );
}
