// Qunce. Component examples are isolated from the local credential store.
import type { Meta, StoryObj } from "@storybook/nextjs-vite"
import { http, HttpResponse } from "msw"
import { DiscussionPanel } from "@/components/community/channels/dm/model-discussion"
import { LanguagePicker, LanguageProvider } from "@/i18n/locale"
import type { Provider, View } from "@/hooks/use-model-discussion"

const meta = {
  title: "Web/Business/Model discussion",
  render: () => (
    <LanguageProvider>
      <div className="mx-auto grid max-w-xl gap-4 rounded-xl bg-card p-5 text-card-foreground">
        <LanguagePicker />
        <DiscussionPanel room="preview-room" />
      </div>
    </LanguageProvider>
  ),
} satisfies Meta

export default meta
type Story = StoryObj<typeof meta>

function setup(available: Provider[]) {
  const snapshot: View = { available, viewer: "本地示例", history: [], task: null, active: null, preview: "" }
  const route = "*/qunce/rooms/preview-room"
  return {
    msw: { handlers: [
      http.get(route, () => HttpResponse.json(snapshot)),
      http.post(route, () => HttpResponse.json({ error: "unconfigured" }, { status: 409 })),
    ] },
  }
}

export const NoCredentials: Story = { parameters: setup([]) }
export const ParticipantsAndRoles: Story = { parameters: setup(["deepseek", "qwen", "ark"]) }
