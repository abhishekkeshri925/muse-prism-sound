# Pumpkin × Charcoal Palette Refresh

Apply the Pumpkin (`#fe7f2d`) + Charcoal (`#233d4d`) palette across the entire app, replacing the current dynamic album-art-driven accent system with a fixed, cohesive identity. Optimize for legibility, contrast, and performance.

## Palette

- **Pumpkin** `#fe7f2d` — primary accent (buttons, active states, progress, links, highlights)
- **Pumpkin Glow** — lighter tint for hover/glow
- **Charcoal** `#233d4d` — base background
- **Charcoal Deep** — darker variant for app background
- **Charcoal Elevated** — lighter variant for surfaces/cards
- **Foreground** — warm off-white for body text (high contrast on charcoal)
- **Muted Foreground** — soft warm gray for secondary text (verified WCAG AA)

## Changes

### 1. `src/styles.css` — Token overhaul
- Replace `--background`, `--surface`, `--surface-elevated`, `--card`, `--popover`, `--muted`, `--secondary`, `--border`, `--input` with charcoal-family oklch values derived from `#233d4d`.
- Fix `--primary`, `--accent`, `--ring` to pumpkin oklch (derived from `#fe7f2d`) instead of dynamic `--accent-h/c/l`.
- Tune `--foreground` and `--muted-foreground` for AA contrast on charcoal.
- Rework `--gradient-ambient` and `--gradient-now-playing` to use the static pumpkin/charcoal pair (no album-art reactivity).
- Update `--shadow-glow` to a static pumpkin glow.

### 2. `src/routes/index.tsx` — Disable dynamic accent
- Remove the `useDynamicAccent` call so the palette stays fixed across tracks (keeps things visually stable and skips a per-track color-extraction pass = perf win).

### 3. `src/lib/use-dynamic-accent.ts`
- Leave the file in place but unused (no behavior change needed) — or no-op it. No other callers.

### 4. Component sweep for hardcoded colors
Audit and fix any non-token colors (e.g. `bg-white/5`, raw hex, `text-black`) in:
- `Sidebar.tsx`, `PlayerDock.tsx`, `LibraryView.tsx`, `LyricsView.tsx`, `PlaylistView.tsx`, `FullScreenLyrics.tsx`, `AuthModal.tsx`, `WelcomeModal.tsx`, `AddToPlaylistMenu.tsx`
- Replace raw whites/blacks with semantic tokens (`bg-surface`, `text-foreground`, `border-border`, `text-muted-foreground`, `bg-primary`, etc.) so the new palette propagates cleanly.
- Verify hover/active states use `primary` rather than ad-hoc colors.

### 5. Contrast & legibility QA
- Body text vs charcoal background ≥ 7:1
- Muted text ≥ 4.5:1
- Pumpkin buttons: dark charcoal foreground for AA on pumpkin fill
- Lyrics active line: pumpkin; inactive: muted-foreground

### 6. Performance touches
- Removing `useDynamicAccent` eliminates Colorthief image decode + palette extraction per track change.
- Drop the 1.2s `background-image` transition on `.ambient-bg` / `.now-playing-bg` (static gradient now → no need for expensive transitions). Keep a short fade only where it actually animates.
- Ensure no component re-renders on the (now-removed) accent CSS variable updates.

## Out of scope
- No new features, no layout changes, no copy changes.
- Font stack unchanged.
- Auth, playlist, player logic untouched.
