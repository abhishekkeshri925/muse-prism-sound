import { Library, Maximize2, Mic2, Music2, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { usePlayer } from "@/lib/player-context";
import { cn } from "@/lib/utils";

type SidebarProps = {
  collapsed: boolean;
  onToggle: () => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
  onOpenFullscreen: () => void;
};

export function Sidebar({
  collapsed,
  onToggle,
  mobileOpen,
  onMobileClose,
  onOpenFullscreen,
}: SidebarProps) {
  const { view, setView, songs, currentSong } = usePlayer();

  const items = [
    { id: "library" as const, icon: Library, label: "Library", count: songs.length },
    { id: "lyrics" as const, icon: Mic2, label: "Lyrics" },
  ];

  const handleNav = (id: "library" | "lyrics") => {
    setView(id);
    onMobileClose();
  };

  const handleFullscreen = () => {
    if (!currentSong) return;
    onOpenFullscreen();
    onMobileClose();
  };

  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm sm:hidden"
          onClick={onMobileClose}
          aria-hidden
        />
      )}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex h-full flex-col border-r border-border bg-surface/80 backdrop-blur-xl transition-all duration-300 ease-out",
          // Desktop width
          "sm:static sm:translate-x-0",
          collapsed ? "sm:w-[60px]" : "sm:w-[200px]",
          // Mobile slide
          "w-[240px]",
          mobileOpen ? "translate-x-0" : "-translate-x-full sm:translate-x-0",
        )}
      >
        {/* Header / brand */}
        <div
          className={cn(
            "flex items-center gap-3 px-4 pb-2 pt-5",
            collapsed && "sm:justify-center sm:px-2",
          )}
        >
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
            style={{
              background:
                "linear-gradient(135deg, var(--primary), oklch(var(--accent-l) var(--accent-c) calc(var(--accent-h) + 40)))",
            }}
          >
            <Music2 className="h-5 w-5 text-primary-foreground" />
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <div className="truncate font-display text-base font-bold tracking-tight">
                Resonance
              </div>
              <div className="truncate text-[10px] uppercase tracking-widest text-muted-foreground">
                Your library
              </div>
            </div>
          )}
          {/* Mobile close */}
          <button
            onClick={onMobileClose}
            className="ml-auto rounded-lg p-1.5 text-muted-foreground hover:bg-white/5 hover:text-foreground sm:hidden"
            aria-label="Close menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Nav */}
        <nav className={cn("mt-4 flex flex-col gap-1", collapsed ? "sm:px-2" : "px-2")}>
          {items.map((it) => {
            const Icon = it.icon;
            const active = view === it.id;
            return (
              <button
                key={it.id}
                onClick={() => handleNav(it.id)}
                title={collapsed ? it.label : undefined}
                className={cn(
                  "group flex items-center rounded-xl text-left text-sm font-medium transition-all",
                  collapsed
                    ? "sm:justify-center sm:px-0 sm:py-2.5 px-3 py-2.5"
                    : "justify-between px-3 py-2.5",
                  active
                    ? "bg-primary/15 text-primary"
                    : "text-muted-foreground hover:bg-white/5 hover:text-foreground",
                )}
              >
                <span className={cn("flex items-center gap-3", collapsed && "sm:gap-0")}>
                  <Icon className="h-[18px] w-[18px] shrink-0" />
                  {!collapsed && <span className="truncate">{it.label}</span>}
                </span>
                {!collapsed && it.count !== undefined && (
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

          {/* Full screen */}
          <button
            onClick={handleFullscreen}
            disabled={!currentSong}
            title={
              collapsed
                ? currentSong
                  ? "Full screen"
                  : "Play a song first"
                : currentSong
                  ? undefined
                  : "Play a song first"
            }
            className={cn(
              "group flex items-center rounded-xl text-left text-sm font-medium transition-all",
              collapsed
                ? "sm:justify-center sm:px-0 sm:py-2.5 px-3 py-2.5"
                : "px-3 py-2.5",
              currentSong
                ? "text-muted-foreground hover:bg-white/5 hover:text-foreground"
                : "cursor-not-allowed text-muted-foreground/40",
            )}
          >
            <span className={cn("flex items-center gap-3", collapsed && "sm:gap-0")}>
              <Maximize2 className="h-[18px] w-[18px] shrink-0" />
              {!collapsed && <span className="truncate">Full screen</span>}
            </span>
          </button>
        </nav>

        {/* Now-playing card */}
        {!collapsed && currentSong && (
          <div className="mt-auto p-3">
            <div className="rounded-2xl bg-surface-elevated/70 p-3 text-xs text-muted-foreground">
              <div className="mb-1 text-[10px] uppercase tracking-widest opacity-60">
                Now playing
              </div>
              <div className="truncate font-semibold text-foreground">{currentSong.title}</div>
              <div className="truncate">{currentSong.artist}</div>
            </div>
          </div>
        )}

        {/* Desktop collapse toggle */}
        <div
          className={cn(
            "hidden border-t border-border/60 p-2 sm:block",
            !currentSong && "mt-auto",
          )}
        >
          <button
            onClick={onToggle}
            className={cn(
              "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-muted-foreground transition hover:bg-white/5 hover:text-foreground",
              collapsed && "justify-center px-0",
            )}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <>
                <PanelLeftClose className="h-4 w-4" />
                <span>Collapse</span>
              </>
            )}
          </button>
        </div>
      </aside>
    </>
  );
}
