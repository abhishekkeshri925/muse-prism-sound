import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const ConfigSchema = z.object({
  baseUrl: z.string().url().max(500),
  username: z.string().min(1).max(200),
  password: z.string().min(1).max(500),
});

const SongSchema = z.object({
  id: z.string(),
  title: z.string(),
  artist: z.string().optional(),
  album: z.string().optional(),
  year: z.number().optional(),
  genre: z.string().optional(),
  coverArt: z.string().optional(),
  duration: z.number().optional(),
  suffix: z.string().optional(),
  bitRate: z.number().optional(),
  sampleRate: z.number().optional(),
  track: z.number().optional(),
  bitDepth: z.number().optional(),
  contentType: z.string().optional(),
});

const AUTH_SUFFIX = "v=1.16.1&c=lovable-music&f=json";

function buildAuth(cfg: z.infer<typeof ConfigSchema>) {
  const u = encodeURIComponent(cfg.username);
  const p = encodeURIComponent(cfg.password);
  return `u=${u}&p=${p}&${AUTH_SUFFIX}`;
}

function trimBase(url: string) {
  return url.replace(/\/+$/, "");
}

/** Fetch the entire library (sorted alphabetical) via getAlbumList2 + getAlbum */
export const fetchLibrary = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => ConfigSchema.parse(input))
  .handler(async ({ data }) => {
    const base = trimBase(data.baseUrl);
    const auth = buildAuth(data);

    // 1) get up to 500 albums
    const albumListUrl = `${base}/rest/getAlbumList2.view?type=alphabeticalByName&size=500&${auth}`;
    const listRes = await fetch(albumListUrl, { signal: AbortSignal.timeout(20000) });
    if (!listRes.ok) {
      return { songs: [], error: `Server responded ${listRes.status}` };
    }
    const listJson = (await listRes.json()) as any;
    const sub = listJson?.["subsonic-response"];
    if (sub?.status === "failed") {
      return { songs: [], error: sub.error?.message ?? "Subsonic error" };
    }
    const albums: Array<{ id: string }> = sub?.albumList2?.album ?? [];

    // 2) fetch songs for each album in parallel (cap concurrency)
    const songs: any[] = [];
    const CONCURRENCY = 8;
    for (let i = 0; i < albums.length; i += CONCURRENCY) {
      const slice = albums.slice(i, i + CONCURRENCY);
      const results = await Promise.all(
        slice.map(async (a) => {
          try {
            const r = await fetch(
              `${base}/rest/getAlbum.view?id=${encodeURIComponent(a.id)}&${auth}`,
              { signal: AbortSignal.timeout(15000) },
            );
            if (!r.ok) return [];
            const j = (await r.json()) as any;
            return (j?.["subsonic-response"]?.album?.song ?? []) as any[];
          } catch {
            return [];
          }
        }),
      );
      for (const arr of results) songs.push(...arr);
    }

    // Validate + normalize
    const clean = songs
      .map((s) => {
        const r = SongSchema.safeParse(s);
        return r.success ? r.data : null;
      })
      .filter(Boolean);

    return { songs: clean as z.infer<typeof SongSchema>[], error: null };
  });

/** Build a streamable URL the <audio> element can use directly.
 *  We need a signed URL so we generate it server-side too (no secrets to client beyond what they entered). */
export const buildStreamUrl = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ config: ConfigSchema, songId: z.string().min(1).max(200) }).parse(input),
  )
  .handler(async ({ data }) => {
    const base = trimBase(data.config.baseUrl);
    const auth = buildAuth(data.config);
    return {
      streamUrl: `${base}/rest/stream.view?id=${encodeURIComponent(data.songId)}&${auth}`,
      coverUrlBase: `${base}/rest/getCoverArt.view?${auth}&id=`,
    };
  });

