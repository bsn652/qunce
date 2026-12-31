// Qunce local Windows launcher and credential helper. Apache-2.0.
using System;
using System.Diagnostics;
using System.IO;
using System.Collections.Generic;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;
using System.Reflection;

[assembly: AssemblyTitle("群策 Qunce")]
[assembly: AssemblyCompany("Qunce")]
[assembly: AssemblyProduct("群策")]
[assembly: AssemblyDescription("本地协作空间")]
[assembly: AssemblyVersion("0.4.1.0")]

namespace Qunce {
  internal static class ModelStore {
    internal static bool IsCommand(string provider) {
      return provider == "codex" || provider == "claude" || provider == "qodercn" || provider == "codebuddy";
    }
    internal static string Executable(string provider) {
      return (provider == "qodercn" ? "qoderclicn" : provider) + ".exe";
    }
    internal static void Validate(string owner, string provider, string model, string workspace) {
      if (owner == null || !Regex.IsMatch(owner, @"\A[A-Za-z0-9_-]{1,128}\z") ||
          (!IsCommand(provider) && Array.IndexOf(new [] { "deepseek", "qwen", "ark", "glm", "kimi", "minimax", "hunyuan", "qianfan", "siliconflow", "bailian" }, provider) < 0) ||
          model == null || !Regex.IsMatch(model, provider == "siliconflow"
            ? @"\A[A-Za-z0-9][A-Za-z0-9._:-]{0,62}(/[A-Za-z0-9][A-Za-z0-9._:-]{0,63})?\z"
            : provider == "bailian" ? @"\A[A-Za-z0-9_-]{1,128}\z" : @"\A[a-zA-Z0-9._:-]{1,128}\z") ||
          (provider == "qwen" && (workspace == null || !Regex.IsMatch(workspace, @"\A[a-z0-9][a-z0-9-]{0,61}[a-z0-9]\z"))))
        throw new ArgumentException();
    }

    internal static string VerifyProgram(string provider, string path) {
      if (String.IsNullOrEmpty(path) || !Regex.IsMatch(path, @"\A[a-zA-Z]:\\") ||
          Path.GetFullPath(path) != path || !String.Equals(Path.GetFileName(path), Executable(provider), StringComparison.OrdinalIgnoreCase) ||
          new DriveInfo(Path.GetPathRoot(path)).DriveType != DriveType.Fixed ||
          (File.GetAttributes(path) & FileAttributes.ReparsePoint) != 0) throw new ArgumentException();
      using (var stream = File.OpenRead(path))
      using (var sha = SHA256.Create()) {
        return BitConverter.ToString(sha.ComputeHash(stream)).Replace("-", "").ToLowerInvariant();
      }
    }

    internal static void Save(string owner, string provider, string model, string workspace, string key, string command = "") {
      Validate(owner, provider, model, workspace);
      if (key == null || !Regex.IsMatch(key, @"\A[!-~]{8,512}\z")) throw new ArgumentException();
      var home = Environment.GetEnvironmentVariable("LOCALAPPDATA");
      if (String.IsNullOrEmpty(home) || !Path.IsPathRooted(home)) throw new IOException();
      var folder = Path.Combine(home, "Qunce", "models");
      Directory.CreateDirectory(folder);
      var file = Path.Combine(folder, owner + "." + provider + ".dpapi");
      var record = new Dictionary<string, string> {
        {"owner", owner}, {"provider", provider}, {"model", model},
        {"workspace", provider == "qwen" ? workspace : ""}, {"key", key}
      };
      if (IsCommand(provider)) {
        if (!Regex.IsMatch(model, @"\A[A-Za-z0-9]")) throw new ArgumentException();
        record.Add("command", command);
        record.Add("digest", VerifyProgram(provider, command));
      }
      var bytes = Encoding.UTF8.GetBytes(new JavaScriptSerializer().Serialize(record));
      try {
        var protectedBytes = ProtectedData.Protect(bytes, null, DataProtectionScope.CurrentUser);
        var tmp = Path.Combine(folder, Guid.NewGuid().ToString("N") + ".tmp");
        File.WriteAllBytes(tmp, protectedBytes);
        if (File.Exists(file)) File.Replace(tmp, file, null);
        else File.Move(tmp, file);
      } finally {
        Array.Clear(bytes, 0, bytes.Length);
        record.Clear();
      }
    }
  }

