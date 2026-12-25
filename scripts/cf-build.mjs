// Builds the Cloudflare Worker into .open-next.
//
// The adapter copies every .env file into the Worker it uploads, so .env.local is set aside
// while it runs. The build still gets those values, as ordinary environment variables.
// The live site gets its own with "wrangler secret put" and from "vars" in wrangler.json.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, renameSync } from "node:fs";

const file = ".env.local";
const aside = ".env.local.aside";

if (existsSync(aside)) {
  console.error(`${aside} is left over from a build that was stopped. Rename it back to ${file} and try again.`);
  process.exit(1);
}

// Canonical links, the sitemap and link previews are written at build time, so they need the live address.
process.env.APP_URL = JSON.parse(readFileSync("wrangler.json", "utf8")).vars.APP_URL;

const hidden = existsSync(file);
if (hidden) {
  process.loadEnvFile(file);
  renameSync(file, aside);
}
const restore = () => {
  if (hidden && existsSync(aside)) renameSync(aside, file);
};
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    restore();
    process.exit(1);
  });
}

let status = 1;
try {
  status = spawnSync("opennextjs-cloudflare", ["build"], { stdio: "inherit", shell: true }).status ?? 1;
} finally {
  restore();
}
process.exit(status);
