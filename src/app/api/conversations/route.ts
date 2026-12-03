import { getUser, checkAccess, projectAccess } from "@/lib/auth/guard";
import { db } from "@/lib/db";
import { readBody, ok, badRequest, unauthorized, notFound, deniedResponse, dbFailure } from "@/lib/http";

export const runtime = "nodejs";

const MODELS = ["claude-haiku-5-5", "claude-sonnet-5-5"];

/** Lists the user's own conversations. Optional ?projectId= filters to one project the user can read. */
export async function GET(req: Request) {
  try {
    const user = await getUser();
    if (!user) return unauthorized();
    const projectId = new URL(req.url).searchParams.get("projectId");
    if (projectId && !(await projectAccess(projectId, user.id, "viewer"))) return notFound();

    const rows = await db.conversation.findMany({
      where: { userId: user.id, deletedAt: null, ...(projectId ? { projectId } : {}) },
      orderBy: { updatedAt: "desc" },
      select: { id: true, title: true, mode: true, model: true, projectId: true, updatedAt: true },
      take: 100,
    });
    return ok({ conversations: rows });
  } catch (e) {
    return dbFailure(e, "conversations:list");
  }
}

export async function POST(req: Request) {
  try {
    const user = await getUser();
    if (!user) return unauthorized();
    const body = await readBody(req);
    if (!body) return badRequest("درخواست نامعتبر است.");

    const mode = body.mode === "chat" ? "chat" : body.mode === "studio" ? "studio" : null;
    if (!mode) return badRequest("حالت گفتگو نامعتبر است.");
    const title = typeof body.title === "string" && body.title.trim() ? body.title.trim().slice(0, 80) : "گفتگوی جدید";
    const model = typeof body.model === "string" && MODELS.includes(body.model) ? body.model : MODELS[0];

    let projectId: string | null = null;
    if (typeof body.projectId === "string") {
      const access = await checkAccess(body.projectId, user.id, "editor");
      if (!access.ok) return deniedResponse(access);
      projectId = body.projectId;
    }

    const conv = await db.conversation.create({
      data: { userId: user.id, mode, title, model, projectId },
      select: { id: true },
    });
    return ok({ id: conv.id }, 201);
  } catch (e) {
    return dbFailure(e, "conversations:create");
  }
}
