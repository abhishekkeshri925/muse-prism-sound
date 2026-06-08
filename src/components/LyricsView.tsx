import { Loader2, Mic2 } from "lucide-react";
import { usePlayer } from "@/lib/player-context";
import { useLyrics, useLyricAutoScroll } from "@/hooks/use-lyrics";

export function LyricsView() {
  const { currentSong, currentTime, seek } = usePlayer();
  const { loading, error, plain, source, syncedLines, activeIdx } = useLyrics(
    currentSong,
    currentTime,
  );
  const { scrollContainerRef, lineRefs } = useLyricAutoScroll(activeIdx);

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
      <header className="px-4 pb-4 pt-6 sm:px-6 md:px-10 md:pb-6 md:pt-10">
        <div className="text-[10px] font-semibold uppercase tracking-widest text-primary sm:text-xs">
          Lyrics
        </div>
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl md:text-4xl">
          {currentSong.title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground sm:text-base">{currentSong.artist}</p>
        {source && (plain || syncedLines.length > 0) && (
          <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-border bg-surface/60 px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground sm:text-[11px]">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" />
            via {source === "lrclib" ? "lrclib.net" : source === "netease" ? "NetEase" : "Lyrics.ovh"}
          </div>
        )}
      </header>

      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto scrollbar-thin px-4 pb-40 sm:px-6 md:px-10 md:pb-32 scroll-smooth"
      >
        {loading ? (
          <div className="flex h-40 items-center text-muted-foreground">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Searching lyrics…
          </div>
        ) : syncedLines.length > 0 ? (
          <div className="mx-auto max-w-2xl space-y-4 sm:space-y-5">
            {syncedLines.map((line, i) => {
              const isActive = i === activeIdx;
              const isPast = i < activeIdx;
              const distance = Math.abs(i - activeIdx);
              const blur = isActive || activeIdx < 0 ? 0 : Math.min(distance * 0.6, 3);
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
                  className={`cursor-pointer font-display text-xl leading-snug font-bold transition-all duration-700 ease-out hover:text-primary/90 focus:outline-none focus-visible:text-primary sm:text-2xl md:text-3xl ${
                    isActive
                      ? "text-primary"
                      : isPast
                        ? "text-foreground/25"
                        : "text-foreground/55"
                  }`}
                >
                  {line.text || "♪"}
                </p>
              );
            })}
          </div>
        ) : plain ? (
          <pre className="mx-auto max-w-2xl whitespace-pre-wrap font-sans text-base leading-relaxed text-foreground/80 sm:text-lg">
            {plain}
          </pre>
        ) : (
          <div className="mx-auto max-w-2xl rounded-2xl border border-border bg-surface/60 p-6 text-center text-muted-foreground sm:p-8">
            <div className="font-display text-lg font-semibold text-foreground">
              {error ?? "No lyrics found for this track."}
            </div>
            <p className="mt-2 text-sm leading-relaxed">
              We searched <span className="text-foreground/80">lrclib.net</span>,{" "}
              <span className="text-foreground/80">NetEase</span>, and{" "}
              <span className="text-foreground/80">Lyrics.ovh</span> but couldn't find a match.
              You can contribute or verify on{" "}
              <a
                href={`https://lrclib.net/search/${encodeURIComponent(
                  `${currentSong.title} ${currentSong.artist ?? ""}`.trim(),
                )}`}
                target="_blank"
                rel="noreferrer"
                className="text-primary underline-offset-2 hover:underline"
              >
                lrclib.net
              </a>
              . Tracks may be missing if they're niche, brand new, or if your file's
              title/artist tags differ from what's indexed (e.g. <em>"feat."</em>,
              remaster, or remix suffixes).
            </p>
            <p className="mt-3 text-xs opacity-70">
              Tip: cleaning up the track's metadata tags or contributing the lyrics on
              lrclib.net usually fixes it.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
