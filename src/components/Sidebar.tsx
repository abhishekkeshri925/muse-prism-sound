import { Library, Mic2, Settings, Music2 } from "lucide-react";
import { usePlayer } from "@/lib/player-context";
import { cn } from "@/lib/utils";

export function Sidebar() {
  const { view, setView, songs, currentSong } = usePlayer();

  const items = [
    { id: "library" as const, icon: Library, label: "Library", count: songs.length },
    { id: "lyrics" as const, icon: Mic2, label: "Lyrics" },
    { id: "settings" as const, icon: Settings, label: "Settings" },
  ];

  return (
    <aside className="flex h-full w-[260px] shrink-0 flex-col border-r border-border bg-surface/60 backdrop-blur-xl">
      <div className="flex items-center gap-3 px-6 pb-2 pt-7">
        <div
          className="flex h-10 w-10 items-center justify-center rounded-xl"
          style={{
            background:
              "linear-gradient(135deg, var(--primary), oklch(var(--accent-l) var(--accent-c) calc(var(--accent-h) + 40)))",
          }}
        >
          <Music2 className="h-5 w-5 text-primary-foreground" />
        </div>
        <div>
          <div className="font-display text-lg font-bold tracking-tight">Resonance</div>
          <div className="text-[11px] uppercase tracking-widest text-muted-foreground">
            Your library
          </div>
        </div>
      </div>

      <nav className="mt-6 flex flex-col gap-1 px-3">
        {items.map((it) => {
          const Icon = it.icon;
          const active = view === it.id;
          return (
            <button
              key={it.id}
              onClick={() => setView(it.id)}
              className={cn(
                "group flex items-center justify-between rounded-xl px-4 py-3 text-left text-sm font-medium transition-all",
                active
                  ? "bg-primary/15 text-primary"
                  : "text-muted-foreground hover:bg-white/5 hover:text-foreground",
              )}
            >
              <span className="flex items-center gap-3">
                <Icon className="h-[18px] w-[18px]" />
                {it.label}
              </span>
              {it.count !== undefined && (
                <span
                  className={cn(
                    "text-xs tabular-nums",
                    active ? "text-primary/80" : "text-muted-foreground/60",
                  )}
                >
                  {it.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="mt-auto p-4">
        {currentSong && (
          <div className="rounded-2xl bg-surface-elevated/70 p-3 text-xs text-muted-foreground">
            <div className="mb-1 text-[10px] uppercase tracking-widest opacity-60">Now playing</div>
            <div className="truncate font-semibold text-foreground">{currentSong.title}</div>
            <div className="truncate">{currentSong.artist}</div>
          </div>
        )}
      </div>
    </aside>
  );
}
