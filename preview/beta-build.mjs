import { spawnSync } from "node:child_process";
const result = spawnSync("pnpm", ["exec", "vite", "build", "--config", "vite.beta.config.ts"], {
  stdio: "inherit", env: { ...process.env, NODE_ENV: "production", PORT: process.env.PORT || "3000", BASE_PATH: process.env.BASE_PATH || "/" },
});
process.exit(result.status ?? 1);
