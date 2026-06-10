import { useRef, useState } from "react";
import {
  Camera,
  Library,
  ListMusic,
  LogIn,
  LogOut,
  Maximize2,
  Mic2,
  MoreHorizontal,
  Monitor,
  Moon,
  Music,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  Sparkles,
  Sun,
  Trash2,
  X,
} from "lucide-react";
import { usePlayer } from "@/lib/player-context";
import { useTheme } from "@/lib/theme-context";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useProfile, setProfile } from "@/lib/user-profile";
import { WelcomeModal } from "@/components/WelcomeModal";
import { useAuth } from "@/lib/auth-context";
import {
  createPlaylist,
  deletePlaylist,
  renamePlaylist,
  usePlaylists,
} from "@/lib/playlists";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

async function fileToResizedDataURL(
  file: File,
  maxSize = 256,
  quality = 0.8,
): Promise<string> {
  const dataUrl: string = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error("Could not load image"));
    i.src = dataUrl;
  });
  const ratio = Math.min(1, maxSize / Math.max(img.width, img.height));
  const w = Math.round(img.width * ratio);
  const h = Math.round(img.height * ratio);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return dataUrl;
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL("image/jpeg", quality);
}

type SidebarProps = {
  collapsed: boolean;
  onToggle: () => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
  onOpenFullscreen: () => void;
  onOpenAuth: (tab?: "signin" | "signup") => void;
};

