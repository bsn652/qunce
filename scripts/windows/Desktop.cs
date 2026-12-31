// Qunce desktop host. Apache-2.0. The web application never receives native object access.
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
[assembly: AssemblyTitle("群策桌面版")]
[assembly: AssemblyCompany("Qunce")]
[assembly: AssemblyProduct("群策")]
[assembly: AssemblyVersion("0.4.1.0")]

internal sealed class Desktop : Form {
  [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int command);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  const string Origin = "http://localhost:3000";
  readonly string root = AppDomain.CurrentDomain.BaseDirectory;
  readonly bool original, verify, english;
  readonly WebView2 web = new WebView2();
  readonly Label status = new Label();
  readonly TaskCompletionSource<bool> ready = new TaskCompletionSource<bool>();
  Process server;
  bool closing, loaded;
  int result = 1;
  string T(string cn, string en) { return english ? en : cn; }

  static bool Internal(string address) {
    Uri uri;
    return Uri.TryCreate(address, UriKind.Absolute, out uri) && uri.GetLeftPart(UriPartial.Authority) == Origin &&
      String.IsNullOrEmpty(uri.UserInfo);
  }

  Desktop(string[] args) {
    original = Array.IndexOf(args, "--original") >= 0;
    verify = Array.IndexOf(args, "--verify") >= 0;
    english = Array.IndexOf(args, "--en") >= 0;
    Text = original ? T("群策 · 原工作区", "Qunce · Original workspace") : T("群策", "Qunce");
    Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
    StartPosition = FormStartPosition.CenterScreen;
    BackColor = Color.FromArgb(252, 249, 244);
    Font = new Font("Microsoft YaHei UI", 10);
    MinimumSize = new Size(720, 520);
    Size = new Size(Math.Min(1360, Screen.PrimaryScreen.WorkingArea.Width),
      Math.Min(900, Screen.PrimaryScreen.WorkingArea.Height));
    web.Dock = DockStyle.Fill;
    web.Visible = false;
    Controls.Add(web);
    status.Dock = DockStyle.Fill;
    status.Font = new Font(Font.FontFamily, 15);
    status.TextAlign = ContentAlignment.MiddleCenter;
    status.ForeColor = Color.FromArgb(39, 82, 72);
    status.Text = T("群策\r\n\r\n正在打开本地工作区…", "Qunce\r\n\r\nOpening your local workspace…");
    Controls.Add(status);
    var menu = new MenuStrip();
    menu.Font = Font;
    menu.BackColor = BackColor;
    menu.Items.Add(T("返回", "Back"), null, delegate { if (loaded && web.CanGoBack) web.GoBack(); });
    menu.Items.Add(T("刷新", "Reload"), null, delegate { if (loaded) web.Reload(); });
    menu.Items.Add(T("模型设置", "Model settings"), null, delegate { Launch("Qunce.exe", "config"); });
    menu.Items.Add(T("连接配置", "Connections"), null, delegate {
      if (!Directory.Exists(Path.Combine(root, "连接配置"))) Launch("Qunce.exe", "connectors");
      else Launch("连接配置", "");
    });
    menu.Items.Add(T("使用帮助", "Help"), null, delegate {
      var doc = Path.Combine(root, "docs", english ? "qunce-en.md" : "qunce-windows.md");
      Process.Start(Path.Combine(Environment.SystemDirectory, "notepad.exe"), "\"" + doc + "\"");
    });
    Controls.Add(menu);
    MainMenuStrip = menu;
    Shown += Start;
    FormClosing += Shutdown;
  }

  void Launch(string name, string args) {
    try { Process.Start(new ProcessStartInfo(Path.Combine(root, name), args) { WorkingDirectory = root, UseShellExecute = true }); }
    catch { MessageBox.Show(T("无法打开，请检查安装目录。", "Check your installation."), Text); }
  }

