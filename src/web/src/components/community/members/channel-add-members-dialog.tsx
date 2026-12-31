// Modified by Qunce for bilingual local use.
"use client"
import { useLocale } from "@/i18n/locale"

import { UserPlus } from "@/components/icons/lucide"
import { Button } from "@/components/ui/button"
import { AddMembersDialog } from "./add-members-dialog"
import {
  useAddableMembers,
  useAddChannelMember,
} from "@/hooks/community/use-channel-members"
import { useHiddenOwnBotIds } from "@/hooks/community/use-hidden-own-bot-ids"

export function ChannelAddMembersDialog({
  serverId,
  channelId,
  channelName,
  onInviteToServer,
  onClose,
}: {
  serverId: string
  channelId: string
  channelName: string
  onInviteToServer?: () => void
  onClose: () => void
}) {
  const { t } = useLocale()
  const addableQuery = useAddableMembers(serverId, channelId)
  const hiddenBotIds = useHiddenOwnBotIds(serverId)
  const { members: addable } = addableQuery
  const addMember = useAddChannelMember(channelId)

  const candidates = addable.map((m) => ({
    userId: m.userId,
    name: m.name ?? null,
    avatar: m.avatar,
    disabledReason:
      m.addRestrictedReason === "owner_not_in_channel"
        ? "Add this bot's owner first"
        : undefined,
  }))

  return (
    <AddMembersDialog
      title={t("Add members to /{name}", { name: channelName })}
      subtitle={t("Added members can see and post in this channel.")}
      candidates={candidates}
      hiddenBotIds={hiddenBotIds.size > 0 ? hiddenBotIds : undefined}
      emptyDescription={
        onInviteToServer
          ? t("Invite teammates or add a bot to this server first, then bring them into this channel.")
          : t("All members of this server are already in this channel.")
      }
      emptyAction={
        onInviteToServer ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-11 gap-1.5 sm:min-h-9"
            onClick={onInviteToServer}
          >
            <UserPlus aria-hidden="true" className="size-4" />
            {t("Invite to server")}
          </Button>
        ) : undefined
      }
      queryState={{
        resolved: addableQuery.data !== undefined,
        actionable: addableQuery.observed,
        loading: addableQuery.isLoading,
        error: addableQuery.isError,
        retrying: addableQuery.isFetching,
        retry: () => { void addableQuery.refetch() },
      }}
      onAdd={(userId) => {
        if (!addableQuery.isCurrentRead()) throw new DOMException("Member candidates changed", "AbortError")
        return addMember.mutateAsync(userId)
      }}
      onClose={onClose}
    />
  )
}
