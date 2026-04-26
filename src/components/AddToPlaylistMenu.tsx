import { useState } from "react";
import { Check, ListPlus, Plus } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  addSongToPlaylist,
  createPlaylist,
  removeSongFromPlaylist,
  usePlaylists,
} from "@/lib/playlists";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Props = {
  songId: string;
  trigger: React.ReactNode;
  /** If provided, shows a "Remove from this playlist" item too. */
  inPlaylistId?: string;
  onAfterAction?: () => void;
};

export function AddToPlaylistMenu({ songId, trigger, inPlaylistId, onAfterAction }: Props) {
  const playlists = usePlaylists();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");

  const submitNew = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const pl = createPlaylist(trimmed);
    addSongToPlaylist(pl.id, songId);
    setName("");
    setCreating(false);
    onAfterAction?.();
  };

  return (
    <DropdownMenu
      onOpenChange={(o) => {
        if (!o) {
          setCreating(false);
          setName("");
        }
      }}
    >
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="text-[10px] uppercase tracking-widest text-muted-foreground">
          Song
        </DropdownMenuLabel>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger className="gap-2">
            <ListPlus className="h-4 w-4" />
            Add to playlist
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="w-56">
            {playlists.length === 0 && (
              <div className="px-2 py-3 text-xs text-muted-foreground">No playlists yet.</div>
            )}
            {playlists.map((p) => {
              const present = p.songIds.includes(songId);
              return (
                <DropdownMenuItem
                  key={p.id}
                  onSelect={(e) => {
                    e.preventDefault();
                    if (!present) addSongToPlaylist(p.id, songId);
                    onAfterAction?.();
                  }}
                  className="flex items-center justify-between gap-2"
                >
                  <span className="truncate">{p.name}</span>
                  {present ? (
                    <Check className="h-3.5 w-3.5 text-primary" />
                  ) : (
                    <span className="text-[10px] tabular-nums text-muted-foreground/60">
                      {p.songIds.length}
                    </span>
                  )}
                </DropdownMenuItem>
              );
            })}
            <DropdownMenuSeparator />
            {creating ? (
              <div className="flex items-center gap-1 p-1">
                <Input
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      submitNew();
                    } else if (e.key === "Escape") {
                      e.preventDefault();
                      setCreating(false);
                      setName("");
                    }
                  }}
                  placeholder="Playlist name"
                  className="h-8 rounded-md border-border bg-background/60 text-xs"
                  maxLength={40}
                />
              </div>
            ) : (
              <DropdownMenuItem
                onSelect={(e) => {
                  e.preventDefault();
                  setCreating(true);
                }}
                className="gap-2"
              >
                <Plus className="h-4 w-4" />
                New playlist…
              </DropdownMenuItem>
            )}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        {inPlaylistId && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={(e) => {
                e.preventDefault();
                removeSongFromPlaylist(inPlaylistId, songId);
                onAfterAction?.();
              }}
              className={cn("gap-2 text-destructive focus:text-destructive")}
            >
              Remove from playlist
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}