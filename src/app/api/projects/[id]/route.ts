import { getUser, projectAccess } from "@/lib/auth/guard";
import { readFilesWithRevision, softDeleteProject, updateProject } from "@/lib/project-store";
import { parseProjectName, parseSpace, MAX_PROJECT_NAME } from "@/lib/validation";
import { readBody, ok, badRequest, unauthorized, notFound, deniedResponse, dbFailure } from "@/lib/http";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  try {
    const user = await getUser();
    if (!user) return unauthorized();
    const { id } = await ctx.params;
    const access = await projectAccess(id, user.id, "viewer");
    if (!access) return notFound();
    const { files, revision } = await readFilesWithRevision(id);
    return ok({ project: { ...access.project, role: access.role }, files, revision });
  } catch (e) {
    return dbFailure(e, "projects:get");
  }
}

/** Owner only: a member below owner gets 403, a non-member 404. */
export async function PATCH(req: Request, ctx: Ctx) {
  try {
    const user = await getUser();
    if (!user) return unauthorized();
    const { id } = await ctx.params;
    const body = await readBody(req);
    if (!body) return badRequest("درخواست نامعتبر است.");

    const patch: { name?: string; space?: "general" | "build" | "crm" } = {};
    if (body.name !== undefined) {
      const name = parseProjectName(body.name);
      if (!name) return badRequest(`نام پروژه باید بین ۱ تا ${MAX_PROJECT_NAME} کاراکتر باشد.`);
      patch.name = name;
    }
    if (body.space !== undefined) {
      const space = parseSpace(body.space);
      if (!space) return badRequest("فضای کاری نامعتبر است.");
      patch.space = space;
    }
    if (Object.keys(patch).length === 0) return badRequest("هیچ فیلد قابل ویرایشی ارسال نشده است.");

    const result = await updateProject(id, user.id, patch);
    return result === true ? ok({ ok: true }) : deniedResponse(result);
  } catch (e) {
    return dbFailure(e, "projects:patch");
  }
}

/** Owner only. */
export async function DELETE(_req: Request, ctx: Ctx) {
  try {
    const user = await getUser();
    if (!user) return unauthorized();
    const { id } = await ctx.params;
    const result = await softDeleteProject(id, user.id);
    return result === true ? ok({ ok: true }) : deniedResponse(result);
  } catch (e) {
    return dbFailure(e, "projects:delete");
  }
}