  internal static class Launcher {
    private static bool english;
    private static string T(string zh, string en) { return english ? en : zh; }

    private static string Prompt(string zh, string en) {
      Console.Write(T(zh, en) + "  ");
      var value = Console.ReadLine();
      if (value == null) throw new OperationCanceledException();
      return value.Trim();
    }

    private static string Secret() {
      if (Console.IsInputRedirected) throw new OperationCanceledException();
      Console.WriteLine(T("请输入密钥，输入内容不会显示。回车保存，退出键取消。", "Enter the key. Input is hidden. Press Enter to save or Escape to cancel."));
      char[] input = new char[512];
      int length = 0;
      try {
        while (true) {
          ConsoleKeyInfo key = Console.ReadKey(true);
          if (key.Key == ConsoleKey.Escape) throw new OperationCanceledException();
          if (key.Key == ConsoleKey.Enter) return new string(input, 0, length);
          if (key.Key == ConsoleKey.Backspace) {
            if (length > 0) input[--length] = '\0';
          } else if (key.KeyChar >= 32) {
            if (length == input.Length) throw new ArgumentException();
            input[length++] = key.KeyChar;
          }
        }
      } finally { Array.Clear(input, 0, input.Length); }
    }

    private static int Configure() {
      Console.WriteLine(T("从群聊的「模型讨论 → 模型配置指南」查看本地账号标识。", "Find your local account ID in Model discussion > Model setup guide."));
      string owner = Prompt("本地账号标识", "Local account ID");
      Console.WriteLine(T("模型服务　1 深度求索　2 通义千问　3 智谱　6 月之暗面　7 稀宇科技　8 腾讯混元　9 百度千帆　10 硅基流动",
                          "Models  1 DeepSeek  2 Qwen  3 Zhipu GLM  6 Kimi  7 MiniMax  8 Tencent Hunyuan  9 Baidu Qianfan  10 SiliconFlow"));
      Console.WriteLine(T("本机程序　4 科德克斯　5 克劳德编程助手　11 阿里编程助手（原通义灵码）　12 腾讯编程助手",
                          "Local agents  4 Codex CLI  5 Claude Code  11 Qoder CN CLI  12 CodeBuddy China"));
      Console.WriteLine(T("云端应用　13 阿里百炼智能体（北京）", "Cloud apps  13 Bailian Agent (Beijing)"));
      string[] ids = { "", "deepseek", "qwen", "glm", "codex", "claude", "kimi", "minimax", "hunyuan", "qianfan", "siliconflow", "qodercn", "codebuddy", "bailian" };
      int index;
      if (!Int32.TryParse(Prompt("选择成员编号", "Select a number"), out index) || index < 1 || index >= ids.Length) throw new ArgumentException();
      string provider = ids[index];
      if (provider == "glm") Console.WriteLine(T("仅使用智谱通用开放平台密钥，请勿使用编程套餐。", "Use the standard Zhipu API, not a coding subscription."));
      if (provider == "bailian") Console.WriteLine(T("仅使用你有权调用且不执行外部操作的文字应用。", "Only use an authorized text app without external actions."));
      string model = provider == "bailian" ? Prompt("已发布应用标识", "Published application ID") : Prompt("已开通的模型标识", "Enabled model ID");
      string workspace = provider == "qwen" ? Prompt("北京地域工作空间标识", "Beijing workspace ID") : "";
      ModelStore.Validate(owner, provider, model, workspace);
      string program = "";
      if (ModelStore.IsCommand(provider)) {
        Console.WriteLine(T("试验功能。仅限你信任的官方命令行程序，使用独立接口密钥，可能产生费用。不会复用桌面登录。", "Experimental. Use only an official CLI you trust and your own billable API key. Desktop logins are not reused."));
        if (provider == "qodercn") Console.WriteLine(T("请使用阿里中国版命令行程序及专用个人访问令牌。", "Use qoderclicn.exe and a dedicated China PAT."));
        if (provider == "codebuddy") Console.WriteLine(T("请使用腾讯中国版命令行程序及专用密钥。", "Use codebuddy.exe and a dedicated China API key."));
        program = Prompt("输入官方程序的本机完整路径", "Enter the full path to the official CLI executable").Trim('"');
        ModelStore.VerifyProgram(provider, program);
      }
      ModelStore.Save(owner, provider, model, workspace, Secret(), program);
      Console.WriteLine(T("已使用当前系统账号加密保存。重启群策后生效。", "Encrypted for the current Windows user. Restart Qunce to apply."));
      return 0;
    }

