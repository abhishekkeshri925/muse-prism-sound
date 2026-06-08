import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Menu, Music2 } from "lucide-react";
import { PlayerProvider, usePlayer } from "@/lib/player-context";
import { Sidebar } from "@/components/Sidebar";
import { LibraryView } from "@/components/LibraryView";
import { LyricsView } from "@/components/LyricsView";
import { PlaylistView } from "@/components/PlaylistView";
import { DailySuggestions } from "@/components/DailySuggestions";
import { PlayerDock } from "@/components/PlayerDock";
import { FullScreenLyrics } from "@/components/FullScreenLyrics";
import { WelcomeModal } from "@/components/WelcomeModal";
import { AuthModal } from "@/components/AuthModal";
import { AuthProvider, useAuth } from "@/lib/auth-context";
import { ThemeProvider } from "@/lib/theme-context";
import { hasProfile } from "@/lib/user-profile";
import {
  hasGuestPlaylists,
  importGuestPlaylists,
  setActivePlaylistOwner,
} from "@/lib/playlists";
import { toast } from "sonner";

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
    <AuthProvider>
      <ThemeProvider>
        <PlayerProvider>
          <App />
        </PlayerProvider>
      </ThemeProvider>
    </AuthProvider>
  ),
});

function App() {
  const { view } = usePlayer();
  const { user } = useAuth();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authTab, setAuthTab] = useState<"signin" | "signup">("signin");
  const lastUidRef = useRef<string | null>(null);

  useEffect(() => {
    if (!hasProfile()) setWelcomeOpen(true);
  }, []);

  // Keep playlist storage namespace in sync with auth state, and offer to import
  // any guest-created playlists the first time someone signs in.
  useEffect(() => {
    const uid = user?.uid ?? null;
    setActivePlaylistOwner(uid);
    if (uid && lastUidRef.current !== uid && hasGuestPlaylists()) {
      const id = toast("Import your guest playlists?", {
        description: "Move playlists you created before signing in into your account.",
        duration: 10000,
        action: {
          label: "Import",
          onClick: () => {
            const n = importGuestPlaylists(uid);
            toast.success(`Imported ${n} playlist${n === 1 ? "" : "s"}.`);
          },
        },
      });
      // Suppress duplicate toasts within the same session
      void id;
    }
    lastUidRef.current = uid;
  }, [user]);

  const openAuth = (tab: "signin" | "signup" = "signin") => {
    setAuthTab(tab);
    setAuthOpen(true);
  };

  return (
    <div className="ambient-bg flex h-[100dvh] w-screen overflow-hidden bg-background text-foreground">
      <Sidebar
        collapsed={collapsed}
        onToggle={() => setCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
        onOpenFullscreen={() => setFullscreen(true)}
        onOpenAuth={openAuth}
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
          {view === "playlist" && <PlaylistView />}
          {view === "daily" && <DailySuggestions />}
        </div>
      </main>

      <PlayerDock />

      <FullScreenLyrics open={fullscreen} onClose={() => setFullscreen(false)} />

      <WelcomeModal
        open={welcomeOpen}
        mode="first-visit"
        onClose={() => setWelcomeOpen(false)}
      />

      <AuthModal open={authOpen} initialTab={authTab} onClose={() => setAuthOpen(false)} />
    </div>
  );
}
