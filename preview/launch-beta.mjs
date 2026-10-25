// Standalone closed beta only. Never launch Babel.Travel or inherit its keys.
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const names = ["PATH", "HOME", "TMPDIR", "LANG", "LC_ALL", "PORT",
  "GEOBABELSEEKER_API_KEY", "BABELSEEKER_BETA_PASSWORD", "SESSION_SECRET", "DATABASE_URL"];
const env = Object.fromEntries(names.filter(key => process.env[key]).map(key => [key, process.env[key]]));
if (!env.GEOBABELSEEKER_API_KEY) throw new Error("Add GEOBABELSEEKER_API_KEY in this beta project's Secrets.");
if (!env.BABELSEEKER_BETA_PASSWORD || env.BABELSEEKER_BETA_PASSWORD.length < 12) {
  throw new Error("Add BABELSEEKER_BETA_PASSWORD (12+ characters) in this beta project's Secrets.");
}
if (!env.SESSION_SECRET || env.SESSION_SECRET.length < 32) {
  throw new Error("Add SESSION_SECRET (at least 32 characters) in this beta project's Secrets.");
}
if (!env.DATABASE_URL) throw new Error("Connect the beta project's shared PostgreSQL database.");
env.PORT ||= "3000";
env.BASE_PATH = "/";
env.NODE_ENV = "production";
env.BABELSEEKER_PREVIEW = "1";
env.BABELSEEKER_BETA = "1";
env.BABELSEEKER_MEDIA_DIR = path.join(root, "media/audio");
const child = spawn("pnpm", ["exec", "tsx", "server.ts"], { cwd: root, env, stdio: "inherit" });
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
child.on("exit", code => process.exit(code ?? 1));
