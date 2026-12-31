// Qunce synthetic test entry point, never included in the launcher.
using System;
namespace Qunce {
  internal static class StoreTest {
    public static int Main() {
      string key = "synthetic-marker-" + Guid.NewGuid().ToString();
      ModelStore.Save("one", "deepseek", "test", "", key);
      ModelStore.Save("two", "qwen", "test", "ws-test", key);
      ModelStore.Save("one", "ark", "test", "", key);
      ModelStore.Save("one", "ark", "updated", "", key);
      foreach (var provider in new [] { "glm", "kimi", "hunyuan", "qianfan", "minimax", "bailian", "siliconflow" }) {
        ModelStore.Save("three", provider, provider == "siliconflow" ? "tenant/model" : "test", "", key);
      }
      string folder = Environment.GetEnvironmentVariable("LOCALAPPDATA");
      string cli = System.IO.Path.Combine(folder, "codex.exe");
      System.IO.File.WriteAllText(cli, "test fixture - not an executable");
      foreach (var provider in new [] { "qodercn", "codebuddy" }) {
        string app = System.IO.Path.Combine(folder, ModelStore.Executable(provider));
        System.IO.File.Copy(cli, app);
        ModelStore.Save("three", provider, "test", "", key, app);
      }
      ModelStore.Save("two", "codex", "test", "", key, cli);
      try { ModelStore.Save("one", "claude", "test", "", key, cli); return 4; }
      catch (ArgumentException) {}
      try { ModelStore.Save("two", "codex", "test", "", key, "codex.cmd"); return 5; }
      catch (ArgumentException) {}
      try { ModelStore.Save("../owner", "ark", "test", "", key); return 2; }
      catch (ArgumentException) {}
      try { ModelStore.Save("one", "qwen", "test", "other.invalid/path", key); return 3; }
      catch (ArgumentException) {}
      return 0;
    }
  }
}
