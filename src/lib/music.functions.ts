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
    const cleanedTitle = cleanTitle(data.title) || data.title;
    const cleanedArtist = data.artist ? cleanArtist(data.artist) || data.artist : undefined;

    try {
      // 1) Exact match with original metadata + duration.
      {
        const p = new URLSearchParams();
        p.set("track_name", data.title);
        if (data.artist) p.set("artist_name", data.artist);
        if (data.album) p.set("album_name", data.album);
        if (data.duration) p.set("duration", String(Math.round(data.duration)));
        const r = await lrcGet(p);
        if (r) return { ...r, error: null };
      }

      // 2) Exact match with cleaned title/artist (still with duration if available).
      if (cleanedTitle !== data.title || cleanedArtist !== data.artist) {
        const p = new URLSearchParams();
        p.set("track_name", cleanedTitle);
        if (cleanedArtist) p.set("artist_name", cleanedArtist);
        if (data.duration) p.set("duration", String(Math.round(data.duration)));
        const r = await lrcGet(p);
        if (r) return { ...r, error: null };
      }

      // 3) Search with title + artist (no duration constraint).
      {
        const p = new URLSearchParams();
        p.set("track_name", cleanedTitle);
        if (cleanedArtist) p.set("artist_name", cleanedArtist);
        const r = await lrcSearch(p);
        if (r) return { ...r, error: null };
      }

        // 4) Loose search: combined "title artist" query (lrclib's `q` param).
      {
        const p = new URLSearchParams();
        p.set("q", `${cleanedTitle} ${cleanedArtist ?? ""}`.trim());
        const r = await lrcSearch(p);
        if (r) return { ...r, error: null };
      }

      // 5) Last resort: title only.
      {
        const p = new URLSearchParams();
        p.set("track_name", cleanedTitle);
        const r = await lrcSearch(p);
        if (r) return { ...r, error: null };
      }

      return {
        plain: null,
        synced: null,
        error: "No lyrics found for this track on lrclib.net.",
      };
    } catch (err) {
      console.error("Lyrics fetch failed:", err);
      return { plain: null, synced: null, error: "Lyrics service unavailable" };
    }
  });
