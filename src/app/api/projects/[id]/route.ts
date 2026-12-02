import { getUser, projectAccess } from "@/lib/auth/guard";
import { readFiles, softDeleteProject, updateProject } from "@/lib/project-store";
import { parseProjectName, parseSpace, MAX_PROJECT_NAME } from "@/lib/validation";
import { readBody, ok, badRequest, unauthorized, notFound, dbFailure } from "@/lib/http";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  try {
    const user = await getUser();
    if (!user) return unauthorized();
    const { id } = await ctx.params;
    const access = await projectAccess(id, user.id, "viewer");
    if (!access) return notFound();
    const files = await readFiles(id);
    return ok({ project: { ...access.project, role: access.role }, files });
  } catch (e) {
    return dbFailure(e, "projects:get");
  }
}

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
    if (!updateKeys(patch)) return badRequest("هیچ فیلد قابل ویرایشی ارسال نشده است.");

    const done = await updateProject(id, user.id, patch);
    return done ? ok({ ok: true }) : notFound();
  } catch (e) {
    return dbFailure(e, "projects:patch");
  }
}

export async function DELETE(_req: Request, ctx: Ctx) {
  try {
    const user = await getUser();
    if (!user) return unauthorized();
    const { id } = await ctx.params;
    const done = await softDeleteProject(id, user.id);
    return done ? ok({ ok: true }) : notFound();
  } catch (e) {
    return dbFailure(e, "projects:delete");
  }
}

function updateKeys(patch: object): boolean {
  return Object.keys(patch).length > 0;
}