  async void Start(object sender, EventArgs args) {
    try {
      string script = Path.Combine(root, "scripts", "qunce.mjs");
      string node = Path.Combine(root, "node.exe");
      if (!File.Exists(node)) node = "node.exe";
      var info = new ProcessStartInfo(node, "\"" + script + "\" --desktop" + (original ? " --original" : ""));
      info.WorkingDirectory = root;
      info.UseShellExecute = false;
      info.CreateNoWindow = true;
      info.RedirectStandardInput = info.RedirectStandardOutput = info.RedirectStandardError = true;
      info.StandardOutputEncoding = Encoding.UTF8;
      foreach (string name in new [] { "NODE_OPTIONS", "NODE_PATH", "QUNCE_LANG" }) info.EnvironmentVariables.Remove(name);
      if (english) info.EnvironmentVariables["QUNCE_LANG"] = "en";
      server = new Process { StartInfo = info, EnableRaisingEvents = true };
      server.OutputDataReceived += delegate(object o, DataReceivedEventArgs line) {
        if (line.Data == "QUNCE_READY") ready.TrySetResult(true);
      };
      server.Exited += delegate {
        ready.TrySetResult(false);
        if (!closing && IsHandleCreated) BeginInvoke(new Action(delegate { if (!closing) Fail(); }));
      };
      server.Start();
      server.BeginOutputReadLine();
      server.BeginErrorReadLine();
      string storage = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Qunce",
        verify ? "DesktopTest-" + Guid.NewGuid().ToString("N") : original ? "OriginalView" : "DesktopView");
      var env = await CoreWebView2Environment.CreateAsync(null, storage);
      if (closing) return;
      await web.EnsureCoreWebView2Async(env);
      if (closing) return;
      var core = web.CoreWebView2;
      core.Settings.AreDevToolsEnabled = false;
      core.Settings.AreHostObjectsAllowed = false;
      core.Settings.IsWebMessageEnabled = false;
      core.Settings.IsPasswordAutosaveEnabled = false;
      core.Settings.IsGeneralAutofillEnabled = false;
      core.Settings.IsStatusBarEnabled = false;
      core.NavigationStarting += delegate(object o, CoreWebView2NavigationStartingEventArgs e) {
        if (!Internal(e.Uri)) e.Cancel = true;
      };
      core.NewWindowRequested += delegate(object o, CoreWebView2NewWindowRequestedEventArgs e) {
        e.Handled = true;
        if (Internal(e.Uri)) core.Navigate(e.Uri);
        else if (e.IsUserInitiated && e.Uri.StartsWith("https://", StringComparison.OrdinalIgnoreCase) &&
          MessageBox.Show(T("在系统浏览器中打开此链接？", "Open this link in your browser?") + "\n" + e.Uri,
            Text, MessageBoxButtons.YesNo) == DialogResult.Yes) {
          try { Process.Start(new ProcessStartInfo(e.Uri) { UseShellExecute = true }); } catch {}
        }
      };
      core.PermissionRequested += delegate(object o, CoreWebView2PermissionRequestedEventArgs e) {
        if (!Internal(e.Uri) || !e.IsUserInitiated) e.State = CoreWebView2PermissionState.Deny;
      };
      if (await Task.WhenAny(ready.Task, Task.Delay(300000)) != ready.Task || !ready.Task.Result) { Fail(); return; }
      if (closing) return;
      core.NavigationCompleted += Loaded;
      web.Visible = true;
      status.Visible = false;
      core.Navigate(Origin + "/sign-in");
      if (verify) { await Task.Delay(60000); if (!closing) Fail(); }
    } catch { Fail(); }
  }

  async void Loaded(object sender, CoreWebView2NavigationCompletedEventArgs args) {
    if (closing || loaded) return;
    if (!args.IsSuccess) { Fail(); return; }
    loaded = true;
    result = 0;
    if (!verify) { web.Focus(); return; }
    result = 2;
    try {
      for (int i = 0; i < 45 && !closing; i++) {
        string state = await web.CoreWebView2.ExecuteScriptAsync(
          "document.body.innerText.includes('登录') && !!document.querySelector('input') && document.documentElement.scrollWidth<=innerWidth");
        if (state == "true") { result = 0; break; }
        await Task.Delay(550);
      }
    } catch { result = 2; }
    if (!closing) Close();
  }

  void Fail() {
    if (closing) return;
    result = 3;
    if (!verify) {
      if (status.Tag != null) return;
      status.Tag = true;
      MessageBox.Show(T("本地服务或桌面组件未能启动。请关闭其他群策窗口，检查运行环境后再试。",
        "Close other Qunce instances and check the local service and desktop runtime."), Text);
    }
    Close();
  }

  void Shutdown(object sender, FormClosingEventArgs args) {
    if (closing) return;
    closing = true;
    web.Dispose();
    if (server == null) return;
    try {
      if (!server.HasExited) {
        server.StandardInput.WriteLine("stop");
        server.StandardInput.Close();
        if (!server.WaitForExit(14000)) result = 4;
      }
    } catch { result = 4; }
    server.Dispose();
  }

  [STAThread]
  static int Main(string[] args) {
    SetProcessDPIAware();
    bool first;
    using (var mutex = new Mutex(true, @"Local\QunceWorkspaceDesktop", out first)) {
      if (!first) {
        foreach (var other in Process.GetProcessesByName("QunceDesktop")) {
          var handle = other.MainWindowHandle;
          if (handle == IntPtr.Zero) continue;
          if (IsIconic(handle)) ShowWindow(handle, 9);
          SetForegroundWindow(handle);
        }
        return 5;
      }
      Application.EnableVisualStyles();
      Application.SetCompatibleTextRenderingDefault(false);
      using (var app = new Desktop(args)) { Application.Run(app); return app.result; }
    }
  }
}
