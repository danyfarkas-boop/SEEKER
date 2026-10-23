import { spawnSync } from "node:child_process";

const config = ["playwright", "test", "--config", "preview/playwright.config.ts"];

function run(args, env, step) {
  const result = spawnSync("pnpm", args, { stdio: "inherit", env });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${step} failed with exit code ${result.status ?? "unknown"}.`);
}

const rootEnv = { ...process.env, BASE_PATH: "/" };
const subdirectoryEnv = { ...process.env, BASE_PATH: "/play/" };
let exitCode = 0;

try {
  run(["run", "build"], rootEnv, "Root-path production build");
  run(["exec", ...config], rootEnv, "Root-path browser tests");

  run(["run", "build"], subdirectoryEnv, "Subdirectory production build");
  run(["exec", ...config, "--grep", "@subdirectory"], subdirectoryEnv, "Subdirectory browser test");
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  exitCode = 1;
} finally {
  try {
    run(["run", "build"], rootEnv, "Restore root-path production build");
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    exitCode = 1;
  }
}

process.exit(exitCode);
