// Modified by Qunce for bilingual local use.
"use client"

import { useLocale } from "./locale"

export function LocalNotice({ privacy }: { privacy: boolean }) {
  const { t } = useLocale()
  return (
    <article className="max-w-prose space-y-5 leading-relaxed">
      <p>{t("This is an independent development preview of Qunce. It runs on this computer.")}</p>
      <section className="space-y-2">
        <h3 className="font-medium">{privacy ? t("Where data is stored") : t("Use a separate test account")}</h3>
        <p>{privacy
          ? t("Local accounts, chats and attachments use the local development database and file storage. The browser also stores your language preference and a cache. Clearing the cache does not delete chat history.")
          : t("Local registration does not verify your email. Use a unique password. Keep the development service on this computer and do not expose its ports to the internet.")}</p>
      </section>
      <section className="space-y-2">
        <h3 className="font-medium">{privacy ? t("Before connecting an agent") : t("Review permissions")}</h3>
        <p>{privacy
          ? t("An agent or a service you connect may receive messages and files you share. Check the recipient, permissions and workspace before sending. Do not put keys or passwords in a chat.")
          : t("Only connect devices, accounts and directories you are authorized to use. Check what a command will do before running it. Model providers may charge separately.")}</p>
      </section>
      <section className="space-y-2">
        <h3 className="font-medium">{t("Model discussion")}</h3>
        <p>{privacy
          ? t("Model discussions have a separate history. Group members can read it. Only the current discussion is sent to the selected providers when you confirm. Stopping prevents further turns, but a provider may already have processed a request.")
          : t("Use the Model discussion button at the top of a group to choose participants, set a limit and start a discussion. Use @ to direct a reply, or stop at any time.")}</p>
      </section>
      <p className="text-sm text-muted-foreground">{t("These notes cover the local preview. Upstream service policies are in the original project documentation.")}</p>
    </article>
  )
}