export function Sidebar({
  collapsed,
  onToggle,
  mobileOpen,
  onMobileClose,
  onOpenFullscreen,
  onOpenAuth,
}: SidebarProps) {
  const {
    view,
    setView,
    songs,
    currentSong,
    currentPlaylistId,
    setCurrentPlaylistId,
  } = usePlayer();
  const profile = useProfile();
  const { user, signOutUser } = useAuth();
  const playlists = usePlaylists();
  const { mode: themeMode, cycle: cycleTheme } = useTheme();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [editingName, setEditingName] = useState(false);
  const [creatingPlaylist, setCreatingPlaylist] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");

  // Signed-in users: prefer Firebase identity, fall back to local profile.
  const displayName =
    (user?.displayName && user.displayName.trim()) ||
    user?.email?.split("@")[0] ||
    profile?.name?.trim() ||
    null;
  const photoURL = user?.photoURL || profile?.photo || null;
  const initial = displayName ? displayName.charAt(0).toUpperCase() : null;

  const onAvatarClick = () => {
    if (user) return; // signed-in: photo comes from provider
    fileInputRef.current?.click();
  };

  const onPhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const resized = await fileToResizedDataURL(file);
      setProfile({ photo: resized });
    } catch {
      /* ignore */
    }
  };

  const items = [
    { id: "library" as const, icon: Library, label: "Library", count: songs.length },
    { id: "daily" as const, icon: Sparkles, label: "Daily Mix" },
    { id: "lyrics" as const, icon: Mic2, label: "Lyrics" },
  ];

  const handleNav = (id: "library" | "lyrics" | "daily") => {
    setView(id);
    setCurrentPlaylistId(null);
    onMobileClose();
  };

  const handleFullscreen = () => {
    if (!currentSong) return;
    onOpenFullscreen();
    onMobileClose();
  };

  const openPlaylist = (id: string) => {
    setCurrentPlaylistId(id);
    setView("playlist");
    onMobileClose();
  };

  const submitNewPlaylist = () => {
    const name = newPlaylistName.trim();
    if (!name) {
      setCreatingPlaylist(false);
      return;
    }
    const pl = createPlaylist(name);
    setNewPlaylistName("");
    setCreatingPlaylist(false);
    openPlaylist(pl.id);
  };

  const startRename = (id: string, current: string) => {
    setRenamingId(id);
    setRenameDraft(current);
  };
  const commitRename = () => {
    if (!renamingId) return;
    const t = renameDraft.trim();
    if (t) renamePlaylist(renamingId, t);
    setRenamingId(null);
    setRenameDraft("");
  };

  const handleDeletePlaylist = (id: string) => {
    const pl = playlists.find((p) => p.id === id);
    if (!pl) return;
    if (!confirm(`Delete playlist "${pl.name}"?`)) return;
    if (currentPlaylistId === id) {
      setCurrentPlaylistId(null);
      setView("library");
    }
    deletePlaylist(id);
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
          collapsed ? "sm:w-[60px]" : "sm:w-[220px]",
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
          <button
            type="button"
            onClick={onAvatarClick}
            className="group relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl outline-none ring-offset-background transition focus-visible:ring-2 focus-visible:ring-primary"
            aria-label={user ? "Profile photo" : "Change profile photo"}
            title={user ? displayName ?? "Profile" : "Change profile photo"}
          >
            <Avatar className="h-14 w-14 rounded-2xl">
              {photoURL ? (
                <AvatarImage
                  src={photoURL}
                  alt={displayName ?? "Profile"}
                  className="rounded-2xl object-cover"
                />
              ) : null}
              <AvatarFallback
                className="rounded-2xl text-lg font-semibold text-primary-foreground"
                style={{
                  background:
                    "linear-gradient(135deg, var(--primary), oklch(var(--accent-l) var(--accent-c) calc(var(--accent-h) + 40)))",
                }}
              >
                {initial ?? <Camera className="h-6 w-6" />}
              </AvatarFallback>
            </Avatar>
            {!user && (
              <span className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-2xl bg-black/55 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100">
                <Camera className="h-5 w-5 text-white" />
              </span>
            )}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={onPhotoChange}
          />
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <div className="truncate font-display text-xl font-bold tracking-tight">
                  {displayName ?? "Welcome"}
                </div>
                {user ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        className="shrink-0 rounded-md p-1 text-muted-foreground/70 transition hover:bg-white/5 hover:text-foreground"
                        title="Account"
                        aria-label="Account menu"
                      >
                        <MoreHorizontal className="h-3.5 w-3.5" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <div className="px-2 py-1.5 text-[10px] uppercase tracking-widest text-muted-foreground">
                        Signed in
                      </div>
                      <div className="truncate px-2 pb-1.5 text-xs text-foreground">
                        {user.email}
                      </div>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onSelect={() => signOutUser().catch(() => undefined)}
                        className="gap-2"
                      >
                        <LogOut className="h-4 w-4" />
                        Sign out
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : (
                  <button
                    type="button"
                    onClick={() => setEditingName(true)}
                    className="shrink-0 rounded-md p-1 text-muted-foreground/70 transition hover:bg-white/5 hover:text-foreground"
                    title="Edit name"
                    aria-label="Edit name"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              {!user && (
                <button
                  type="button"
                  onClick={() => onOpenAuth("signin")}
                  className="mt-1 inline-flex items-center gap-1 rounded-md text-[11px] font-semibold text-primary transition hover:underline"
                >
                  <LogIn className="h-3 w-3" />
                  Sign in
                </button>
              )}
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
            const active = view === it.id && !currentPlaylistId;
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

        {/* Playlists */}
        <div
          className={cn(
            "mt-4 flex min-h-0 flex-1 flex-col",
            collapsed ? "sm:px-1" : "px-2",
          )}
        >
          <div
            className={cn(
              "mb-1 flex items-center justify-between px-2",
              collapsed && "sm:px-0 sm:justify-center",
            )}
          >
            {!collapsed && (
              <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/70">
                Playlists
              </span>
            )}
            <button
              onClick={() => {
                setCreatingPlaylist(true);
                setNewPlaylistName("");
              }}
              title="New playlist"
              aria-label="New playlist"
              className="rounded-md p-1 text-muted-foreground transition hover:bg-white/5 hover:text-foreground"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          {!collapsed && creatingPlaylist && (
            <div className="px-1 py-1">
              <Input
                autoFocus
                value={newPlaylistName}
                maxLength={40}
                placeholder="Playlist name"
                onChange={(e) => setNewPlaylistName(e.target.value)}
                onBlur={submitNewPlaylist}
                onKeyDown={(e) => {
                  if (e.key === "Enter") submitNewPlaylist();
                  else if (e.key === "Escape") {
                    setCreatingPlaylist(false);
                    setNewPlaylistName("");
                  }
                }}
                className="h-8 rounded-md border-border bg-background/60 text-xs"
              />
            </div>
          )}

          <div className="flex-1 overflow-y-auto scrollbar-thin">
            {playlists.length === 0 && !collapsed && !creatingPlaylist && (
              <div className="px-2 py-2 text-[11px] text-muted-foreground/70">
                No playlists yet. Click + to create one.
              </div>
            )}
            {playlists.map((pl) => {
              const active = currentPlaylistId === pl.id && view === "playlist";
              if (collapsed) {
                return (
                  <button
                    key={pl.id}
                    onClick={() => openPlaylist(pl.id)}
                    title={pl.name}
                    className={cn(
                      "flex w-full items-center justify-center rounded-lg py-2 transition",
                      active
                        ? "bg-primary/15 text-primary"
                        : "text-muted-foreground hover:bg-white/5 hover:text-foreground",
                    )}
                  >
                    <ListMusic className="h-4 w-4" />
                  </button>
                );
              }
              return (
                <div
                  key={pl.id}
                  className={cn(
                    "group flex items-center gap-1 rounded-lg pr-1 transition",
                    active
                      ? "bg-primary/15 text-primary"
                      : "text-muted-foreground hover:bg-white/5 hover:text-foreground",
                  )}
                >
                  {renamingId === pl.id ? (
                    <Input
                      autoFocus
                      value={renameDraft}
                      maxLength={40}
                      onChange={(e) => setRenameDraft(e.target.value)}
                      onBlur={commitRename}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") commitRename();
                        else if (e.key === "Escape") {
                          setRenamingId(null);
                          setRenameDraft("");
                        }
                      }}
                      className="m-1 h-7 rounded-md border-border bg-background/60 text-xs"
                    />
                  ) : (
                    <>
                      <button
                        onClick={() => openPlaylist(pl.id)}
                        className="flex min-w-0 flex-1 items-center gap-2 px-2 py-1.5 text-left text-sm"
                      >
                        <Music className="h-3.5 w-3.5 shrink-0 opacity-70" />
                        <span className="truncate">{pl.name}</span>
                      </button>
                      <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground/60">
                        {pl.songIds.length}
                      </span>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            aria-label="Playlist options"
                            className="rounded-md p-1 text-muted-foreground/60 opacity-0 transition hover:bg-white/10 hover:text-foreground group-hover:opacity-100"
                          >
                            <MoreHorizontal className="h-3.5 w-3.5" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onSelect={(e) => {
                              e.preventDefault();
                              startRename(pl.id, pl.name);
                            }}
                            className="gap-2"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Rename
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onSelect={(e) => {
                              e.preventDefault();
                              handleDeletePlaylist(pl.id);
                            }}
                            className="gap-2 text-destructive focus:text-destructive"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Now-playing card */}
        {!collapsed && currentSong && (
          <div className="p-3">
            <div className="rounded-2xl bg-surface-elevated/70 p-3 text-xs text-muted-foreground">
              <div className="mb-1 text-[10px] uppercase tracking-widest opacity-60">
                Now playing
              </div>
              <div className="truncate font-semibold text-foreground">{currentSong.title}</div>
              <div className="truncate">{currentSong.artist}</div>
            </div>
          </div>
        )}

        {/* Theme toggle (always visible) */}
        <div className="border-t border-border/60 p-2 pb-[calc(env(safe-area-inset-bottom)+8.5rem)] sm:pb-2">
          <button
            onClick={cycleTheme}
            title={`Theme: ${themeMode} (click to change)`}
            aria-label={`Theme: ${themeMode}`}
            className={cn(
              "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-muted-foreground transition hover:bg-white/5 hover:text-foreground",
              collapsed && "sm:justify-center sm:px-0",
            )}
          >
            {themeMode === "system" ? (
              <Monitor className="h-4 w-4" />
            ) : themeMode === "light" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
            {!collapsed && <span className="capitalize">{themeMode}</span>}
          </button>
        </div>

        {/* Desktop collapse toggle */}
        <div className={cn("hidden border-t border-border/60 p-2 sm:block")}>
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

      <WelcomeModal
        open={editingName}
        mode="edit-name"
        onClose={() => setEditingName(false)}
      />
    </>
  );
}
