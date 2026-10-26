import type { Express } from "express";

// Isolated, fixed-host image client, captured before the legacy network blocker.
const nativeFetch = globalThis.fetch.bind(globalThis);
export function mountLocationImages(app: Express, options: {
  knownLocation: (lat: number, lng: number) => boolean;
  fetch?: typeof fetch;
}) {
  const fetchImage = options.fetch || nativeFetch;
  const cache = new Map<string, { body: Buffer; type: string; expires: number }>();
  const failures = new Map<string, number>();
  const inflight = new Map<string, Promise<{ body: Buffer; type: string; expires: number }>>();
  let cacheBytes = 0;
  async function load(key: string, url: string) {
    if ((failures.get(key) || 0) > Date.now()) throw new Error("TEMPORARILY_UNAVAILABLE");
    const cached = cache.get(key);
    if (cached && cached.expires > Date.now()) return cached;
    if (inflight.has(key)) return inflight.get(key)!;
    if (inflight.size >= 8) throw new Error("BUSY");
    const pending = (async () => {
      try {
        for (let attempt = 0; attempt < 2; attempt++) {
          const response = await fetchImage(url, { signal: AbortSignal.timeout(8_000), redirect: "error" });
          if (!response.ok) {
            if (attempt === 0 && (response.status === 429 || response.status >= 500)) continue;
            throw new Error("UPSTREAM_ERROR");
          }
          const type = (response.headers.get("content-type") || "").split(";")[0];
          if (!["image/jpeg", "image/png"].includes(type)) throw new Error("INVALID_IMAGE");
          const reader = response.body?.getReader();
          if (!reader) throw new Error("EMPTY_IMAGE");
          const chunks: Buffer[] = [];
          let size = 0;
          try {
            while (true) {
              const { value, done } = await reader.read();
              if (done) break;
              size += value.length;
              if (size > 1_048_576) throw new Error("IMAGE_TOO_LARGE");
              chunks.push(Buffer.from(value));
            }
          } finally { await reader.cancel().catch(() => {}); }
          const body = Buffer.concat(chunks);
          if (body.length < 16 || !(body[0] === 0xff && body[1] === 0xd8 ||
              body.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])))) {
            throw new Error("INVALID_IMAGE");
          }
          if (cached) { cache.delete(key); cacheBytes -= cached.body.length; }
          while (cache.size >= 96 || cacheBytes + body.length > 8_388_608) {
            const oldest = cache.keys().next().value!;
            cacheBytes -= cache.get(oldest)!.body.length;
            cache.delete(oldest);
          }
          const entry = { body, type, expires: Date.now() + 3_600_000 };
          cache.set(key, entry);
          cacheBytes += body.length;
          failures.delete(key);
          return entry;
        }
        throw new Error("UPSTREAM_ERROR");
      } catch (error) {
        if (failures.size >= 100) failures.delete(failures.keys().next().value!);
        failures.set(key, Date.now() + 10_000);
        throw error;
      } finally { inflight.delete(key); }
    })();
    inflight.set(key, pending);
    return pending;
  }
  app.get("/api/location-image", async (req, res) => {
    const lat = typeof req.query.lat === "string" ? Number(req.query.lat) : NaN;
    const lng = typeof req.query.lng === "string" ? Number(req.query.lng) : NaN;
    const zoom = Number(req.query.zoom);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 85 ||
        Math.abs(lng) > 180 || ![13,16].includes(zoom) || !options.knownLocation(lat, lng)) {
      return res.status(400).json({ code: "INVALID_IMAGE_LOCATION" });
    }
    const n = 2 ** zoom;
    const radians = lat * Math.PI / 180;
    const x = Math.floor((lng + 180) / 360 * n);
    const y = Math.floor((1 - Math.log(Math.tan(radians) + 1 / Math.cos(radians)) / Math.PI) / 2 * n);
    const key = `${zoom}/${y}/${x}`;
    try {
      const entry = await load(key, `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${key}`);
      res.setHeader("Cache-Control", "private, max-age=300");
      res.type(entry.type).send(entry.body);
    } catch {
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Retry-After", "10");
      res.status(503).json({ code: "LOCATION_IMAGE_UNAVAILABLE" });
    }
  });
}
