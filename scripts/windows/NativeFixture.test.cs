// Qunce synthetic protocol peer, built only by local tests in a disposable profile.
using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;

namespace Qunce {
  internal static class NativeFixture {
    static void Stage(string stage) {
      var bin = System.Reflection.Assembly.GetExecutingAssembly().Location;
      File.AppendAllText(bin + ".trace", stage + " ");
    }
    static JavaScriptSerializer json = new JavaScriptSerializer();
    static void Send(object data) { Stage("send"); Console.WriteLine(json.Serialize(data)); Console.Out.Flush(); }
    static string Env(string key) { return Environment.GetEnvironmentVariable(key); }

    static bool Post(string origin, bool claude) {
      Stage("post");
      if (!Regex.IsMatch(origin, @"\Ahttp://127\.0\.0\.1:\d+\z")) return false;
      string token = Env(claude ? "ANTHROPIC_API_KEY" : "QUNCE_TURN_TOKEN");
      if (token == null || !Regex.IsMatch(token, @"\A[0-9a-f]{64}\z")) return false;
      var request = (HttpWebRequest)WebRequest.Create(origin + (claude ? "/v1/messages?beta=true" : "/v1/responses"));
      request.Method = "POST";
      request.Proxy = null;
      request.AllowAutoRedirect = false;
      request.Timeout = 5000;
      request.ContentType = "application/json";
      request.Headers[claude ? "x-api-key" : "Authorization"] = (claude ? "" : "Bearer ") + token;
      var messages = new[] { new { role = "user", content = "test" } };
      byte[] body = Encoding.UTF8.GetBytes(json.Serialize(new { model = "test", input = messages, messages, stream = true }));
      request.ContentLength = body.Length;
      using (var writer = request.GetRequestStream()) writer.Write(body, 0, body.Length);
      using (var response = request.GetResponse())
      using (var reader = new StreamReader(response.GetResponseStream())) return reader.ReadToEnd().Contains("fixture");
    }

    static int Acp(string[] args) {
      string name = Path.GetFileNameWithoutExtension(System.Reflection.Assembly.GetExecutingAssembly().Location);
      string provider = name == "qoderclicn" ? "qodercn" : "codebuddy";
      bool cn = provider == "qodercn";
      int tools = Array.IndexOf(args, "--tools");
      if (tools < 0 || args[tools + 1] != "" || Array.IndexOf(args, "--strict-mcp-config") < 0) return 20;
      if (Env(cn ? "QODERCN_PERSONAL_ACCESS_TOKEN" : "CODEBUDDY_API_KEY") != "synthetic-" + provider) return 21;
      if (Env(cn ? "CODEBUDDY_API_KEY" : "QODERCN_PERSONAL_ACCESS_TOKEN") != null) return 22;
      if (!cn && Env("CODEBUDDY_INTERNET_ENVIRONMENT") != "internal") return 23;
      if (Directory.GetFileSystemEntries(Environment.CurrentDirectory).Length != 0) return 24;
      string line;
      int count = 0;
      const string sid = "fixture";
      const string version = "2.0";
      while ((line = Console.ReadLine()) != null) {
        var request = json.Deserialize<Dictionary<string, object>>(line);
        var id = request["id"];
        string method = (string)request["method"];
        if (method == "initialize") Send(new { jsonrpc = version, id, result = new { protocolVersion = 1 } });
        else if (method == "session/new") Send(new { jsonrpc = version, id, result = new { sessionId = sid } });
        else if (method == "session/prompt") {
          count++;
          if (line.Contains("deny-request")) {
            Send(new { jsonrpc = version, id = 58, method = "session/request_permission", @params = new {} });
            continue;
          }
          if (line.Contains("no-answer")) continue;
          foreach (string session in new [] { "other", sid }) {
            string text = session == sid ? provider + "-" + count : "unrelated";
            if (line.Contains("reflect-key")) text = "synthetic-" + provider;
            Send(new { jsonrpc = version, method = "session/update", @params = new { sessionId = session,
              update = new { sessionUpdate = "agent_message_chunk", content = new { type = "text", text } } } });
          }
          Send(new { jsonrpc = version, id, result = new { stopReason = "end_turn" } });
        } else return 25;
      }
      return 0;
    }

    public static int Main(string[] args) {
      Stage("start");
      Console.InputEncoding = new UTF8Encoding(false);
      Console.OutputEncoding = new UTF8Encoding(false);
      if (Env("QUNCE_TEST_SECRET") != null || Env("OPENAI_API_KEY") != null) return 10;
      var all = String.Join(" ", args);
      bool claude = Array.IndexOf(args, "--bare") >= 0;
      if (all.Contains("danger") || all.Contains("bypass") || all.Contains("synthetic-")) return 11;
      if (Array.IndexOf(args, "--acp") >= 0) return Acp(args);
      string origin;
      if (claude) {
        int tools = Array.IndexOf(args, "--tools");
        if (tools < 0 || args[tools + 1] != "" || !all.Contains("dontAsk") ||
            !all.Contains("--strict-mcp-config") || !all.Contains("--no-session-persistence")) return 12;
        origin = Env("ANTHROPIC_BASE_URL");
      } else {
        if (!all.Contains("shell_tool=false") || !all.Contains("read-only") || !all.Contains("web_search=") ||
            !all.Contains("app-server") || !all.Contains("stdio://") || !all.Contains("ephemeral")) return 13;
        origin = Regex.Match(all, @"http://127\.0\.0\.1:\d+").Value;
      }
      int turn = 0;
      string line;
      const string sid = "qunce-test";
      Stage("ready");
      while ((line = Console.ReadLine()) != null) {
        Stage("line");
        var packet = json.Deserialize<Dictionary<string, object>>(line);
        if (claude) {
          if (!packet.ContainsKey("uuid")) return 14;
          var uuid = packet["uuid"];
          if (++turn == 1) Send(new { type = "system", subtype = "init", session_id = sid });
          Send(new { type = "user", isReplay = true, uuid, session_id = sid, message = packet["message"] });
          if (!Post(origin, true)) return 15;
          Send(new { type = "assistant", session_id = sid, message = new { role = "assistant", content = new[] { new { type = "text", text = "claude-" + turn } } } });
          Send(new { type = "result", subtype = "success", session_id = sid, user_message_uuid = uuid, duration_ms = 40 });
          continue;
        }
        var method = (string)packet["method"];
        if (method == "initialize") Send(new { id = packet["id"], result = new { userAgent = "local-fixture" } });
        else if (method == "thread/start") {
          var p = (Dictionary<string, object>)packet["params"];
          if ((string)p["sandbox"] != "read-only" || !(bool)p["ephemeral"] || (string)p["approvalPolicy"] != "never") return 16;
          Send(new { jsonrpc = "2.0", id = packet["id"], result = new { thread = new { id = sid } } });
        } else if (method == "turn/start") {
          string tid = "turn-" + (++turn);
          var started = new { id = tid, status = "inProgress" };
          Send(new { jsonrpc = "2.0", id = packet["id"], result = new { turn = started } });
          Send(new { jsonrpc = "2.0", method = "turn/started", @params = new { threadId = sid, turn = started } });
          if (!Post(origin, false)) return 17;
          Send(new { jsonrpc = "2.0", method = "item/agentMessage/delta", @params = new { threadId = sid, turnId = tid, itemId = "i" + turn, delta = "codex-" + turn } });
          Send(new { jsonrpc = "2.0", method = "turn/completed", @params = new { threadId = sid, turn = new { id = tid, status = "completed" } } });
        } else if (method != "initialized") return 18;
      }
      return 0;
    }
  }
}