/** Strip noisy fragments from titles/artists so lrclib search has a better chance. */
function cleanTitle(title: string): string {
  return title
    .replace(/\s*[\(\[][^\)\]]*(?:feat\.?|ft\.?|featuring|with)\s[^\)\]]*[\)\]]/gi, "")
    .replace(/\s*[\(\[][^\)\]]*(?:remaster(?:ed)?|remix|version|edit|mix|mono|stereo|live|acoustic|deluxe|bonus|explicit|clean|radio|extended|original|instrumental)[^\)\]]*[\)\]]/gi, "")
    .replace(/\s*-\s*(?:remaster(?:ed)?|remix|version|edit|mix|mono|stereo|live|acoustic|deluxe|bonus|explicit|clean|radio|extended|original|instrumental)\b.*$/gi, "")
    .replace(/\s*-\s*\d{4}\s*(?:remaster(?:ed)?|version|mix)?\s*$/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanArtist(artist: string): string {
  return artist
    .replace(/\s*[\(\[][^\)\]]*[\)\]]/g, "")
    .replace(/\s+(?:feat\.?|ft\.?|featuring|with|&|,|x|vs\.?)\s+.*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

type LrcResult = { plain: string | null; synced: string | null };

function pickFromGet(j: any): LrcResult | null {
  if (!j || typeof j !== "object") return null;
  const plain = (j.plainLyrics as string | null) ?? null;
  const synced = (j.syncedLyrics as string | null) ?? null;
  if (!plain && !synced) return null;
  return { plain, synced };
}

function pickFromSearch(arr: any[]): LrcResult | null {
  if (!Array.isArray(arr) || !arr.length) return null;
  // Prefer the first entry that has synced lyrics; otherwise first with any lyrics.
  const withSynced = arr.find((x) => x?.syncedLyrics);
  const withAny = arr.find((x) => x?.syncedLyrics || x?.plainLyrics);
  const pick = withSynced ?? withAny;
  if (!pick) return null;
  return {
    plain: (pick.plainLyrics as string | null) ?? null,
    synced: (pick.syncedLyrics as string | null) ?? null,
  };
}

async function lrcGet(params: URLSearchParams): Promise<LrcResult | null> {
  const res = await fetch(`https://lrclib.net/api/get?${params.toString()}`, {
    headers: { "User-Agent": "LovableMusic/1.0 (https://lovable.dev)" },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) return null;
  return pickFromGet(await res.json());
}

async function lrcSearch(params: URLSearchParams): Promise<LrcResult | null> {
  const res = await fetch(`https://lrclib.net/api/search?${params.toString()}`, {
    headers: { "User-Agent": "LovableMusic/1.0 (https://lovable.dev)" },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) return null;
  return pickFromSearch((await res.json()) as any[]);
}

type LyricsSource = "lrclib" | "netease" | "lyrics.ovh";
type SourcedResult = LrcResult & { source: LyricsSource };

// ---------------------------------------------------------------------------
// In-memory LRU cache for lyrics lookups
// ---------------------------------------------------------------------------

type CachedLyrics = {
  plain: string | null;
  synced: string | null;
  source: LyricsSource | null;
};

type CacheEntry = { value: CachedLyrics; expiresAt: number };

class LRUCache<K, V extends { expiresAt: number }> {
  private map = new Map<K, V>();
  constructor(private max: number) {}

  get(key: K): V | undefined {
    const entry = this.map.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= Date.now()) {
      this.map.delete(key);
      return undefined;
    }
    // re-insert for LRU recency
    this.map.delete(key);
    this.map.set(key, entry);
    return entry;
  }

  set(key: K, value: V): void {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, value);
    if (this.map.size > this.max) {
      const oldest = this.map.keys().next().value;
      if (oldest !== undefined) this.map.delete(oldest);
    }
  }
}

const LYRICS_CACHE_MAX = 500;
const LYRICS_TTL_HIT_MS = 24 * 60 * 60 * 1000; // 24h
const LYRICS_TTL_MISS_MS = 10 * 60 * 1000; // 10m

const lyricsCache = new LRUCache<string, CacheEntry>(LYRICS_CACHE_MAX);

function buildCacheKey(input: { title: string; artist?: string; duration?: number }): string {
  const t = norm(input.title);
  const a = input.artist ? norm(input.artist) : "";
  const d = input.duration ? Math.round(input.duration) : 0;
  return `${t}|${a}|${d}`;
}

/** lrclib chain (the original 5-stage logic, isolated into a helper). */
async function tryLrclib(input: {
  title: string;
  artist?: string;
  album?: string;
  duration?: number;
}): Promise<LrcResult | null> {
  const cleanedTitle = cleanTitle(input.title) || input.title;
  const cleanedArtist = input.artist ? cleanArtist(input.artist) || input.artist : undefined;
  try {
    {
      const p = new URLSearchParams();
      p.set("track_name", input.title);
      if (input.artist) p.set("artist_name", input.artist);
      if (input.album) p.set("album_name", input.album);
      if (input.duration) p.set("duration", String(Math.round(input.duration)));
      const r = await lrcGet(p);
      if (r) return r;
    }
    if (cleanedTitle !== input.title || cleanedArtist !== input.artist) {
      const p = new URLSearchParams();
      p.set("track_name", cleanedTitle);
      if (cleanedArtist) p.set("artist_name", cleanedArtist);
      if (input.duration) p.set("duration", String(Math.round(input.duration)));
      const r = await lrcGet(p);
      if (r) return r;
    }
    {
      const p = new URLSearchParams();
      p.set("track_name", cleanedTitle);
      if (cleanedArtist) p.set("artist_name", cleanedArtist);
      const r = await lrcSearch(p);
      if (r) return r;
    }
    {
      const p = new URLSearchParams();
      p.set("q", `${cleanedTitle} ${cleanedArtist ?? ""}`.trim());
      const r = await lrcSearch(p);
      if (r) return r;
    }
    {
      const p = new URLSearchParams();
      p.set("track_name", cleanedTitle);
      const r = await lrcSearch(p);
      if (r) return r;
    }
  } catch (err) {
    console.error("lrclib lookup failed:", err);
  }
  return null;
}

function norm(s: string) {
  return s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

/** NetEase Cloud Music: public search + lyric endpoints, no key. */
async function tryNetease(input: {
  title: string;
  artist?: string;
}): Promise<LrcResult | null> {
  const cleanedTitle = cleanTitle(input.title) || input.title;
  const cleanedArtist = input.artist ? cleanArtist(input.artist) || input.artist : undefined;
  const query = `${cleanedTitle} ${cleanedArtist ?? ""}`.trim();
  if (!query) return null;
  try {
    const searchUrl = `https://music.163.com/api/search/get?s=${encodeURIComponent(
      query,
    )}&type=1&limit=5&offset=0`;
    const sRes = await fetch(searchUrl, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
        Referer: "https://music.163.com/",
      },
      signal: AbortSignal.timeout(10000),
    });
    if (!sRes.ok) return null;
    const sJson = (await sRes.json()) as any;
    const songs: any[] = sJson?.result?.songs ?? [];
    if (!songs.length) return null;

    const targetArtist = cleanedArtist ? norm(cleanedArtist) : "";
    const targetTitle = norm(cleanedTitle);
    const ranked = songs
      .map((s) => {
        const songName = norm(s?.name ?? "");
        const artistNames: string[] = (s?.artists ?? []).map((a: any) => norm(a?.name ?? ""));
        let score = 0;
        if (songName === targetTitle) score += 3;
        else if (songName.includes(targetTitle) || targetTitle.includes(songName)) score += 1;
        if (targetArtist) {
          if (artistNames.some((a) => a === targetArtist)) score += 3;
          else if (artistNames.some((a) => a.includes(targetArtist) || targetArtist.includes(a)))
            score += 1;
        }
        return { id: s?.id, score };
      })
      .filter((x) => x.id)
      .sort((a, b) => b.score - a.score);

    const pick = ranked[0];
    if (!pick) return null;

    const lyricUrl = `https://music.163.com/api/song/lyric?id=${encodeURIComponent(
      String(pick.id),
    )}&lv=1&kv=1&tv=-1`;
    const lRes = await fetch(lyricUrl, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
        Referer: "https://music.163.com/",
      },
      signal: AbortSignal.timeout(10000),
    });
    if (!lRes.ok) return null;
    const lJson = (await lRes.json()) as any;
    const synced: string | null = (lJson?.lrc?.lyric as string | null) ?? null;
    // NetEase doesn't ship plain text; derive plain text by stripping LRC timestamps.
    let plain: string | null = null;
    if (synced) {
      const stripped = synced
        .split("\n")
        .map((l) => l.replace(/\[[^\]]+\]/g, "").trim())
        .filter(Boolean)
        .join("\n");
      plain = stripped || null;
    }
    if (!synced && !plain) return null;
    // Skip placeholder responses (NetEase returns "纯音乐，请欣赏" for instrumentals)
    if (synced && /纯音乐/.test(synced)) return null;
    return { plain, synced };
  } catch (err) {
    console.error("NetEase lookup failed:", err);
    return null;
  }
}

