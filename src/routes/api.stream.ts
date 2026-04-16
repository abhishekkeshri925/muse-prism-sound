import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const QuerySchema = z.object({
  baseUrl: z.string().url().max(500),
  username: z.string().min(1).max(200),
  password: z.string().min(1).max(500),
  id: z.string().min(1).max(200),
});

/**
 * Audio stream proxy. Forwards Range headers so seeking works.
 */
export const Route = createFileRoute("/api/stream")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const parsed = QuerySchema.safeParse({
          baseUrl: url.searchParams.get("baseUrl"),
          username: url.searchParams.get("username"),
          password: url.searchParams.get("password"),
          id: url.searchParams.get("id"),
        });
        if (!parsed.success) return new Response("Invalid params", { status: 400 });
        const { baseUrl, username, password, id } = parsed.data;
        const base = baseUrl.replace(/\/+$/, "");
        const u = encodeURIComponent(username);
        const p = encodeURIComponent(password);
        const target = `${base}/rest/stream.view?id=${encodeURIComponent(
          id,
        )}&u=${u}&p=${p}&v=1.16.1&c=lovable-music`;

        try {
          const range = request.headers.get("range");
          const upstream = await fetch(target, {
            headers: range ? { Range: range } : undefined,
            signal: AbortSignal.timeout(60000),
          });
          const headers = new Headers();
          for (const h of [
            "content-type",
            "content-length",
            "content-range",
            "accept-ranges",
            "cache-control",
          ]) {
            const v = upstream.headers.get(h);
            if (v) headers.set(h, v);
          }
          if (!headers.has("accept-ranges")) headers.set("accept-ranges", "bytes");
          return new Response(upstream.body, { status: upstream.status, headers });
        } catch {
          return new Response("Stream failed", { status: 502 });
        }
      },
    },
  },
});
