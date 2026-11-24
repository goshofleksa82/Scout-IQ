import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { readExecutionProfile } from "./execution-profile.mjs";

const [command, ...args] = process.argv.slice(2);
if (!["dev", "build"].includes(command)) throw new Error("Expected dev or build.");
const managedLinux = readExecutionProfile() === "managed-linux";

if (managedLinux && command === "build") {
  const result = spawnSync("bash", [
    fileURLToPath(new URL("./build-verified.sh", import.meta.url)), ...args,
  ], { stdio: "inherit" });
  if (result.error) throw result.error;
  process.exit(result.status ?? 1);
}

// Import in this process so the preview owner retains its PID and signals.
const useVite = managedLinux || command === "dev";
const cli = new URL(
  useVite ? "../node_modules/vite/bin/vite.js" : "../node_modules/vinext/dist/cli.js",
  import.meta.url,
);
// Older local run instructions used Next's --hostname spelling.
const forwarded = command === "dev"
  ? args.map((arg) => arg.replace(/^--hostname(?==|$)/, "--host"))
  : args;
const defaultPort = !managedLinux && command === "dev" &&
  !forwarded.some((arg) => /^(?:-p|--port)(?:=|$)/.test(arg))
  ? ["--port", "5173"] : [];
process.argv = [process.execPath, fileURLToPath(cli), command, ...defaultPort, ...forwarded];
await import(cli.href);