    private static int Open() {
      string file = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "QunceDesktop.exe");
      if (!File.Exists(file)) return Start(false);
      Process.Start(new ProcessStartInfo(file, english ? "--en" : "") { UseShellExecute = false });
      return 0;
    }

    private static int Start(bool check, bool configs = false) {
      var root = AppDomain.CurrentDomain.BaseDirectory;
      if (!File.Exists(Path.Combine(root, "scripts", "qunce.mjs"))) {
        var development = Path.GetFullPath(Path.Combine(root, "..", ".."));
        if (Path.GetFullPath(root).TrimEnd(Path.DirectorySeparatorChar) != Path.Combine(development, ".wrangler", "qunce-bin") ||
            !File.Exists(Path.Combine(development, "scripts", "qunce.mjs"))) throw new IOException();
        root = development;
      }
      bool portable = File.Exists(Path.Combine(root, "qunce-release.json"));
      if (!portable && (!File.Exists(Path.Combine(root, "node_modules", "wrangler", "bin", "wrangler.js")) ||
          !File.Exists(Path.Combine(root, "src", "web", "node_modules", "next", "dist", "bin", "next")))) {
        Console.WriteLine(T("尚未安装依赖。请先按安装说明在本目录执行以下命令。", "Install the dependencies from this directory first."));
        Console.WriteLine("corepack.cmd pnpm install --frozen-lockfile");
        return 2;
      }
      var start = new ProcessStartInfo("node.exe", configs ? "scripts/discussion/mcp-stdio.mjs --configs" : check ? "scripts/qunce.mjs --check" : "scripts/qunce.mjs");
      start.WorkingDirectory = root;
      start.UseShellExecute = false;
      start.EnvironmentVariables.Remove("NODE_OPTIONS");
      start.EnvironmentVariables.Remove("NODE_PATH");
      if (english) start.EnvironmentVariables["QUNCE_LANG"] = "en";
      using (var child = Process.Start(start)) {
        Console.CancelKeyPress += delegate(object sender, ConsoleCancelEventArgs e) { e.Cancel = true; };
        child.WaitForExit();
        if (configs && child.ExitCode == 0) Console.WriteLine(Path.Combine(root, "连接配置"));
        return child.ExitCode;
      }
    }

    public static int Main(string[] args) {
      Console.OutputEncoding = new UTF8Encoding(false);
      int offset = args.Length > 0 && args[0] == "--en" ? 1 : 0;
      english = offset == 1;
      bool menu = args.Length == offset;
      try {
        if (args.Length > offset + 1) throw new ArgumentException();
        string command = menu ? "" : args[offset];
        if (menu) {
          Console.WriteLine(T("群策　·　本地协作空间", "Qunce · Local workspace"));
          command = Prompt("1 启动　2 配置模型　3 检查环境　4 生成客户端配置　0 退出", "1 Start   2 Configure models   3 Check   4 Generate client configs   0 Exit");
        }
        if (command == "4" || command == "connectors") return Start(false, true);
        if (command == "open" || command == "1") return Open();
        if (command == "0") return 0;
        if (command == "--version") { Console.WriteLine("Qunce 0.4.1"); return 0; }
        if (command == "start") return Start(false);
        if (command == "3" || command == "check") return Start(true);
        if (command == "2" || command == "config") return Configure();
        throw new ArgumentException();
      } catch (OperationCanceledException) {
        Console.WriteLine(T("已取消。", "Cancelled."));
        return 1;
      } catch (ArgumentException) {
        Console.Error.WriteLine(T("输入无效。请检查账号标识、模型、工作空间和密钥格式。", "Check the account ID, model, workspace and key format."));
        return 2;
      } catch (Exception) {
        Console.Error.WriteLine(T("无法完成操作。请检查当前系统账号、文件权限及运行环境。", "Check the Windows account, file permissions and runtime."));
        return 3;
      } finally {
        if (menu && !Console.IsInputRedirected) {
          Console.WriteLine(T("按任意键关闭。", "Press a key to close."));
          Console.ReadKey(true);
        }
      }
    }
  }
}
