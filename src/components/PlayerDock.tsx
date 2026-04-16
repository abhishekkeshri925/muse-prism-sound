import { useEffect, useRef, useState } from "react";
import { Pause, Play, SkipBack, SkipForward, Volume2, VolumeX, Volume1 } from "lucide-react";
import { usePlayer } from "@/lib/player-context";

function fmt(t: number) {
  if (!isFinite(t) || isNaN(t)) return "0:00";
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${s < 10 ? "0" : ""}${s}`;
}

export function PlayerDock() {
  const {
    currentSong,
    isPlaying,
    togglePlay,
    next,
    prev,
    seek,
    currentTime,
    duration,
    volume,
    setVolume,
    audioRef,
    coverUrl,
  } = usePlayer();

  const [localTime, setLocalTime] = useState(currentTime);
  const draggingRef = useRef(false);

  useEffect(() => {
    if (!draggingRef.current) setLocalTime(currentTime);
  }, [currentTime]);

  if (!currentSong) return null;

  const cover = coverUrl(currentSong.coverArt ?? currentSong.id, 200);
  const progressPct = duration > 0 ? (localTime / duration) * 100 : 0;

  const VolIcon = volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center px-4 pb-5"
      style={{
        background:
          "linear-gradient(to top, oklch(0.08 0.01 270 / 0.85), oklch(0.08 0.01 270 / 0))",
        paddingTop: "60px",
      }}
    >
      <div
        className="pointer-events-auto flex w-full max-w-5xl items-center gap-4 rounded-3xl border border-border bg-surface/90 px-4 py-3 backdrop-blur-2xl"
        style={{ boxShadow: "var(--shadow-dock)" }}
      >
        {/* Track info */}
        <div className="flex min-w-0 flex-1 items-center gap-3 sm:w-72 sm:flex-none">
          {cover && (
            <img
              src={cover}
              alt=""
              className="h-12 w-12 shrink-0 rounded-lg object-cover"
              style={{ boxShadow: "0 4px 12px oklch(0 0 0 / 0.4)" }}
            />
          )}
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold">{currentSong.title}</div>
            <div className="truncate text-xs text-muted-foreground">{currentSong.artist}</div>
          </div>
        </div>

        {/* Controls + progress */}
        <div className="flex flex-1 flex-col items-center gap-1.5">
          <div className="flex items-center gap-5">
            <button
              onClick={prev}
              aria-label="Previous"
              className="text-foreground/70 transition hover:text-foreground"
            >
              <SkipBack className="h-5 w-5 fill-current" />
            </button>
            <button
              onClick={togglePlay}
              aria-label={isPlaying ? "Pause" : "Play"}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-foreground text-background transition hover:scale-105"
            >
              {isPlaying ? (
                <Pause className="h-5 w-5 fill-current" />
              ) : (
                <Play className="ml-0.5 h-5 w-5 fill-current" />
              )}
            </button>
            <button
              onClick={next}
              aria-label="Next"
              className="text-foreground/70 transition hover:text-foreground"
            >
              <SkipForward className="h-5 w-5 fill-current" />
            </button>
          </div>

          <div className="flex w-full max-w-md items-center gap-2">
            <span className="w-10 text-right text-[10px] tabular-nums text-muted-foreground">
              {fmt(localTime)}
            </span>
            <input
              type="range"
              min={0}
              max={duration || 0}
              step={0.1}
              value={localTime}
              onChange={(e) => {
                draggingRef.current = true;
                setLocalTime(parseFloat(e.target.value));
              }}
              onMouseUp={(e) => {
                seek(parseFloat((e.target as HTMLInputElement).value));
                draggingRef.current = false;
              }}
              onTouchEnd={(e) => {
                seek(parseFloat((e.target as HTMLInputElement).value));
                draggingRef.current = false;
              }}
              className="player-slider flex-1"
              style={{ ["--progress" as string]: `${progressPct}%` }}
            />
            <span className="w-10 text-[10px] tabular-nums text-muted-foreground">
              {fmt(duration)}
            </span>
          </div>
        </div>

        {/* Volume */}
        <div className="hidden w-44 items-center gap-2 sm:flex">
          <button
            onClick={() => setVolume(volume === 0 ? 0.6 : 0)}
            className="text-muted-foreground transition hover:text-foreground"
            aria-label="Toggle mute"
          >
            <VolIcon className="h-4 w-4" />
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={volume}
            onChange={(e) => setVolume(parseFloat(e.target.value))}
            className="player-slider flex-1"
            style={{ ["--progress" as string]: `${volume * 100}%` }}
          />
        </div>

        <audio
          ref={audioRef}
          onTimeUpdate={(e) => {
            const a = e.currentTarget;
            if (!draggingRef.current) setLocalTime(a.currentTime);
          }}
          onLoadedMetadata={(e) => {
            const a = e.currentTarget;
            // Trigger duration update via a custom event chain — usePlayer reads from element
            // We intentionally don't expose setters; rely on parent's effects.
            a.dispatchEvent(new Event("durationchange"));
          }}
          onDurationChange={(e) => {
            // Update duration in the global store via a hacky bridge — see PlayerHost below.
            const a = e.currentTarget;
            a.dataset.duration = String(a.duration ?? 0);
            a.dispatchEvent(new CustomEvent("duration:update", { detail: a.duration }));
          }}
        />
      </div>
    </div>
  );
}
