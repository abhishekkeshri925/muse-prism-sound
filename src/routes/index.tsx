import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Menu, Music2 } from "lucide-react";
import { PlayerProvider, usePlayer } from "@/lib/player-context";
import { useDynamicAccent } from "@/lib/use-dynamic-accent";
import { Sidebar } from "@/components/Sidebar";
import { LibraryView } from "@/components/LibraryView";
import { LyricsView } from "@/components/LyricsView";
import { PlayerDock } from "@/components/PlayerDock";
import { FullScreenLyrics } from "@/components/FullScreenLyrics";
import { WelcomeModal } from "@/components/WelcomeModal";
import { hasProfile } from "@/lib/user-profile";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Resonance — Your music, beautifully played" },
      {
        name: "description",
        content:
          "Resonance is a beautiful Spotify × Apple Music inspired player for your Subsonic / Navidrome library, with synced lyrics and a dynamic theme that adapts to album art.",
      },
      { property: "og:title", content: "Resonance — Your music, beautifully played" },
      {
        property: "og:description",
        content: "A beautiful self-hosted music player with dynamic themes and synced lyrics.",
      },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
    ],
  }),
  component: () => (
    <PlayerProvider>
      <App />
    </PlayerProvider>
  ),
});

function App() {
  const { view, currentSong, coverUrl } = usePlayer();
  useDynamicAccent(currentSong ? coverUrl(currentSong.coverArt ?? currentSong.id, 200) : null);

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [welcomeOpen, setWelcomeOpen] = useState(false);

  useEffect(() => {
    if (!hasProfile()) setWelcomeOpen(true);
  }, []);

  return (
    <div className="ambient-bg flex h-[100dvh] w-screen overflow-hidden bg-background text-foreground">
      <Sidebar
        collapsed={collapsed}
        onToggle={() => setCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
        onOpenFullscreen={() => setFullscreen(true)}
      />

      <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Mobile top bar */}
        <div className="flex items-center gap-3 border-b border-border/50 bg-surface/40 px-4 py-3 backdrop-blur-xl sm:hidden">
          <button
            onClick={() => setMobileOpen(true)}
            className="rounded-lg p-1.5 text-foreground hover:bg-white/5"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2">
            <Music2 className="h-4 w-4 text-primary" />
            <span className="font-display text-sm font-bold tracking-tight">Resonance</span>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-hidden">
          {view === "library" && <LibraryView />}
          {view === "lyrics" && <LyricsView />}
        </div>
      </main>

      <PlayerDock />

      <FullScreenLyrics open={fullscreen} onClose={() => setFullscreen(false)} />

      <WelcomeModal
        open={welcomeOpen}
        mode="first-visit"
        onClose={() => setWelcomeOpen(false)}
      />
    </div>
  );
}
