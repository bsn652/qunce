// Qunce group discussion controls.
import { afterEach, describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen, waitFor } from "@/test/react-dom-harness"
import { LanguagePicker, LanguageProvider } from "@/i18n/locale"
import { DiscussionPanel } from "./model-discussion"

const data = { viewer: "本地用户", available: [], history: [], task: null, active: null }
const panel = <LanguageProvider><DiscussionPanel room="abc" /></LanguageProvider>
afterEach(() => { vi.unstubAllGlobals() })

describe("模型讨论", () => {
  it("未配置时不显示英文、密钥输入框或可用模型按钮", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json(data)))
    const { container } = render(panel)
    await screen.findByText("尚未配置模型")
    expect(container.textContent).not.toMatch(/[a-z]/i)
    for (const text of ["智谱", "月之暗面", "稀宇科技", "百度千帆", "腾讯混元", "硅基流动", "百炼智能体", "阿里编程助手", "腾讯编程助手", "腾讯工作助理", "字节编程助手", "文心快码"]) {
      expect(container.textContent).toContain(text)
    }
    expect(container.textContent).not.toContain("豆包")
    expect(container.querySelector("input")).toBeNull()
    expect(screen.queryByText("发起讨论")).toBeNull()
  })
  it("客户端配对后仍需勾选，配对码只以请求正文提交", async () => {
    const fetcher = vi.fn(async (_url: string, init: RequestInit) => Response.json({
      ...data, available: init.method === "POST" ? ["comate"] : [],
    }))
    vi.stubGlobal("fetch", fetcher)
    render(panel)
    fireEvent.click(await screen.findByText("配对客户端"))
    fireEvent.change(screen.getByLabelText("桌面客户端"), { target: { value: "comate" } })
    fireEvent.change(screen.getByLabelText("配对码"), { target: { value: "12345678" } })
    fireEvent.click(screen.getByText("配对"))
    await waitFor(() => expect(fetcher).toHaveBeenCalledWith("/qunce/rooms/abc", expect.objectContaining({
      method: "POST", body: JSON.stringify({ action: "pair", provider: "comate", code: "12345678" }),
    })))
  })
  it("国内编程助手和新增服务需要显式选择，切换语言不改变身份和主持人", async () => {
    const available = ["qodercn", "glm", "codebuddy", "kimi", "minimax", "siliconflow", "bailian", "hunyuan", "qianfan"]
    const fetcher = vi.fn(async () => Response.json({ ...data, available }))
    vi.stubGlobal("fetch", fetcher)
    render(<LanguageProvider><LanguagePicker /><DiscussionPanel room="abc" /></LanguageProvider>)
    expect(await screen.findByLabelText("智谱")).not.toBeChecked()
    for (const name of ["智谱", "阿里编程助手", "腾讯编程助手", "百炼智能体"]) {
      fireEvent.click(screen.getByLabelText(name))
    }
    fireEvent.change(screen.getByLabelText("主持人"), { target: { value: "qodercn" } })
    fireEvent.click(screen.getByRole("button", { name: "@智谱" }))
    fireEvent.change(screen.getByRole("combobox", { name: /界面语言/ }), { target: { value: "en" } })
    expect(screen.getByLabelText("Qoder CN")).toBeChecked()
    expect(screen.getByLabelText("CodeBuddy")).toBeChecked()
    expect(screen.getByLabelText("Zhipu GLM")).toBeChecked()
    expect(screen.getByLabelText("Kimi")).not.toBeChecked()
    fireEvent.click(screen.getByLabelText(/I agree to send/))
    fireEvent.click(screen.getByRole("button", { name: "Start discussion" }))
    await waitFor(() => expect(fetcher).toHaveBeenCalledWith("/qunce/rooms/abc", expect.objectContaining({
      method: "POST", body: expect.stringContaining('"host":"qodercn"'),
    })))
    fireEvent.change(screen.getByRole("combobox", { name: /Language/ }), { target: { value: "zh-CN" } })
  })
  it("本机智能体需要单独勾选，别名支持中英文切换", async () => {
    const snapshot = { ...data, available: ["deepseek", "qwen", "ark", "codex", "claude"] }
    vi.stubGlobal("fetch", vi.fn(async () => Response.json(snapshot)))
    render(<LanguageProvider><LanguagePicker /><DiscussionPanel room="abc" /></LanguageProvider>)
    expect(await screen.findByLabelText("科德克斯")).not.toBeChecked()
    expect(screen.getByLabelText("克劳德编程助手")).not.toBeChecked()
    fireEvent.click(screen.getByLabelText("科德克斯"))
    fireEvent.click(screen.getByRole("button", { name: "@科德克斯" }))
    expect(screen.getByRole("textbox")).toHaveValue("@科德克斯 ")
    fireEvent.change(screen.getByRole("combobox", { name: /界面语言/ }), { target: { value: "en" } })
    expect(screen.getByLabelText("Codex CLI")).toBeChecked()
    expect(screen.getByLabelText("Claude Code")).not.toBeChecked()
    fireEvent.change(screen.getByRole("combobox", { name: /Language/ }), { target: { value: "zh-CN" } })
  })
  it("只在确认外发后可提交，并禁止单人辩论", async () => {
    const snapshot = { ...data, available: ["qwen", "deepseek"] }
    const fetcher = vi.fn(async () => Response.json(snapshot))
    vi.stubGlobal("fetch", fetcher)
    render(panel)
    const start = await screen.findByRole("button", { name: "发起讨论" })
    fireEvent.click(screen.getByRole("button", { name: "@通义千问" }))
    expect(start).toBeDisabled()
    fireEvent.click(screen.getByLabelText(/同意将本次讨论/))
    expect(start).toBeEnabled()
    fireEvent.change(screen.getByLabelText(/讨论方式/), { target: { value: "debate" } })
    fireEvent.click(screen.getByLabelText("深度求索"))
    expect(start).toBeDisabled()
    fireEvent.click(screen.getByLabelText("深度求索"))
    fireEvent.click(start)
    await waitFor(() => expect(fetcher).toHaveBeenCalledWith("/qunce/rooms/abc", expect.objectContaining({
      method: "POST", body: expect.stringContaining('"text":"@通义千问 "'),
    })))
  })
  it("群成员可停止并保留原始消息，英文切换不丢失草稿", async () => {
    const active = { ...data, active: "id", task: { id: "id", status: "running", mode: "free", host: "ark",
      turns: 0, rounds: 2, speaker: "ark", members: [{ id: "ark", role: 0 }],
      messages: [{ by: "人", name: "原名", kind: "human", text: "Original", at: 1 }] } }
    const fetcher = vi.fn(async () => Response.json(active))
    vi.stubGlobal("fetch", fetcher)
    render(<LanguageProvider><LanguagePicker /><DiscussionPanel room="abc" /></LanguageProvider>)
    await screen.findByText("Original")
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "新任务" } })
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "en" } })
    expect(screen.getByRole("textbox")).toHaveValue("新任务")
    expect(screen.getByText("Original")).toBeInTheDocument()
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "zh-CN" } })
    fireEvent.click(screen.getByText("停止讨论"))
    await waitFor(() => expect(fetcher).toHaveBeenCalledWith("/qunce/rooms/abc", expect.objectContaining({
      method: "POST", body: JSON.stringify({ action: "stop", id: "id" }),
    })))
  })
  it("不显示原始服务端错误", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ error: "secret" }, { status: 403 })))
    render(panel)
    expect(await screen.findByRole("alert")).toHaveTextContent("无法访问讨论")
    expect(screen.queryByText(/secret/)).toBeNull()
  })
})
