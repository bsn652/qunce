// Modified by Qunce. The route resolves a different client boundary for each build.
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
const mocks = vi.hoisted(() => ({ headers: vi.fn() }))
vi.mock("@/app/(auth)/sign-in/sign-in-client", () => ({ default: () => null }))
vi.mock("next/headers", () => ({ headers: mocks.headers }))
vi.mock("@/components/home/session-landing-page", () => ({ SessionLandingPage: () => null }))
import LocalSignIn from "@/app/(auth)/sign-in/sign-in-client"
import Page from "./page"
import { SessionLandingPage } from "@/components/home/session-landing-page"
describe("public homepage prerender", () => {
  it("renders WebSite JSON-LD alongside the client session boundary without reading request credentials", async () => {
    const page = await Page()
    const children = Array.isArray(page.props.children) ? page.props.children : [page.props.children]
    expect(children.some((child: { type?: unknown }) => child?.type === SessionLandingPage)).toBe(true)

    const html = renderToStaticMarkup(page)
    const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)
    expect(match).not.toBeNull()
    expect(JSON.parse(match![1])).toMatchObject({
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "Alook",
      alternateName: ["Alook AI", "alook.ai"],
      url: "https://alook.ai",
    })
    expect(mocks.headers).not.toHaveBeenCalled()
  })
  it("uses the local sign-in boundary without publishing the upstream website schema", async () => {
    vi.stubEnv("NEXT_PUBLIC_QUNCE_LOCAL", "1")
    try {
      const page = await Page()
      expect(page.props.children.type).toBe(LocalSignIn)
      expect(renderToStaticMarkup(page)).not.toContain("application/ld+json")
      expect(mocks.headers).not.toHaveBeenCalled()
    } finally {
      vi.unstubAllEnvs()
    }
  })
})
