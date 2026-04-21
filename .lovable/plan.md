

## Add Server-Side Lyrics Cache

Add an in-memory LRU cache to `fetchLyrics` so repeated lookups for the same track instantly reuse the prior result instead of re-querying lrclib → NetEase → Lyrics.ovh.

### How it works

```text
fetchLyrics(title, artist, album, duration)
  │
  ├─ Build cache key: norm(title) | norm(artist) | round(duration)
  │
  ├─ Cache HIT  → return stored { plain, synced, source } immediately
  │
  └─ Cache MISS → run chain (lrclib → NetEase → Lyrics.ovh)
                  └─ store result in cache (success OR null)
                  └─ return result
```

- **Key**: normalized title + normalized artist + rounded duration (or `0` if missing). Album is ignored to maximize hit rate when a track appears on multiple releases.
- **Successful hits** (synced or plain) cached for **24 hours**.
- **Negative results** (no lyrics found) cached for **10 minutes** so we don't hammer upstreams for known-missing tracks but still allow eventual recovery if a source adds them.
- **LRU eviction** at **500 entries** to bound memory in the Worker.
- **Bypass on errors**: if the chain throws (network/transport failure), nothing is written to cache so the next attempt retries fresh.

### Technical changes (single file: `src/lib/music.functions.ts`)

1. Add a tiny LRU implementation (Map-based, re-insertion-on-read for recency).
2. Add `lyricsCache` module-level singleton with `get(key)` / `set(key, value, ttlMs)`.
3. Add `buildCacheKey({ title, artist, duration })` reusing existing `norm()` helper.
4. In `fetchLyrics.handler`:
   - Compute key, check cache → return on hit (with `cached: true` flag for debugging, optional).
   - On miss, run `runLyricsChain`, store result with appropriate TTL, return.
5. Keep the existing return shape (`{ plain, synced, source, error }`) — no UI changes required.

### Notes

- Cache lives in the Worker process memory. It survives across requests on the same instance but resets on cold starts / redeploys — acceptable for this use case.
- Module-level singleton is safe here because the cache holds only public lyrics text (no per-user/auth data), so cross-request reuse is correct.
- No new dependencies; LRU is ~30 lines of plain TypeScript.
- `LyricsView.tsx` requires no changes — the response shape is unchanged.

