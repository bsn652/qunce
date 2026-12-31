// Qunce. The local host pins the CLI and installs a turn-scoped gateway before opening a session.
import type { AdapterLaunchConfig } from "./adapter.js";

export function discussionPort(config: AdapterLaunchConfig): number | undefined {
  const fields = config.runtimeConfig;
  if (!fields || !("discussionPort" in fields)) return undefined;
  const port = fields.discussionPort;
  if (typeof port !== "number" || !Number.isInteger(port) || port < 1024 || port > 65535
    || !fields.command || fields.model.kind !== "named" || fields.mode !== "default" || config.sessionId
    || fields.environment !== undefined || ("provider" in fields && fields.provider?.kind !== "default")) {
    throw new Error("Invalid restricted discussion configuration");
  }
  return port;
}
