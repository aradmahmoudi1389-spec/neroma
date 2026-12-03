import { getUser, projectAccess } from "@/lib/auth/guard";
import { readFiles, saveFiles } from "@/lib/project-store";
import { validateFiles } from "@/lib/validation";
import { readBody, ok, badRequest, unauthorized, notFound, deniedResponse, dbFailure } from "@/lib/http";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

/** GET returns the current file map. Any member with viewer access may read. */
export async function GET(_req: Request, ctx: Ctx) {
  try {
    const user = await getUser();
    if (!user) return unauthorized();
    const { id } = await ctx.params;
    if (!(await projectAccess(id, user.id, "viewer"))) return notFound();
    return ok({ files: await readFiles(id) });
  } catch (e) {
    return dbFailure(e, "projects:files:get");
  }
}

/** PUT replaces the full file set. Editor or owner: viewer gets 403, non-member 404. */
export async function PUT(req: Request, ctx: Ctx) {
  try {
    const user = await getUser();
    if (!user) return unauthorized();
    const { id } = await ctx.params;
    const body = await readBody(req);
    if (!body) return badRequest("درخواست نامعتبر است.");
    const files = body.files as Record<string, string> | undefined;
    if (!files) return badRequest("فیلد files الزامی است.");
    const problems = validateFiles(files);
    if (problems.length) return badRequest(problems[0]);
    const label = typeof body.label === "string" ? body.label : undefined;

    const result = await saveFiles(id, user.id, files, label);
    if (typeof result === "object" && "denied" in result) return deniedResponse(result);
    if (result === "invalid") return badRequest("فایل‌ها نامعتبر هستند.");
    return ok(result);
  } catch (e) {
    return dbFailure(e, "projects:files:put");
  }
}
