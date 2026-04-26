import { useMemo, useRef, useState } from "react";
import { GripVertical, ListMusic, MoreHorizontal, Music, Pencil, Play, Trash2 } from "lucide-react";
import { usePlayer } from "@/lib/player-context";
import {
  deletePlaylist,
  renamePlaylist,
  reorderPlaylist,
  usePlaylist,
} from "@/lib/playlists";
import { AddToPlaylistMenu } from "@/components/AddToPlaylistMenu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

function fmtDuration(secs: number) {
  if (!secs || !isFinite(secs)) return "0 min";
  const totalMin = Math.floor(secs / 60);
  if (totalMin < 60) return `${totalMin} min`;
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${h} hr ${m} min`;
}

export function PlaylistView() {
  const {
    songs,
    coverUrl,
    currentSong,
    currentPlaylistId,
    setCurrentPlaylistId,
    setView,
    playPlaylist,
  } = usePlayer();
  const playlist = usePlaylist(currentPlaylistId);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(playlist?.name ?? "");
  const dragFromRef = useRef<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const songsById = useMemo(() => new Map(songs.map((s) => [s.id, s])), [songs]);
  const resolvedSongs = useMemo(
    () =>
      (playlist?.songIds ?? [])
        .map((id) => songsById.get(id))
        .filter((s): s is NonNullable<typeof s> => Boolean(s)),
    [playlist?.songIds, songsById],
  );

  if (!playlist) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center text-muted-foreground">
        <ListMusic className="h-10 w-10 opacity-50" />
        <div>This playlist doesn't exist anymore.</div>
        <Button variant="outline" onClick={() => setView("library")}>
          Back to library
        </Button>
      </div>
    );
  }

  const totalSeconds = resolvedSongs.reduce((acc, s) => acc + (s.duration ?? 0), 0);
  const cover4 = resolvedSongs.slice(0, 4).map((s) => coverUrl(s.coverArt ?? s.id, 200));

  const startEdit = () => {
    setNameDraft(playlist.name);
    setEditingName(true);
  };
  const commitEdit = () => {
    const t = nameDraft.trim();
    if (t && t !== playlist.name) renamePlaylist(playlist.id, t);
    setEditingName(false);
  };
  const cancelEdit = () => {
    setEditingName(false);
    setNameDraft(playlist.name);
  };

  const handleDelete = () => {
    if (!confirm(`Delete playlist "${playlist.name}"? This cannot be undone.`)) return;
    const id = playlist.id;
    setCurrentPlaylistId(null);
    setView("library");
    deletePlaylist(id);
  };

  const handlePlay = () => {
    if (resolvedSongs.length === 0) return;
    playPlaylist(playlist.id);
  };

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <header className="flex flex-wrap items-end gap-5 px-4 pb-5 pt-6 sm:px-6 md:px-10 md:pb-8 md:pt-10">
        <PlaylistCover covers={cover4} />
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold uppercase tracking-widest text-primary">
            Playlist
          </div>
          {editingName ? (
            <Input
              autoFocus
              value={nameDraft}
              maxLength={40}
              onChange={(e) => setNameDraft(e.target.value)}
              onBlur={commitEdit}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitEdit();
                else if (e.key === "Escape") cancelEdit();
              }}
              className="h-12 rounded-xl border-border bg-background/60 font-display text-3xl font-bold tracking-tight sm:text-4xl"
            />
          ) : (
            <h1
              className="cursor-pointer truncate font-display text-3xl font-bold tracking-tight sm:text-4xl md:text-5xl"
              onClick={startEdit}
              title="Rename playlist"
            >
              {playlist.name}
            </h1>
          )}
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            {resolvedSongs.length} {resolvedSongs.length === 1 ? "song" : "songs"}
            {totalSeconds > 0 && <> · {fmtDuration(totalSeconds)}</>}
          </p>

          <div className="mt-4 flex items-center gap-2">
            <Button
              onClick={handlePlay}
              disabled={resolvedSongs.length === 0}
              className="h-11 gap-2 rounded-full px-6"
            >
              <Play className="h-4 w-4 fill-current" />
              Play
            </Button>
            <button
              onClick={startEdit}
              className="rounded-full p-2 text-muted-foreground hover:bg-white/5 hover:text-foreground"
              title="Rename"
              aria-label="Rename playlist"
            >
              <Pencil className="h-4 w-4" />
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  className="rounded-full p-2 text-muted-foreground hover:bg-white/5 hover:text-foreground"
                  aria-label="Playlist menu"
                >
                  <MoreHorizontal className="h-5 w-5" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={startEdit} className="gap-2">
                  <Pencil className="h-4 w-4" />
                  Rename
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={handleDelete}
                  className="gap-2 text-destructive focus:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                  Delete playlist
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {/* List */}
      <div className="flex-1 overflow-y-auto scrollbar-thin px-2 pb-40 sm:px-4 md:px-6 md:pb-32">
        {resolvedSongs.length === 0 ? (
          <div className="mx-auto mt-16 max-w-md rounded-2xl border border-dashed border-border bg-surface/40 p-8 text-center text-sm text-muted-foreground">
            <ListMusic className="mx-auto mb-3 h-10 w-10 opacity-50" />
            Your playlist is empty — add songs from your library using the ⋯ menu.
          </div>
        ) : (
          <ol className="divide-y divide-border/50">
            {resolvedSongs.map((song, idx) => {
              const active = currentSong?.id === song.id;
              const cover = coverUrl(song.coverArt ?? song.id, 100);
              const overTop = dragOverIndex === idx;
              return (
                <li
                  key={song.id}
                  draggable
                  onDragStart={(e) => {
                    dragFromRef.current = idx;
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", String(idx));
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    setDragOverIndex(idx);
                  }}
                  onDragLeave={() => setDragOverIndex((v) => (v === idx ? null : v))}
                  onDrop={(e) => {
                    e.preventDefault();
                    const from = dragFromRef.current;
                    setDragOverIndex(null);
                    dragFromRef.current = null;
                    if (from === null || from === idx) return;
                    reorderPlaylist(playlist.id, from, idx);
                  }}
                  onDragEnd={() => {
                    dragFromRef.current = null;
                    setDragOverIndex(null);
                  }}
                  className={
                    "group relative flex items-center gap-3 rounded-xl px-2 py-2 transition " +
                    (active ? "bg-primary/10" : "hover:bg-white/5") +
                    (overTop ? " ring-1 ring-primary/60" : "")
                  }
                >
                  <button
                    aria-label="Drag to reorder"
                    className="cursor-grab text-muted-foreground/50 opacity-0 transition group-hover:opacity-100"
                  >
                    <GripVertical className="h-4 w-4" />
                  </button>
                  <div
                    className="relative h-11 w-11 shrink-0 cursor-pointer overflow-hidden rounded-md bg-surface-elevated"
                    onClick={() => playPlaylist(playlist.id, song.id)}
                  >
                    {cover ? (
                      <img src={cover} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                        <Music className="h-4 w-4" />
                      </div>
                    )}
                  </div>
                  <button
                    onClick={() => playPlaylist(playlist.id, song.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div
                      className={
                        "truncate text-sm font-semibold " + (active ? "text-primary" : "")
                      }
                    >
                      {song.title}
                    </div>
                    <div className="truncate text-xs text-muted-foreground">{song.artist}</div>
                  </button>
                  {song.duration ? (
                    <span className="hidden text-xs tabular-nums text-muted-foreground sm:inline">
                      {Math.floor(song.duration / 60)}:
                      {String(Math.floor(song.duration % 60)).padStart(2, "0")}
                    </span>
                  ) : null}
                  <AddToPlaylistMenu
                    songId={song.id}
                    inPlaylistId={playlist.id}
                    trigger={
                      <button
                        aria-label="Song options"
                        className="rounded-md p-1.5 text-muted-foreground opacity-0 transition hover:bg-white/10 hover:text-foreground group-hover:opacity-100"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                    }
                  />
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </div>
  );
}

function PlaylistCover({ covers }: { covers: (string | null)[] }) {
  const valid = covers.filter(Boolean) as string[];
  if (valid.length === 0) {
    return (
      <div
        className="flex h-32 w-32 shrink-0 items-center justify-center rounded-2xl text-primary-foreground sm:h-40 sm:w-40 md:h-48 md:w-48"
        style={{
          background:
            "linear-gradient(135deg, var(--primary), oklch(var(--accent-l) var(--accent-c) calc(var(--accent-h) + 60)))",
          boxShadow: "0 20px 50px -12px oklch(0 0 0 / 0.5)",
        }}
      >
        <ListMusic className="h-12 w-12 opacity-90" />
      </div>
    );
  }
  if (valid.length < 4) {
    return (
      <img
        src={valid[0]}
        alt=""
        className="h-32 w-32 shrink-0 rounded-2xl object-cover sm:h-40 sm:w-40 md:h-48 md:w-48"
        style={{ boxShadow: "0 20px 50px -12px oklch(0 0 0 / 0.5)" }}
      />
    );
  }
  return (
    <div
      className="grid h-32 w-32 shrink-0 grid-cols-2 grid-rows-2 overflow-hidden rounded-2xl sm:h-40 sm:w-40 md:h-48 md:w-48"
      style={{ boxShadow: "0 20px 50px -12px oklch(0 0 0 / 0.5)" }}
    >
      {valid.slice(0, 4).map((src, i) => (
        <img key={i} src={src} alt="" className="h-full w-full object-cover" />
      ))}
    </div>
  );
}