

## Add Multi-Source Lyrics Fallback Chain

Currently lyrics come only from **lrclib.net**. I'll add two more free, no-key public lyrics sources and chain them so if one fails, the next is tried automatically. Only when *all* sources fail do we show the "No lyrics found" message.

### Sources (all free, no API key)

1. **lrclib.net** — primary. Best for synced LRC lyrics. (already wired)
2. **NetEase Cloud Music** — large catalog, often has synced LRC for non-Western tracks too. Public search + lyric endpoints, no key.
3. **Lyrics.ovh** — simple plain-text lyrics fallback. No key, no synced support but a strong last-resort for plain lyrics.

### How the chain works

For each played track, the server runs sources **in order** and returns the first non-empty result. Synced lyrics always win over plain lyrics — so if lrclib returns only plain but NetEase returns synced, NetEase wins. If lrclib returns synced, we stop immediately.

```text
┌─ fetchLyrics(title, artist, album, duration) ─┐
│                                                │
│  1. lrclib.net  (5-stage existing fallback)    │
│       └─ if synced found → return              │
│       └─ else keep plain as candidate          │
│                                                │
│  2. NetEase     (search → lyric API)           │
│       └─ if synced found → return              │
│       └─ else keep plain as candidate          │
│                                                │
│  3. Lyrics.ovh  (plain only)                   │
│       └─ keep plain as candidate               │
│                                                │
│  Return best candidate (synced > plain > none) │
│  Attach `source` field so UI can show origin   │
└────────────────────────────────────────────────┘
```

### Technical changes

**`src/lib/music.functions.ts`** (single file change for backend logic)
- Refactor `fetchLyrics` into a chain runner.
- Add `tryLrclib()` — wraps the existing 5-stage logic, returns `{ plain, synced } | null`.
- Add `tryNetease()` — calls `https://music.163.com/api/search/get?s=<q>&type=1&limit=5` then `https://music.163.com/api/song/lyric?id=<id>&lv=1&kv=1&tv=-1`. Cleans the LRC into our existing format. Uses cleaned title + artist with a fuzzy match score (artist name contains/equals).
- Add `tryLyricsOvh()` — calls `https://api.lyrics.ovh/v1/<artist>/<title>` for plain lyrics.
- Add `runLyricsChain()` that runs them in order, short-circuits on synced, and aggregates the best plain fallback otherwise.
- Return shape extended to `{ plain, synced, source: "lrclib" | "netease" | "lyrics.ovh" | null, error }`.
- All HTTP calls keep the existing 10s `AbortSignal.timeout` and try/catch isolation so one failing source never breaks the chain.

**`src/components/LyricsView.tsx`** (small UI tweak)
- Read the new `source` field from the response.
- Show a tiny attribution chip under the header when lyrics are loaded: e.g. `Lyrics via lrclib.net` / `via NetEase` / `via Lyrics.ovh`.
- Update the empty state to say *"No lyrics found across lrclib, NetEase, or Lyrics.ovh"* and keep the lrclib search link as the contribution path.

### Notes & trade-offs

- **NetEase** is by far the strongest synced source after lrclib — the same API powers many open-source music apps. It's been stable for years but is unofficial; the try/catch + timeout isolates any outage.
- **Lyrics.ovh** is plain-only, included as a safety net so users almost always get *something* readable even when synced lyrics don't exist anywhere.
- All three are called only server-side from a TanStack server function, so no CORS or key-leak concerns.
- We do **not** add Musixmatch/Genius — both require API keys or scraping that violates ToS.

### My opinion

Yes, this is a clear win. Adding NetEase will materially increase synced-lyrics hit rate (especially for older, international, or remix tracks lrclib misses), and Lyrics.ovh ensures the "no lyrics" message becomes genuinely rare rather than common. The change is contained to two files and the chain pattern is easy to extend if you want to add more sources later.

