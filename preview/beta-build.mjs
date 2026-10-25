import { spawnSync } from "node:child_process";
import { cp, mkdir } from "node:fs/promises";
const result = spawnSync("pnpm", ["exec", "vite", "build", "--config", "vite.beta.config.ts"], {
  stdio: "inherit", env: { ...process.env, NODE_ENV: "production", PORT: process.env.PORT || "3000", BASE_PATH: process.env.BASE_PATH || "/" },
});
if (result.status !== 0) process.exit(result.status ?? 1);
await mkdir("dist/public/locales", { recursive: true });
await cp("src/locales/catalogs", "dist/public/locales", { recursive: true });
