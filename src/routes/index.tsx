import { createFileRoute } from "@tanstack/react-router";
import { PlayerProvider, usePlayer } from "@/lib/player-context";
import { useDynamicAccent } from "@/lib/use-dynamic-accent";
import { Sidebar } from "@/components/Sidebar";
import { LibraryView } from "@/components/LibraryView";
import { LyricsView } from "@/components/LyricsView";
import { SettingsView } from "@/components/SettingsView";
import { PlayerDock } from "@/components/PlayerDock";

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
        content:
          "A beautiful self-hosted music player with dynamic themes and synced lyrics.",
      },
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
  // Drive the global accent color from the current track's cover art
  useDynamicAccent(currentSong ? coverUrl(currentSong.coverArt ?? currentSong.id, 200) : null);

  return (
    <div className="ambient-bg flex h-screen w-screen overflow-hidden bg-background text-foreground">
      <Sidebar />
      <main className="relative flex-1 overflow-hidden">
        {view === "library" && <LibraryView />}
        {view === "lyrics" && <LyricsView />}
        {view === "settings" && <SettingsView />}
      </main>
      <PlayerDock />
    </div>
  );
}
