

## Add Full-Screen Lyrics Mode

A new immersive mode triggered from the sidebar that fills the whole window with **album art on the left** and **synced lyrics on the right**, with a choreographed entrance animation.

### Layout

```text
┌────────────────────────────────────────────────────────────┐
│  [X close]                                                 │
│                                                            │
│   ┌──────────────┐         ┌──────────────────────────┐    │
│   │              │         │  Title                   │    │
│   │   ALBUM      │         │  Artist                  │    │
│   │   ART        │         │                          │    │
│   │  (square,    │         │  Lyric line (active)     │    │
│   │   glow)      │         │  Lyric line              │    │
│   │              │         │  Lyric line              │    │
│   └──────────────┘         │  …auto-scrolls           │    │
│                            └──────────────────────────┘    │
│                                                            │
│                       [PlayerDock stays visible]           │
└────────────────────────────────────────────────────────────┘
```

On screens narrower than `md`, the layout stacks vertically (album art on top, smaller; lyrics below) so it stays readable on tablets and phones.

### Entrance choreography (smooth, sequenced)

1. **Backdrop**: fades in with a blurred ambient gradient drawn from the album art (re-uses existing dynamic accent) — `300ms ease-out`.
2. **Album art**: starts centered & slightly enlarged with `opacity:0 scale:0.85`, fades in to full opacity at center (`400ms ease-out`).
3. **Album art**: after a short hold (~200ms), slides to its left-side resting position with `transform` (`600ms cubic-bezier(0.22, 1, 0.36, 1)` — Apple-style ease-out-expo).
4. **Lyrics panel**: starts after the art begins moving (~250ms delay), fades + pops in from `opacity:0 scale:0.96 translateY(12px)` to rest (`500ms cubic-bezier(0.22, 1, 0.36, 1)`).
5. **Close**: reverse gracefully — lyrics fade/scale out first, then album art slides back to center and fades, then backdrop fades. Total exit ~500ms.

All transitions use CSS `transition`/`@keyframes`; no animation libraries. `prefers-reduced-motion` is respected (animations collapse to a simple fade).

### Components & wiring

**New file: `src/components/FullScreenLyrics.tsx`**
- Receives `open` + `onClose`. Reads `currentSong`, `currentTime`, `coverUrl` from `usePlayer()`.
- Reuses the same lyrics-fetching + parsing logic from `LyricsView.tsx` (extracted into a shared hook to avoid duplication — see below).
- Renders identical synced-line styling (blur falloff, scale on active, primary color, auto-scroll to upper-third) so the lyrics look exactly like the Lyrics tab.
- Manages a small internal animation state machine: `idle → entering-art → entering-lyrics → ready → exiting`, driven by `setTimeout`s that match the CSS durations.
- Includes a top-right close button (X) and `Esc` key handler.
- Renders via React portal into `document.body` so it overlays the sidebar and main content (z-index above sidebar, below nothing).

**Refactor: extract `useLyrics()` hook**
- New file `src/hooks/use-lyrics.ts` containing the fetch + parse + active-index logic currently inline in `LyricsView.tsx`.
- Both `LyricsView.tsx` and `FullScreenLyrics.tsx` consume it — single source of truth, identical behavior, identical source-attribution chip.

**Update: `src/components/Sidebar.tsx`**
- Add a new nav item **"Full screen"** with `Maximize2` icon below "Lyrics".
- Disabled (muted, non-clickable, `title="Play a song first"`) when `currentSong` is null.
- Clicking it sets local `fullscreen` state to `true` (state lifted to `routes/index.tsx`).

**Update: `src/routes/index.tsx`**
- Add `const [fullscreen, setFullscreen] = useState(false)`.
- Pass `onOpenFullscreen={() => setFullscreen(true)}` to `<Sidebar>`.
- Render `<FullScreenLyrics open={fullscreen} onClose={() => setFullscreen(false)} />` after `<PlayerDock />`.
- PlayerDock stays mounted and visible (already `position: fixed`), so playback controls remain available in full-screen.

### Styling details

- Backdrop: `bg-background/95 backdrop-blur-2xl` with an overlaid soft radial gradient using the existing `--primary` accent (matches the dynamic theme that adapts to album art).
- Album art container: `aspect-square`, max `min(60vh, 480px)`, `rounded-3xl`, `shadow-[0_30px_80px_-20px_oklch(var(--primary-l)_var(--primary-c)_var(--primary-h)_/_0.5)]` for a glow tied to the accent.
- Lyrics column: same typography as `LyricsView` (`font-display`, same scale/blur/color rules) so behavior is consistent.
- All animation transforms use GPU-friendly `transform` + `opacity` only.

### Files touched

- **New** `src/components/FullScreenLyrics.tsx`
- **New** `src/hooks/use-lyrics.ts`
- **Edit** `src/components/LyricsView.tsx` (use the new hook; markup unchanged)
- **Edit** `src/components/Sidebar.tsx` (add Full-screen nav item + prop)
- **Edit** `src/routes/index.tsx` (own `fullscreen` state, render overlay)

No new dependencies. No backend changes. Existing lyrics cache continues to serve both views instantly.

