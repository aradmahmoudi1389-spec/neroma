import { getUser } from "@/lib/auth/guard";
import { db } from "@/lib/db";
import { ok, unauthorized, notFound, dbFailure } from "@/lib/http";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

/** Messages of one conversation. Only the owner can read them. */
export async function GET(_req: Request, ctx: Ctx) {
  try {
    const user = await getUser();
    if (!user) return unauthorized();
    const { id } = await ctx.params;
    const conv = await db.conversation.findFirst({
      where: { id, userId: user.id, deletedAt: null },
      select: { id: true, title: true, projectId: true },
    });
    if (!conv) return notFound();
    const messages = await db.message.findMany({
      where: { conversationId: id },
      orderBy: { createdAt: "asc" },
      select: { role: true, content: true, createdAt: true },
      take: 500,
    });
    return ok({ conversation: conv, messages });
  } catch (e) {
    return dbFailure(e, "conversations:messages");
  }
}

/** Soft delete. The user keeps no visible trace in lists afterwards. */
export async function DELETE(_req: Request, ctx: Ctx) {
  try {
    const user = await getUser();
    if (!user) return unauthorized();
    const { id } = await ctx.params;
    const res = await db.conversation.updateMany({
      where: { id, userId: user.id, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    return res.count === 1 ? ok({ ok: true }) : notFound();
  } catch (e) {
    return dbFailure(e, "conversations:delete");
  }
}
