## Implementation Plan — Firebase Auth + Local Playlists

Your Firebase config is in. Here's exactly what gets built and where.

> 🔒 **About the Firebase keys you pasted** — `apiKey`, `authDomain`, etc. are **public identifiers**, not secrets. Firebase is designed for them to ship in client code; security comes from Firebase Auth rules + your enabled providers. Safe to hardcode in `src/lib/firebase.ts`.

---

### 1. Firebase Auth Setup

**New `src/lib/firebase.ts`**
- Initializes Firebase with your config.
- Exports `auth` instance + `googleProvider` (GoogleAuthProvider).
- Modular SDK import (`firebase/app` + `firebase/auth` only) — keeps bundle ~50KB gzipped.

**New `src/lib/auth-context.tsx`**
- `AuthProvider` wraps the app, listens to `onAuthStateChanged`.
- `useAuth()` exposes:
  - `user` (Firebase `User | null`)
  - `loading` (initial auth resolution)
  - `signInWithGoogle()`
  - `signInWithEmail(email, pw)`
  - `signUpWithEmail(email, pw, displayName)` — also calls `updateProfile()` to set `displayName`
  - `signOutUser()`
- Reactive: signing in/out instantly updates sidebar + playlists view.

**New dependency:** `firebase` (one `bun add firebase`).

**You'll need to do once in the Firebase Console:**
- **Authentication → Sign-in method** → enable **Email/Password** + **Google**.
- **Authentication → Settings → Authorized domains** → add your Lovable preview + production domains (Firebase blocks unknown origins).

---

### 2. Auth Modal — Sign In / Sign Up

**New `src/components/AuthModal.tsx`** — same portal + animation pattern as the existing `WelcomeModal`:
- Two tabs at the top: **Sign in** / **Create account**.
- Big **Continue with Google** button at the top.
- Below: email + password (and display name field on the Create-account tab).
- Inline friendly errors mapped from Firebase codes:
  - `auth/wrong-password` → "Incorrect password"
  - `auth/email-already-in-use` → "An account with this email already exists"
  - `auth/invalid-email` → "Please enter a valid email"
  - `auth/weak-password` → "Password must be at least 6 characters"
- Closes itself on success. Same scale-in / scale-out animation as `WelcomeModal`.

---

### 3. Sidebar Changes

**Edit `src/components/Sidebar.tsx`:**
- The big avatar tile + name section stays as today, but data source becomes:
  - **Signed in** → Firebase `user.displayName` + `user.photoURL` take precedence over the local `useProfile()` values.
  - **Signed out (guest)** → falls back to current `useProfile()` behavior (the localStorage name + uploaded photo).
- New small button **"Sign in"** under the avatar when signed-out → opens `AuthModal`.
- When signed in: small `⋯` menu next to the name with **Sign out** (re-uses shadcn `DropdownMenu`).
- Photo upload (local canvas-resize) still works for guests; for signed-in users it's hidden in v1 since Google supplies the avatar (we can add "override photo" later if you want).

---

### 4. Playlists — Local, Per-User

**Storage shape**, keyed by Firebase UID or `"guest"`:

```ts
// localStorage key: resonance.playlists.<uid|guest>
{
  playlists: [
    {
      id: "pl_abc123",
      name: "Late night",
      createdAt: "2026-04-26T...",
      updatedAt: "2026-04-26T...",
      songIds: ["song-42", "song-7", "song-19"]
    }
  ]
}
```

Songs are **never duplicated** into storage — only their IDs. Resolves against the in-memory library (already loaded from Subsonic).

**New `src/lib/playlists.ts`** — mirrors the `user-profile.ts` subscribe/notify pattern:
- `createPlaylist(name) → Playlist`
- `renamePlaylist(id, name)`
- `deletePlaylist(id)`
- `addSongToPlaylist(playlistId, songId)` — no-op if already present
- `removeSongFromPlaylist(playlistId, songId)`
- `reorderPlaylist(playlistId, fromIndex, toIndex)`
- `usePlaylists()` → reactive `Playlist[]`
- `usePlaylist(id)` → reactive single playlist
- Internally re-keys storage when the Firebase UID changes (sign-in/sign-out swaps which list is active).

