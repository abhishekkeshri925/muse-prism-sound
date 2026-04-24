

## 1. Browser-Native Immersive Full-Screen (PC + Android)

Make the full-screen lyrics mode use the actual **Fullscreen API** — the same one YouTube uses — so it hides the browser chrome on desktop and the system status/nav bars on Android Chrome.

### Behavior
- When opening `FullScreenLyrics`, request `document.documentElement.requestFullscreen()` (with vendor-prefixed fallbacks: `webkitRequestFullscreen` for iOS Safari, `msRequestFullscreen` for legacy Edge).
- On Android, also call `screen.orientation.lock("landscape")` inside a try/catch — gracefully ignored on devices/browsers that don't support it (iOS, desktop).
- When closing (X button, Esc, or browser-driven exit), call `document.exitFullscreen()` and unlock orientation.
- Listen for the `fullscreenchange` event so that if the user exits fullscreen via the browser's own UI (F11, swipe-down on Android), our overlay state syncs and closes cleanly.
- Animation choreography (backdrop → art center → art left → lyrics pop) stays exactly as it is — fullscreen just changes the container, not the visuals.
- iOS Safari on iPhone doesn't support element fullscreen — we detect that and gracefully fall back to the existing in-page overlay (already covers the viewport via `fixed inset-0`).

### Files
- **Edit** `src/components/FullScreenLyrics.tsx` — add the request/exit fullscreen calls in the open/close effects, add the `fullscreenchange` listener, and a small `requestImmersive()` helper with vendor-prefix fallbacks.

---

## 2. First-Visit Welcome Pop-Up (asks for user's name)

A Spotify-style welcome modal that appears **only the first time** the user opens the site, asks for their name, stores it in `localStorage`, and never shows again.

### Behavior
- New component `WelcomeModal.tsx` rendered from `src/routes/index.tsx`.
- On mount, check `localStorage.getItem("resonance.user")`. If missing → open modal.
- Modal is centered, uses portal, has a dark blurred backdrop, animates in with a `scale-in + fade-in` (re-uses existing `animate-scale-in` / `animate-fade-in` keyframes already in `src/styles.css` — confirmed in the animations docs).
- Single `Input` (shadcn) for the name + a primary "Continue" button. Enter key submits.
- On submit: trim, validate non-empty (min 1 char), save to `localStorage` as JSON `{ name, photo: null, createdAt: <iso>, lastGreetingIndex: <number> }`, close with reverse animation, then trigger a one-time greeting toast/banner.
- Skip option (small "Skip" link) saves an empty/anonymous record so the modal never reappears; greetings then use a generic salutation.

### Files
- **New** `src/components/WelcomeModal.tsx`
- **New** `src/lib/user-profile.ts` — tiny module exporting `getProfile()`, `setProfile(partial)`, `useProfile()` hook with a small subscribe/notify pattern so the sidebar + library reactively update when the photo or name changes.
- **Edit** `src/routes/index.tsx` — render `<WelcomeModal />`.

---

## 3. Sidebar: Replace Music Logo With Profile Photo Upload

Replace the gradient music-note tile in the sidebar header with the user's avatar — clickable to upload/change a photo.

### Behavior
- Uses the existing shadcn `Avatar` component (`src/components/ui/avatar.tsx`).
- Shows the uploaded photo (`AvatarImage`) or a fallback with the user's first initial, or a generic icon if no name.
- Clicking the avatar opens a hidden `<input type="file" accept="image/*">`.
- Selected file is read with `FileReader` → converted to a downscaled JPEG data URL (max 256×256, ~80% quality, via an offscreen `<canvas>`) to keep `localStorage` under the 5MB cap. Stored at `profile.photo`.
- A small camera/edit icon overlays the avatar on hover to hint it's clickable.
- When collapsed, only the avatar shows (same size grid as before).
- Below the avatar: shows the user's name (when not collapsed), or "Welcome" if anonymous.
- A small "Edit name" affordance (pencil icon next to name) opens a tiny inline rename popover that re-uses the WelcomeModal in "edit" mode.

### Why avatar-in-sidebar vs an upload page
Matches the user's request ("in sidebar remove the music logo and add a option to user to upload there photo") and keeps the action one click away forever, not just at signup.

### Files
- **Edit** `src/components/Sidebar.tsx` — swap the gradient `Music2` tile for an `<Avatar>` + hidden file input + image-resize helper.
- **Edit** `src/components/WelcomeModal.tsx` — accept an optional `mode: "first-visit" | "edit-name"` so the pencil-icon flow re-uses the same modal.

---

## 4. Personalized Greetings (different every visit)

Show a warm greeting using the user's name on the Library page header, and rotate it every time the site is launched.

### Greeting pool
A curated array of ~12 greetings that mix time-of-day awareness and tone variety. Examples:
- "Good morning, {name} ☀️"
- "Welcome back, {name}"
- "Hey {name}, ready to vibe?"
- "What's on tonight, {name}?"
- "Glad you're here, {name}"
- "Let's find your sound, {name}"
- "Hello again, {name} 🎧"
- "The stage is yours, {name}"
- "Tune in, {name}"
- "Press play, {name}"
- "Good evening, {name} 🌙"
- "Easy listening ahead, {name}"

### Selection logic
- On every full page load (i.e., once per `App` mount), pick a greeting that is **different from `lastGreetingIndex`** stored in the profile.
- Time-aware filtering: greetings tagged "morning"/"evening" are only eligible during the matching hour ranges (`<12`, `12–17`, `>=18`); generic ones are always eligible.
- Update `lastGreetingIndex` in localStorage so the next launch avoids the same one.
- If the user is anonymous (skipped the welcome modal), `{name}` is replaced with `there` ("Welcome back, there" → trimmed to "Welcome back").

### Where it shows
- **`LibraryView` header**: Replace the small "Your collection" eyebrow with the personalized greeting in primary accent color, and keep the "Library" h1 below it. The greeting fades in once on mount with `animate-fade-in`.

### Files
- **New** `src/lib/greetings.ts` — exports `getGreeting(name: string | null): string` with the pool + time/rotation logic.
- **Edit** `src/components/LibraryView.tsx` — render the greeting via `useProfile()` + `getGreeting()`.

---

## Summary of files touched

**New**
- `src/components/WelcomeModal.tsx`
- `src/lib/user-profile.ts`
- `src/lib/greetings.ts`

**Edited**
- `src/components/FullScreenLyrics.tsx` (browser fullscreen API)
- `src/components/Sidebar.tsx` (avatar replaces logo, photo upload)
- `src/components/LibraryView.tsx` (greeting in header)
- `src/routes/index.tsx` (mount WelcomeModal)

**Storage**
- One `localStorage` key: `resonance.user` → `{ name, photo (data URL), createdAt, lastGreetingIndex }`.
- All client-side; no backend or DB needed.

**No new dependencies.** Re-uses existing shadcn `Avatar`, `Input`, `Button`, existing animation keyframes (`fade-in`, `scale-in`), and the existing portal pattern from `FullScreenLyrics`.

