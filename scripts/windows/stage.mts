// Qunce. Retain the upstream public asset cache, web identity and schema checks.
import { createRequire } from "node:module"
import { join, resolve } from "node:path"
import { readdirSync, realpathSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { stageServiceWorker } from "../../src/web/scripts/stage-service-worker"

const root = fileURLToPath(new URL("../../", import.meta.url))
const id = process.argv[2]
if (!/^local-web-[a-zA-Z0-9]{6}$/.test(id)) throw new Error("Missing isolated Web build")
const web = resolve(root, ".wrangler", id, "src/web")
const require = createRequire(realpathSync(resolve(root, "node_modules/wrangler/package.json")))
const media = join(web, "out/_next/static/media")
// Turbopack may emit this URL as a raw TypeScript asset rather than an executable worker.
for (const name of readdirSync(media)) {
  if (!/^community-image\.worker\.[\w.-]+\.ts$/.test(name)) continue
  await require("esbuild").build({
    entryPoints: [join(web, "src/lib/community-image.worker.ts")],
    outfile: join(media, name),
    bundle: true,
    minify: true,
    platform: "browser",
    format: "esm",
    sourcemap: false,
  })
}
await stageServiceWorker(web)
