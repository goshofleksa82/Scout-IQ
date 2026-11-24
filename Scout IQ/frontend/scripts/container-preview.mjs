import { spawn } from "node:child_process";
const origin = process.env.SCOUTIQ_API_ORIGIN;
if (!origin) throw new Error("SCOUTIQ_API_ORIGIN is required");
const url = new URL(origin);
if (url.username || url.password || !["http:", "https:"].includes(url.protocol))
  throw new Error("Invalid API origin");
const args = [
  "--import",
  "./scripts/sites-env.mjs",
  "./node_modules/wrangler/bin/wrangler.js",
  "dev",
  "--config",
  "dist/server/wrangler.json",
  "--local",
  "--ip",
  "0.0.0.0",
  "--port",
  "8080",
  "--inspector-port",
  "0",
  "--var",
  `SCOUTIQ_API_ORIGIN:${url.origin}`,
  "--var",
  `SCOUTIQ_DATASET_LABEL:${process.env.SCOUTIQ_DATASET_LABEL || "Container integration sandbox"}`,
];
const child = spawn(process.execPath, args, { stdio: "inherit" });
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => child.kill(signal));
child.on("exit", (code) => process.exit(code ?? 1));
