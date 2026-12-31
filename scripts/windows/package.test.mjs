import { strict as assert } from "node:assert"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { inspect, localConfig } from "./package.mjs"
import { buildEnvironment } from "./web.mjs"

test("local build strips cloud routes, production identifiers, schedules and staging bindings", () => {
  const local = localConfig([
    'name = "sample"', 'main = "src/index.ts"',
    "[[routes]]", 'pattern = "other.invalid/api/*"', "[observability]", "enabled = true",
    "[observability.logs]", "persist = true", "[[d1_databases]]", 'database_id = "private-cloud-id"',
    'migrations_dir = "../web/migrations"', "[[services]]", 'service = "peer"',
    "[vars]", 'ALOOK_HTML_PREVIEW_ORIGIN = "https://other.invalid"', "[triggers]", 'crons = ["* * * * *"]',
    "[env.staging]", 'name = "stage"', "[[env.staging.services]]", 'service = "stage-peer"',
  ].join("\r\n"))
  assert.doesNotMatch(local, /other\.invalid|staging|stage-peer|private-cloud-id|observability|crons|routes/)
  assert.match(local, /migrations_dir/)
  assert.match(local, /service = "peer"/)
  assert.match(local, /main = "index\.js"/)
  assert.match(local, /http:\/\/localhost:8796/)
  assert.throws(() => localConfig('main = "unrecognized.js"'))
})

test("archive audit rejects state, logs and keys even when nested", t => {
  const dir = mkdtempSync(join(tmpdir(), "qunce-package-"))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const sub = join(dir, "nested")
  mkdirSync(sub)
  writeFileSync(join(dir, "README.md"), "docs")
  writeFileSync(join(dir, "qunce-worker.env"), "# empty")
  assert.equal(inspect(dir), 2)
  for (const name of [".env.private", ".dev.vars", "vault.dpapi", "disk.sqlite", "worker.log", "service.keys", "cert.pem", ".git"]) {
    const file = join(sub, name)
    writeFileSync(file, "sample")
    assert.throws(() => inspect(dir), /Unexpected local data/)
    rmSync(file)
  }
})

test("build tools inherit neither model secrets nor runtime flags", () => {
  const vars = buildEnvironment()
  assert.equal(vars.WRANGLER_SEND_METRICS, "false")
  assert.equal(vars.WRANGLER_WRITE_LOGS, "false")
  assert.equal(vars.NEXT_TELEMETRY_DISABLED, "1")
  for (const key of ["NODE_OPTIONS", "CLOUDFLARE_API_TOKEN", "BETTER_AUTH_SECRET", "OPENAI_API_KEY", "DEEPSEEK_API_KEY"]) {
    assert.equal(vars[key], undefined)
  }
})
