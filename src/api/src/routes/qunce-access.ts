// Qunce local discussion access. No token, email or provider information in the response.
import { queries } from "@alook/shared/db"
import { Hono } from "hono"
import { requireHumanAuth } from "../middleware/auth"
import { getPrimaryDb } from "../services/db"
import { requireChannelAccess } from "../services/permissions"
import type { AppEnv } from "../types"

export const localDiscussionAccess = new Hono<AppEnv>()
  .get("/:id", requireHumanAuth(), async (c) => {
    const actor = c.get("humanAuth")!
    if (c.env.QUNCE_LOCAL !== "1" || c.env.NODE_ENV !== "development" || actor.user.isBot || c.req.header("Authorization")) {
      return c.body(null, 404)
    }
    const db = getPrimaryDb(c.env.DB)
    const access = await requireChannelAccess(db, c.req.param("id"), actor.userId)
    if (!access.ok || access.value.channel.type !== "group_dm" || !access.value.canWrite) {
      return c.body(null, 403)
    }
    const profile = await queries.user.getUserPublic(db, actor.userId)
    if (!profile) return c.body(null, 403)
    return c.json({ id: actor.userId, name: profile.name }, 200, { "Cache-Control": "private, no-store" })
  })
