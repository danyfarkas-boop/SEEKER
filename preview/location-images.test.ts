import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import { once } from "node:events";
import { mountLocationImages } from "./location-images";

test("image proxy allows only catalogue locations and fixed zooms, retries transient responses and caches valid images", async () => {
  const app = express();
  let calls = 0;
  const image = Buffer.concat([Buffer.from([0xff,0xd8,0xff,0xe0]), Buffer.alloc(20)]);
  mountLocationImages(app, {
    knownLocation: (lat, lng) => lat === 41.8902 && lng === 12.4922,
    fetch: (async (url: string) => {
      assert.match(url, /^https:\/\/server\.arcgisonline\.com\/ArcGIS\/rest\/services\/World_Imagery\/MapServer\/tile\/(13|16)\/\d+\/\d+$/);
      calls++;
      if (calls === 1) return new Response("", { status: 503 });
      return new Response(image, { headers: { "Content-Type": "image/jpeg" } });
    }) as typeof fetch,
  });
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = `http://127.0.0.1:${(server.address() as any).port}`;
  try {
    const url = `${base}/api/location-image?lat=41.8902&lng=12.4922&zoom=13`;
    const first = await fetch(url);
    assert.equal(first.status, 200);
    assert.deepEqual(Buffer.from(await first.arrayBuffer()), image);
    assert.equal(calls, 2);
    assert.equal((await fetch(url)).status, 200);
    assert.equal(calls, 2, "cache avoids duplicate provider requests");
    for (const query of ["lat=0&lng=0&zoom=13", "lat=41.8902&lng=12.4922&zoom=99", "lat=NaN&lng=12&zoom=13", "url=http://evil.example"]) {
      assert.equal((await fetch(`${base}/api/location-image?${query}`)).status, 400);
    }
    assert.equal(calls, 2, "invalid input never reaches a provider");
  } finally { server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve())); }
});