---

### 5. Playlists in the Sidebar

New section in `Sidebar.tsx` under the existing nav:

```
─── Playlists ─────────  [+]
  • Late night          3
  • Workout            12
  • Chill              7
```

- `[+]` → small inline "New playlist" input that appears in place, Enter creates, Esc cancels.
- Click a playlist row → switches `view` to `"playlist"` and sets `currentPlaylistId`.
- Each row has a `⋯` menu (shadcn `DropdownMenu`): **Rename**, **Delete** (with confirm).
- When sidebar is collapsed, only a stack of small dot icons shows (tooltips on hover).

---

### 6. Playlist View Page

**New `src/components/PlaylistView.tsx`** — parallel to `LibraryView`:
- Header: cover (a 2×2 mosaic of the first 4 songs' cover art, or solid accent gradient if empty), name, song count, total duration, big **Play** button.
- Body: same song-row markup `LibraryView` already uses, with two additions:
  - **Drag handle** on the left (native HTML5 `draggable` — no new deps; `dragstart`/`dragover`/`drop` reorder via `reorderPlaylist`).
  - Row's `⋯` menu gets a **Remove from playlist** option.
- Empty state: "Your playlist is empty — add songs from your library."

---

### 7. "Add to Playlist" From Anywhere

**New `src/components/AddToPlaylistMenu.tsx`** — small reusable submenu used by:
- Each library song row's new `⋯` button.
- The `PlayerDock` for the currently playing song.

Menu structure:
```
Add to playlist ▸
  • Late night
  • Workout
  ─────────────
  + New playlist…
```
"+ New playlist…" creates one and immediately adds the song.

---

### 8. Player Integration

**Edit `src/lib/player-context.tsx`:**
- Extend `view` type: `"library" | "lyrics" | "playlist"`.
- Add `currentPlaylistId: string | null` + setter.
- Add `playPlaylist(playlistId, startSongId?)` — sets `songsRef` to the playlist's resolved songs so `next()`/`prev()` walk the playlist instead of the whole library. Falls back to library when leaving playlist view.

This keeps the queue logic centralized — playlists just become an alternate source for the queue.

---

### 9. Guest Mode (Default)

Nothing is forced. The app loads exactly like today:
- Library + lyrics + fullscreen + welcome modal all work without an account.
- Playlists work too — stored under the `guest` key.
- "Sign in" is always one click away in the sidebar.

When a guest later signs in, their `guest`-keyed playlists **stay** in localStorage but the app starts showing the signed-in user's (initially empty) list. We'll surface a small one-time toast: *"You have N guest playlists. Import them?"* — clicking imports them into the new account's storage. (Tiny utility, ~20 lines.)

---

### Files Touched

**New (6)**
- `src/lib/firebase.ts`
- `src/lib/auth-context.tsx`
- `src/lib/playlists.ts`
- `src/components/AuthModal.tsx`
- `src/components/PlaylistView.tsx`
- `src/components/AddToPlaylistMenu.tsx`

**Edited (4)**
- `src/components/Sidebar.tsx` — Sign-in button, sign-out menu, Playlists section
- `src/components/LibraryView.tsx` — `⋯` button on each song row → `AddToPlaylistMenu`
- `src/components/PlayerDock.tsx` — `⋯` button for current song → `AddToPlaylistMenu`
- `src/lib/player-context.tsx` — `playPlaylist`, `view: "playlist"`, `currentPlaylistId`
- `src/routes/index.tsx` — wrap in `<AuthProvider>`, route `view === "playlist"` → `PlaylistView`

**New dependency**
- `firebase`

**No backend, no Lovable Cloud, no edge functions.** Pure client.

---

### What Won't Work / Trade-offs (already accepted in your earlier choices)

- **No cross-device sync** — playlists live in this browser only. Sign in on another device → empty list.
- **Clearing browser data wipes playlists.** Could add an Export/Import JSON later as a backup — say the word.
- **No password reset UI in v1** — Firebase supports it, but it adds a `/reset-password` route. Holler if you want it included now.
