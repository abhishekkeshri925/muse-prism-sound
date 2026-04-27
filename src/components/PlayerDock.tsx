import { useEffect, useRef, useState } from "react";
import {
  MoreHorizontal,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX,
} from "lucide-react";
import { usePlayer } from "@/lib/player-context";
import { AddToPlaylistMenu } from "@/components/AddToPlaylistMenu";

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
    onAudioTimeUpdate,
    onAudioDurationChange,
    onAudioEnded,
    coverUrl,
    streamUrl,
    shuffle,
    toggleShuffle,
    repeat,
    cycleRepeat,
  } = usePlayer();

  const [localTime, setLocalTime] = useState(currentTime);
  const draggingRef = useRef(false);

  useEffect(() => {
    if (!draggingRef.current) setLocalTime(currentTime);
  }, [currentTime]);

  // Always render the audio element so the ref stays alive even when no song.
  const src = currentSong ? streamUrl(currentSong.id) ?? undefined : undefined;

  if (!currentSong) {
    return (
      <audio
        ref={audioRef}
        src={src}
        onTimeUpdate={onAudioTimeUpdate}
        onDurationChange={onAudioDurationChange}
        onEnded={onAudioEnded}
      />
    );
  }

  const cover = coverUrl(currentSong.coverArt ?? currentSong.id, 200);
  const progressPct = duration > 0 ? (localTime / duration) * 100 : 0;
  const VolIcon = volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center px-2 pb-2 pt-12 sm:px-4 sm:pb-5 sm:pt-16"
      style={{
        background:
          "linear-gradient(to top, oklch(0.08 0.01 270 / 0.85), oklch(0.08 0.01 270 / 0))",
      }}
    >
      <div
        className="pointer-events-auto flex w-full max-w-5xl flex-col gap-2 rounded-2xl border border-border bg-surface/90 px-3 py-2.5 backdrop-blur-2xl sm:flex-row sm:items-center sm:gap-4 sm:rounded-3xl sm:px-4 sm:py-3"
        style={{ boxShadow: "var(--shadow-dock)" }}
      >
        {/* Track info */}
        <div className="flex min-w-0 shrink-0 items-center gap-3 sm:w-60 md:w-72">
          {cover && (
            <img
              src={cover}
              alt=""
              className="h-11 w-11 shrink-0 rounded-lg object-cover sm:h-12 sm:w-12"
              style={{ boxShadow: "0 4px 12px oklch(0 0 0 / 0.4)" }}
            />
          )}
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold">{currentSong.title}</div>
            <div className="truncate text-xs text-muted-foreground">{currentSong.artist}</div>
            <div className="mt-1 flex flex-wrap items-center gap-1">
              {currentSong.suffix && (
                <span className="rounded bg-accent/15 px-1 py-0.5 text-[8px] font-semibold uppercase tracking-wider text-accent sm:px-1.5 sm:text-[9px]">
                  {currentSong.suffix}
                </span>
              )}
              {currentSong.bitRate && (
                <span className="rounded bg-foreground/10 px-1 py-0.5 text-[8px] font-medium tabular-nums text-muted-foreground sm:px-1.5 sm:text-[9px]">
                  {currentSong.bitRate} kbps
                </span>
              )}
              {currentSong.sampleRate && (
                <span className="hidden rounded bg-foreground/10 px-1 py-0.5 text-[8px] font-medium tabular-nums text-muted-foreground xs:inline sm:inline sm:px-1.5 sm:text-[9px]">
                  {(currentSong.sampleRate / 1000).toFixed(1)} kHz
                </span>
              )}
              {(currentSong as any).bitDepth && (
                <span className="hidden rounded bg-foreground/10 px-1 py-0.5 text-[8px] font-medium tabular-nums text-muted-foreground sm:inline sm:px-1.5 sm:text-[9px]">
                  {(currentSong as any).bitDepth}-bit
                </span>
              )}
            </div>
          </div>
          {/* Mobile inline play button */}
          <button
            onClick={togglePlay}
            aria-label={isPlaying ? "Pause" : "Play"}
            className="ml-auto flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-foreground text-background transition hover:scale-105 sm:hidden"
          >
            {isPlaying ? (
              <Pause className="h-4 w-4 fill-current" />
            ) : (
              <Play className="ml-0.5 h-4 w-4 fill-current" />
            )}
          </button>
        </div>

        {/* Controls + progress */}
        <div className="flex flex-1 flex-col items-center gap-1.5">
          <div className="hidden items-center gap-5 sm:flex">
            <button
              onClick={toggleShuffle}
              aria-label="Shuffle"
              aria-pressed={shuffle}
              className={`transition hover:text-foreground ${shuffle ? "text-primary" : "text-foreground/60"}`}
            >
              <Shuffle className="h-4 w-4" />
            </button>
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
            <button
              onClick={cycleRepeat}
              aria-label={`Repeat: ${repeat}`}
              className={`transition hover:text-foreground ${repeat !== "off" ? "text-primary" : "text-foreground/60"}`}
            >
              {repeat === "one" ? (
                <Repeat1 className="h-4 w-4" />
              ) : (
                <Repeat className="h-4 w-4" />
              )}
            </button>
          </div>

          <div className="flex w-full items-center gap-2 sm:max-w-md">
            <span className="hidden w-10 text-right text-[10px] tabular-nums text-muted-foreground sm:inline">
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
            <span className="hidden w-10 text-[10px] tabular-nums text-muted-foreground sm:inline">
              {fmt(duration)}
            </span>
          </div>

          {/* Mobile prev/next row */}
          <div className="flex w-full items-center justify-between text-[10px] tabular-nums text-muted-foreground sm:hidden">
            <span>{fmt(localTime)}</span>
            <div className="flex items-center gap-6">
              <button
                onClick={toggleShuffle}
                aria-label="Shuffle"
                aria-pressed={shuffle}
                className={shuffle ? "text-primary" : "text-foreground/70"}
              >
                <Shuffle className="h-4 w-4" />
              </button>
              <button onClick={prev} aria-label="Previous">
                <SkipBack className="h-4 w-4 fill-current text-foreground/80" />
              </button>
              <button onClick={next} aria-label="Next">
                <SkipForward className="h-4 w-4 fill-current text-foreground/80" />
              </button>
              <button
                onClick={cycleRepeat}
                aria-label={`Repeat: ${repeat}`}
                className={repeat !== "off" ? "text-primary" : "text-foreground/70"}
              >
                {repeat === "one" ? (
                  <Repeat1 className="h-4 w-4" />
                ) : (
                  <Repeat className="h-4 w-4" />
                )}
              </button>
            </div>
            <span>{fmt(duration)}</span>
          </div>
        </div>

        {/* Volume — desktop only */}
        <div className="hidden w-44 items-center gap-2 md:flex">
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
          <AddToPlaylistMenu
            songId={currentSong.id}
            trigger={
              <button
                aria-label="More options"
                className="rounded-md p-1.5 text-muted-foreground transition hover:bg-white/10 hover:text-foreground"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
            }
          />
        </div>

        <audio
          ref={audioRef}
          src={src}
          onTimeUpdate={onAudioTimeUpdate}
          onDurationChange={onAudioDurationChange}
          onLoadedMetadata={onAudioDurationChange}
          onEnded={onAudioEnded}
        />
      </div>
    </div>
  );
}