/** Lyrics.ovh: plain-text only fallback. */
async function tryLyricsOvh(input: {
  title: string;
  artist?: string;
}): Promise<LrcResult | null> {
  if (!input.artist) return null;
  const cleanedTitle = cleanTitle(input.title) || input.title;
  const cleanedArtist = cleanArtist(input.artist) || input.artist;
  try {
    const url = `https://api.lyrics.ovh/v1/${encodeURIComponent(
      cleanedArtist,
    )}/${encodeURIComponent(cleanedTitle)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) return null;
    const j = (await res.json()) as any;
    const lyrics = (j?.lyrics as string | null) ?? null;
    if (!lyrics || !lyrics.trim()) return null;
    return { plain: lyrics.trim(), synced: null };
  } catch (err) {
    console.error("Lyrics.ovh lookup failed:", err);
    return null;
  }
}

/** Run the chain: synced wins immediately; otherwise return best plain candidate. */
async function runLyricsChain(input: {
  title: string;
  artist?: string;
  album?: string;
  duration?: number;
}): Promise<SourcedResult | null> {
  let bestPlain: SourcedResult | null = null;

  const lr = await tryLrclib(input);
  if (lr?.synced) return { ...lr, source: "lrclib" };
  if (lr?.plain && !bestPlain) bestPlain = { ...lr, source: "lrclib" };

  const ne = await tryNetease(input);
  if (ne?.synced) return { ...ne, source: "netease" };
  if (ne?.plain && !bestPlain) bestPlain = { ...ne, source: "netease" };

  const lo = await tryLyricsOvh(input);
  if (lo?.plain && !bestPlain) bestPlain = { ...lo, source: "lyrics.ovh" };

  return bestPlain;
}

/** Fetch lyrics from lrclib.net with multi-stage fallbacks for tricky metadata. */
export const fetchLyrics = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        title: z.string().min(1).max(300),
        artist: z.string().max(300).optional(),
        album: z.string().max(300).optional(),
        duration: z.number().min(0).max(7200).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    try {
      const cacheKey = buildCacheKey(data);
      const cached = lyricsCache.get(cacheKey);
      if (cached) {
        return {
          plain: cached.value.plain,
          synced: cached.value.synced,
          source: cached.value.source,
          error: cached.value.plain || cached.value.synced
            ? null
            : "No lyrics found across lrclib, NetEase, or Lyrics.ovh.",
        };
      }

      const result = await runLyricsChain(data);
      if (result) {
        lyricsCache.set(cacheKey, {
          value: { plain: result.plain, synced: result.synced, source: result.source },
          expiresAt: Date.now() + LYRICS_TTL_HIT_MS,
        });
        return {
          plain: result.plain,
          synced: result.synced,
          source: result.source as LyricsSource | null,
          error: null,
        };
      }
      // Negative cache: short TTL so we don't hammer upstreams for known-missing tracks.
      lyricsCache.set(cacheKey, {
        value: { plain: null, synced: null, source: null },
        expiresAt: Date.now() + LYRICS_TTL_MISS_MS,
      });
      return {
        plain: null,
        synced: null,
        source: null as LyricsSource | null,
        error: "No lyrics found across lrclib, NetEase, or Lyrics.ovh.",
      };
    } catch (err) {
      console.error("Lyrics fetch failed:", err);
      // Bypass cache on transport/network errors so the next attempt retries fresh.
      return {
        plain: null,
        synced: null,
        source: null as LyricsSource | null,
        error: "Lyrics service unavailable",
      };
    }
  });
