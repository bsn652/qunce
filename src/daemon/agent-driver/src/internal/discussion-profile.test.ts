import { describe, expect, it } from "vitest";
import { buildClaudeArgs } from "../adapters/claude/launch.js";
import { discussionArgs, discussionThread } from "../adapters/codex/discussion.js";
import type { ClaudeConfig } from "../contract.js";
import { discussionPort } from "./discussion-profile.js";
import { resolveWindowsJobAssemblyPath } from "./windows-job-supervisor.js";

const config: ClaudeConfig = {
  model: { kind: "named", name: "text-model" }, mode: "default", provider: { kind: "default" },
  command: "claude.exe", discussionPort: 45127,
};

describe("restricted discussion sessions", () => {
  it("keeps the normal session distinct from explicit text mode", () => {
    expect(discussionPort({})).toBeUndefined();
    expect(discussionPort({ runtimeConfig: config })).toBe(45127);
    const args = buildClaudeArgs({ runtimeConfig: config });
    expect(args).toContain("--bare");
    expect(args).toContain("--strict-mcp-config");
    expect(args).toContain("--disable-slash-commands");
    expect(args).toContain("--no-session-persistence");
    expect(args).toContain("--tools");
    expect(args[args.indexOf("--tools") + 1]).toBe("");
    expect(args[args.indexOf("--permission-mode") + 1]).toBe("dontAsk");
    expect(args.join(" ")).not.toMatch(/dangerous|bypass/);
  });

  it("uses a memory-only Codex profile and a fixed local provider", () => {
    const args = discussionArgs(45127).join(" ");
    expect(args).toContain('base_url="http://127.0.0.1:45127/v1"');
    expect(args).toContain('cli_auth_credentials_store="ephemeral"');
    expect(args).toContain("features.shell_tool=false");
    expect(args).toContain("features.apps=false");
    expect(args).toContain('shell_environment_policy.inherit="none"');
    expect(args).toContain('web_search="disabled"');
    expect(args).toContain("app-server --listen stdio://");
    expect(args).not.toMatch(/dangerous|danger-full-access/);
    expect(discussionThread()).toEqual({ sandbox: "read-only", sandbox_mode: "read-only", ephemeral: true });
  });

  it.each([0, 1023, 65536, NaN, 3434.5])("rejects a malformed discussion port %s", discussionPortValue => {
    expect(() => buildClaudeArgs({ runtimeConfig: { ...config, discussionPort: discussionPortValue } })).toThrow();
  });

  it("rejects prior sessions, arbitrary environment and endpoint overrides", () => {
    expect(() => buildClaudeArgs({ runtimeConfig: config, sessionId: "old-session" })).toThrow();
    for (const invalid of [
      { model: { kind: "default" } }, { mode: "fast" }, { command: "" }, { environment: { HOME: "other" } },
      { provider: { kind: "custom_endpoint", apiUrl: "https://invalid.example", apiKey: "unused" } },
    ] as const) {
      expect(() => buildClaudeArgs({ runtimeConfig: { ...config, ...invalid } })).toThrow();
    }
  });

  it("isolates the Windows cache from the upstream installation", () => {
    const env = { LOCALAPPDATA: "D:\\test" };
    const path = resolveWindowsJobAssemblyPath(env, "x64", "Qunce");
    expect(path).toContain("D:\\test\\Qunce\\cache\\win-job");
    expect(path).not.toBe(resolveWindowsJobAssemblyPath(env, "x64"));
  });
});
