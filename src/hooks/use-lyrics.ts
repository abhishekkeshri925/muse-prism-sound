import { useEffect, useMemo, useRef, useState } from "react";
import { fetchLyrics } from "@/lib/music.functions";
import type { Song } from "@/lib/subsonic-config";

export type LyricsSource = "lrclib" | "netease" | "lyrics.ovh" | null;
export type SyncedLine = { time: number; text: string };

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

export function useLyrics(currentSong: Song | null, currentTime: number) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [plain, setPlain] = useState<string | null>(null);
  const [synced, setSynced] = useState<string | null>(null);
  const [source, setSource] = useState<LyricsSource>(null);

  useEffect(() => {
    if (!currentSong) {
      setPlain(null);
      setSynced(null);
      setError(null);
      setSource(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    setPlain(null);
    setSynced(null);
    setSource(null);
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
        setSource((res as { source?: LyricsSource }).source ?? null);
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

  return { loading, error, plain, synced, source, syncedLines, activeIdx };
}

/** Hook to auto-scroll active lyric line into upper-third of container. */
export function useLyricAutoScroll(activeIdx: number) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const lineRefs = useRef<Array<HTMLParagraphElement | null>>([]);

  useEffect(() => {
    if (activeIdx < 0) return;
    const container = scrollContainerRef.current;
    const el = lineRefs.current[activeIdx];
    if (!container || !el) return;
    const cRect = container.getBoundingClientRect();
    const eRect = el.getBoundingClientRect();
    const offsetWithin = eRect.top - cRect.top + container.scrollTop;
    const target = offsetWithin - container.clientHeight * 0.35;
    container.scrollTo({ top: target, behavior: "smooth" });
  }, [activeIdx]);

  return { scrollContainerRef, lineRefs };
}