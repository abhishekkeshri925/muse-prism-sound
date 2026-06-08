import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Loader2, Pause, Play, SkipBack, SkipForward, X } from "lucide-react";
import { usePlayer } from "@/lib/player-context";
import { useLyrics, useLyricAutoScroll } from "@/hooks/use-lyrics";
import { cn } from "@/lib/utils";

type Props = {
  open: boolean;
  onClose: () => void;
};

type Stage = "idle" | "backdrop" | "art-center" | "art-left" | "ready" | "exiting";

function fmt(t: number) {
  if (!isFinite(t) || isNaN(t)) return "0:00";
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${s < 10 ? "0" : ""}${s}`;
}

type FullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
  msRequestFullscreen?: () => Promise<void> | void;
};
type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null;
  msFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
  msExitFullscreen?: () => Promise<void> | void;
};

function getFsElement(): Element | null {
  if (typeof document === "undefined") return null;
  const d = document as FullscreenDocument;
  return (
    document.fullscreenElement ??
    d.webkitFullscreenElement ??
    d.msFullscreenElement ??
    null
  );
}

async function requestImmersive() {
  if (typeof document === "undefined") return;
  const el = document.documentElement as FullscreenElement;
  try {
    if (el.requestFullscreen) {
      await el.requestFullscreen({ navigationUI: "hide" } as FullscreenOptions);
    } else if (el.webkitRequestFullscreen) {
      await el.webkitRequestFullscreen();
    } else if (el.msRequestFullscreen) {
      await el.msRequestFullscreen();
    }
  } catch {
    /* iOS Safari etc. — overlay still covers viewport */
  }
  // Best-effort orientation lock for Android — silently ignored elsewhere.
  try {
    const orientation = (screen as Screen & {
      orientation?: ScreenOrientation & { lock?: (o: string) => Promise<void> };
    }).orientation;
    if (orientation?.lock) {
      await orientation.lock("landscape").catch(() => undefined);
    }
  } catch {
    /* ignore */
  }
}

async function exitImmersive() {
  if (typeof document === "undefined") return;
  const d = document as FullscreenDocument;
  try {
    if (getFsElement()) {
      if (document.exitFullscreen) await document.exitFullscreen();
      else if (d.webkitExitFullscreen) await d.webkitExitFullscreen();
      else if (d.msExitFullscreen) await d.msExitFullscreen();
    }
  } catch {
    /* ignore */
  }
  try {
    const orientation = (screen as Screen & {
      orientation?: ScreenOrientation & { unlock?: () => void };
    }).orientation;
    orientation?.unlock?.();
  } catch {
    /* ignore */
  }
}

export function FullScreenLyrics({ open, onClose }: Props) {
  const {
    currentSong,
    currentTime,
    duration,
    coverUrl,
    seek,
    isPlaying,
    togglePlay,
    next,
    prev,
  } = usePlayer();
  const { loading, plain, source, syncedLines, activeIdx } = useLyrics(
    currentSong,
    currentTime,
  );
  const { scrollContainerRef, lineRefs } = useLyricAutoScroll(activeIdx);

  const [mounted, setMounted] = useState(false);
  const [stage, setStage] = useState<Stage>("idle");
  const [controlsVisible, setControlsVisible] = useState(false);
  const [hoverPct, setHoverPct] = useState<number | null>(null);
  const [draggingPct, setDraggingPct] = useState<number | null>(null);
  const [forceRotate, setForceRotate] = useState(false);
  const [vp, setVp] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const seekBarRef = useRef<HTMLDivElement | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Mount portal target only on client
  useEffect(() => {
    setMounted(true);
  }, []);

  // Track viewport + decide if we need to CSS-rotate to force horizontal
  // layout on mobile devices where orientation.lock() isn't honored.
  useEffect(() => {
    if (!open) return;
    const update = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      setVp({ w, h });
      const isPortrait = h > w;
      const isMobile = Math.min(w, h) < 640;
      setForceRotate(isPortrait && isMobile);
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
    };
  }, [open]);

  // Drive enter/exit choreography
  useEffect(() => {
    if (open) {
      void requestImmersive();
      setStage("backdrop");
      const t1 = setTimeout(() => setStage("art-center"), 60);
      // Hold ~200ms after art reaches center, then slide to left
      const t2 = setTimeout(() => setStage("art-left"), 60 + 400 + 200);
      // Lyrics enter ~250ms after art begins moving
      const t3 = setTimeout(() => setStage("ready"), 60 + 400 + 200 + 250);
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
        clearTimeout(t3);
      };
    }
    setStage("idle");
    return undefined;
  }, [open]);

  // Sync overlay state when user exits browser fullscreen via F11/swipe.
  useEffect(() => {
    if (!open) return;
    const handler = () => {
      if (!getFsElement()) {
        // User exited fullscreen externally — close the overlay too.
        handleClose();
      }
    };
    document.addEventListener("fullscreenchange", handler);
    document.addEventListener("webkitfullscreenchange", handler as EventListener);
    return () => {
      document.removeEventListener("fullscreenchange", handler);
      document.removeEventListener("webkitfullscreenchange", handler as EventListener);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Esc to close
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Lock body scroll while open
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const handleClose = () => {
    // Reverse: lyrics fade out → art moves back to center → backdrop fades
    setStage("exiting");
    void exitImmersive();
    setTimeout(() => {
      onClose();
    }, 520);
  };

  // Auto-hide controls on inactivity
  const showControls = () => {
    setControlsVisible(true);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => {
      setControlsVisible(false);
      setHoverPct(null);
    }, 2400);
  };

  useEffect(() => {
    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, []);

  const pctFromEvent = (clientX: number): number => {
    const el = seekBarRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const p = (clientX - rect.left) / rect.width;
    return Math.max(0, Math.min(1, p));
  };

  const onSeekPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!duration) return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    const p = pctFromEvent(e.clientX);
    setDraggingPct(p);
  };
  const onSeekPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = pctFromEvent(e.clientX);
    setHoverPct(p);
    if (draggingPct !== null) setDraggingPct(p);
  };
  const onSeekPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingPct !== null && duration) {
      seek(draggingPct * duration);
    }
    setDraggingPct(null);
    try {
      (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      /* noop */
    }
  };

  if (!mounted || (!open && stage === "idle")) return null;

  const cover = currentSong ? coverUrl(currentSong.coverArt ?? currentSong.id, 800) : null;

  const exiting: boolean = stage === "exiting";
  const showBackdrop = stage !== "idle" && !exiting;
  const showArt =
    (stage === "art-center" || stage === "art-left" || stage === "ready") && !exiting;
  const artAtLeft = stage === "art-left" || stage === "ready";
  const showLyrics = stage === "ready" && !exiting;

  const easeExpo = "cubic-bezier(0.22, 1, 0.36, 1)";

  const livePct =
    draggingPct !== null
      ? draggingPct
      : duration > 0
        ? Math.min(1, currentTime / duration)
        : 0;
  const displayTime = draggingPct !== null ? draggingPct * duration : currentTime;

  const node = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Full screen lyrics"
      className={cn(
        "fixed inset-0 z-[100] flex items-stretch justify-center motion-reduce:transition-opacity",
      )}
      style={{
        opacity: showBackdrop && stage !== "exiting" ? 1 : 0,
        transition: "opacity 300ms ease-out",
        pointerEvents: open || stage !== "idle" ? "auto" : "none",
      }}
      onMouseMove={showControls}
      onMouseEnter={showControls}
      onTouchStart={showControls}
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-background/95 backdrop-blur-2xl"
        aria-hidden
      />
      <div
        className="absolute inset-0 opacity-70"
        aria-hidden
        style={{
          background:
            "radial-gradient(circle at 25% 30%, color-mix(in oklab, var(--primary) 30%, transparent) 0%, transparent 55%), radial-gradient(circle at 80% 80%, color-mix(in oklab, var(--primary) 18%, transparent) 0%, transparent 60%)",
        }}
      />

      {/* Close button */}
      <button
        onClick={handleClose}
        aria-label="Close full screen"
        className="absolute right-4 top-4 z-[60] rounded-full border border-border/60 bg-surface/60 p-2 text-muted-foreground backdrop-blur-md transition hover:bg-surface hover:text-foreground sm:right-6 sm:top-6"
      >
        <X className="h-5 w-5" />
      </button>

      {/* Content layout — when forceRotate, rotate the inner container 90deg
          so the user holds the phone in portrait but sees a horizontal layout. */}
      <div
        className="absolute left-1/2 top-1/2 z-10 flex min-h-0 items-stretch justify-center overflow-hidden"
        style={
          forceRotate
            ? {
                width: `${vp.h}px`,
                height: `${vp.w}px`,
                transform: "translate(-50%, -50%) rotate(90deg)",
                transformOrigin: "center center",
              }
            : {
                width: "100%",
                height: "100%",
                transform: "translate(-50%, -50%)",
              }
        }
      >
      <div className="relative mx-auto flex h-full min-h-0 w-full max-w-[1400px] flex-row items-stretch justify-center gap-4 overflow-hidden px-4 pb-24 pt-12 sm:gap-12 sm:px-8 sm:pb-40 sm:pt-20">
        {/* Album art */}
        <div
          className={cn(
            "flex shrink-0 items-center justify-center md:self-center",
            "motion-reduce:transition-opacity",
          )}
          style={{
            transform: showArt
              ? "translate3d(0, 0, 0) scale(1)"
              : "translate3d(0, 0, 0) scale(0.85)",
            opacity: showArt ? 1 : 0,
            transition: `opacity 400ms ease-out, transform 600ms ${easeExpo}`,
            order: artAtLeft ? -1 : 0,
          }}
        >
          <div
            className="relative aspect-square w-[min(60vw,260px)] overflow-hidden rounded-3xl sm:w-[min(50vw,360px)] md:w-[min(40vw,460px)]"
            style={{
              boxShadow:
                "0 30px 80px -20px color-mix(in oklab, var(--primary) 50%, transparent), 0 10px 30px -10px rgba(0,0,0,0.5)",
            }}
          >
            {cover ? (
              <img
                src={cover}
                alt={currentSong?.title ?? "Album art"}
                className="h-full w-full object-cover"
                draggable={false}
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-surface text-muted-foreground">
                ♪
              </div>
            )}
          </div>
        </div>

        {/* Lyrics column */}
        <div
          className="flex min-h-0 w-full max-w-4xl flex-1 flex-col"
          style={{
            opacity: showLyrics ? 1 : 0,
            transform: showLyrics
              ? "translate3d(0,0,0) scale(1)"
              : "translate3d(0,12px,0) scale(0.96)",
            transition: `opacity 500ms ${easeExpo}, transform 500ms ${easeExpo}`,
          }}
        >
          {currentSong && (
            <div className="mb-4 px-1 sm:mb-6">
              <div className="text-[10px] font-semibold uppercase tracking-widest text-primary sm:text-xs">
                Now playing
              </div>
              <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl md:text-4xl">
                {currentSong.title}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground sm:text-base">
                {currentSong.artist}
              </p>
              {source && (plain || syncedLines.length > 0) && (
                <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-border bg-surface/60 px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground sm:text-[11px]">
                  <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                  via{" "}
                  {source === "lrclib"
                    ? "lrclib.net"
                    : source === "netease"
                      ? "NetEase"
                      : "Lyrics.ovh"}
                </div>
              )}
            </div>
          )}

          <div
            ref={scrollContainerRef}
            className="lyrics-scroll min-h-0 flex-1 overflow-y-auto scroll-smooth pr-2"
          >
            {loading ? (
              <div className="flex h-40 items-center text-muted-foreground">
                <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Searching lyrics…
              </div>
            ) : syncedLines.length > 0 ? (
              <div className="space-y-4 pb-20 sm:space-y-5">
                {syncedLines.map((line, i) => {
                  const isActive = i === activeIdx;
                  const isPast = i < activeIdx;
                  const distance = Math.abs(i - activeIdx);
                  const blur =
                    isActive || activeIdx < 0 ? 0 : Math.min(distance * 0.6, 3);
                  return (
                    <p
                      key={i}
                      ref={(el) => {
                        lineRefs.current[i] = el;
                      }}
                      role="button"
                      tabIndex={0}
                      onClick={() => seek(line.time)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          seek(line.time);
                        }
                      }}
                      style={{
                        filter: blur ? `blur(${blur}px)` : undefined,
                        transform: isActive ? "scale(1.04)" : "scale(1)",
                        transformOrigin: "left center",
                      }}
                      className={cn(
                        "cursor-pointer font-display text-xl font-bold leading-snug transition-all duration-700 ease-out hover:text-primary/90 focus:outline-none focus-visible:text-primary sm:text-2xl md:text-3xl",
                        isActive
                          ? "text-primary"
                          : isPast
                            ? "text-foreground/25"
                            : "text-foreground/55",
                      )}
                    >
                      {line.text || "♪"}
                    </p>
                  );
                })}
              </div>
            ) : plain ? (
              <pre className="whitespace-pre-wrap pb-20 font-sans text-base leading-relaxed text-foreground/80 sm:text-lg">
                {plain}
              </pre>
            ) : (
              <div className="rounded-2xl border border-border bg-surface/60 p-6 text-center text-muted-foreground sm:p-8">
                <div className="font-display text-lg font-semibold text-foreground">
                  No lyrics found for this track.
                </div>
                <p className="mt-2 text-sm leading-relaxed">
                  We searched lrclib.net, NetEase, and Lyrics.ovh but couldn't find a match.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
      </div>

      {/* YouTube-style hover controls bar */}
      <div
        className="pointer-events-none absolute z-30 px-4 pb-4 sm:px-8 sm:pb-8"
        style={{
          opacity: controlsVisible && stage === "ready" ? 1 : 0,
          ...(forceRotate
            ? {
                left: "50%",
                top: "50%",
                width: `${vp.h}px`,
                transform: `translate(-50%, calc(-50% + ${vp.w / 2 - 80}px)) rotate(90deg)`,
                transformOrigin: "center center",
              }
            : {
                left: 0,
                right: 0,
                bottom: 0,
                transform:
                  controlsVisible && stage === "ready"
                    ? "translateY(0)"
                    : "translateY(12px)",
              }),
          transition: `opacity 320ms ease-out, transform 420ms ${easeExpo}`,
        }}
      >
        <div
          className="pointer-events-auto mx-auto flex w-full max-w-3xl flex-col gap-2 rounded-2xl border border-border/60 bg-background/70 px-4 py-3 backdrop-blur-xl sm:px-5"
          style={{ boxShadow: "var(--shadow-dock)" }}
        >
          {/* Seek bar */}
          <div className="flex items-center gap-3">
            <span className="w-12 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
              {fmt(displayTime)}
            </span>
            <div
              ref={seekBarRef}
              role="slider"
              aria-label="Seek"
              aria-valuemin={0}
              aria-valuemax={duration || 0}
              aria-valuenow={displayTime}
              tabIndex={0}
              className="group relative h-6 flex-1 cursor-pointer touch-none select-none"
              onPointerDown={onSeekPointerDown}
              onPointerMove={onSeekPointerMove}
              onPointerUp={onSeekPointerUp}
              onPointerLeave={() => setHoverPct(null)}
            >
              {/* Track */}
              <div className="absolute left-0 right-0 top-1/2 h-1 -translate-y-1/2 overflow-hidden rounded-full bg-foreground/15 transition-all duration-200 group-hover:h-1.5">
                {/* Hover preview fill */}
                {hoverPct !== null && (
                  <div
                    className="absolute inset-y-0 left-0 bg-foreground/25"
                    style={{ width: `${hoverPct * 100}%` }}
                  />
                )}
                {/* Played fill */}
                <div
                  className="absolute inset-y-0 left-0 bg-primary"
                  style={{ width: `${livePct * 100}%` }}
                />
              </div>
              {/* Hover time tooltip */}
              {hoverPct !== null && duration > 0 && (
                <div
                  className="pointer-events-none absolute -top-9 -translate-x-1/2 rounded-md bg-foreground px-2 py-1 text-[11px] font-medium tabular-nums text-background shadow-lg"
                  style={{
                    left: `${hoverPct * 100}%`,
                    opacity: 1,
                    transition: "opacity 200ms ease-out",
                  }}
                >
                  {fmt(hoverPct * duration)}
                </div>
              )}
              {/* Thumb */}
              <div
                className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary opacity-0 shadow-md transition-opacity duration-200 group-hover:opacity-100"
                style={{ left: `${livePct * 100}%` }}
              />
            </div>
            <span className="w-12 shrink-0 text-left text-xs tabular-nums text-muted-foreground">
              {fmt(duration)}
            </span>
          </div>

          {/* Transport controls */}
          <div className="flex items-center justify-center gap-6 pt-1">
            <button
              onClick={prev}
              aria-label="Previous"
              className="text-foreground/70 transition hover:scale-110 hover:text-foreground"
            >
              <SkipBack className="h-5 w-5 fill-current" />
            </button>
            <button
              onClick={togglePlay}
              aria-label={isPlaying ? "Pause" : "Play"}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-foreground text-background transition hover:scale-105"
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
              className="text-foreground/70 transition hover:scale-110 hover:text-foreground"
            >
              <SkipForward className="h-5 w-5 fill-current" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(node, document.body);
}