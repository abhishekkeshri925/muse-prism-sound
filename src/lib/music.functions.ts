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

/** Fetch lyrics from lrclib.net (free, no key). Returns plain + synced if available. */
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
    const params = new URLSearchParams();
    params.set("track_name", data.title);
    if (data.artist) params.set("artist_name", data.artist);
    if (data.album) params.set("album_name", data.album);
    if (data.duration) params.set("duration", String(Math.round(data.duration)));

    try {
      // Try exact match first
      const exactRes = await fetch(`https://lrclib.net/api/get?${params.toString()}`, {
        headers: { "User-Agent": "LovableMusic/1.0 (https://lovable.dev)" },
        signal: AbortSignal.timeout(10000),
      });

      if (exactRes.ok) {
        const j = (await exactRes.json()) as any;
        return {
          plain: (j.plainLyrics as string | null) ?? null,
          synced: (j.syncedLyrics as string | null) ?? null,
          error: null,
        };
      }

      // Fall back to search
      const searchParams = new URLSearchParams();
      searchParams.set("track_name", data.title);
      if (data.artist) searchParams.set("artist_name", data.artist);
      const searchRes = await fetch(`https://lrclib.net/api/search?${searchParams.toString()}`, {
        headers: { "User-Agent": "LovableMusic/1.0 (https://lovable.dev)" },
        signal: AbortSignal.timeout(10000),
      });
      if (!searchRes.ok) {
        return { plain: null, synced: null, error: "Lyrics not found" };
      }
      const arr = (await searchRes.json()) as any[];
      const first = arr?.[0];
      if (!first) return { plain: null, synced: null, error: "Lyrics not found" };
      return {
        plain: (first.plainLyrics as string | null) ?? null,
        synced: (first.syncedLyrics as string | null) ?? null,
        error: null,
      };
    } catch (err) {
      console.error("Lyrics fetch failed:", err);
      return { plain: null, synced: null, error: "Lyrics service unavailable" };
    }
  });
