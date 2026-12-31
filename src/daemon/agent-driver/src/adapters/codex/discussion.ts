// Qunce. Only the local broker can authorize a Responses request. No credentials in argv or config files.
export function discussionArgs(port: number): string[] {
  const settings = [
    'cli_auth_credentials_store="ephemeral"',
    'model_provider="qunce"',
    `model_providers.qunce={ name="Qunce", base_url="http://127.0.0.1:${port}/v1", env_key="QUNCE_TURN_TOKEN", wire_api="responses", supports_websockets=false, request_max_retries=0, stream_max_retries=0 }`,
    'sandbox_mode="read-only"', 'approval_policy="never"', 'web_search="disabled"',
    'shell_environment_policy.inherit="none"', 'history.persistence="none"', 'project_doc_max_bytes=0',
    "features.shell_tool=false", "features.shell_snapshot=false", "features.apps=false",
    "features.multi_agent=false", "features.hooks=false", "mcp_servers={}", "analytics.enabled=false",
  ];
  return [...settings.flatMap(value => ["-c", value]), "app-server", "--listen", "stdio://"];
}

export function discussionThread() {
  return { sandbox: "read-only", sandbox_mode: "read-only", ephemeral: true };
}
