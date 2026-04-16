import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const QuerySchema = z.object({
  baseUrl: z.string().url().max(500),
  username: z.string().min(1).max(200),
  password: z.string().min(1).max(500),
  id: z.string().min(1).max(200),
  size: z.string().regex(/^\d+$/).optional(),
});

/**
 * Cover art proxy. Accepts the user's Subsonic server config as query params,
 * fetches the cover art from their server, and streams it back so <img> tags
 * can render it without CORS issues. Credentials are not stored — they pass
 * through per request.
 */
export const Route = createFileRoute("/api/cover")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const parsed = QuerySchema.safeParse({
          baseUrl: url.searchParams.get("baseUrl"),
          username: url.searchParams.get("username"),
          password: url.searchParams.get("password"),
          id: url.searchParams.get("id"),
          size: url.searchParams.get("size") ?? undefined,
        });
        if (!parsed.success) {
          return new Response("Invalid params", { status: 400 });
        }
        const { baseUrl, username, password, id, size } = parsed.data;
        const base = baseUrl.replace(/\/+$/, "");
        const u = encodeURIComponent(username);
        const p = encodeURIComponent(password);
        const target = `${base}/rest/getCoverArt.view?id=${encodeURIComponent(id)}${
          size ? `&size=${size}` : ""
        }&u=${u}&p=${p}&v=1.16.1&c=lovable-music`;

        try {
          const res = await fetch(target, { signal: AbortSignal.timeout(15000) });
          if (!res.ok) return new Response("Upstream error", { status: res.status });
          const buf = await res.arrayBuffer();
          return new Response(buf, {
            status: 200,
            headers: {
              "Content-Type": res.headers.get("Content-Type") ?? "image/jpeg",
              "Cache-Control": "public, max-age=86400",
            },
          });
        } catch {
          return new Response("Fetch failed", { status: 502 });
        }
      },
    },
  },
});
