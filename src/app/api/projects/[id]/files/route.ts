import { getUser, projectAccess } from "@/lib/auth/guard";
import { readFilesWithRevision, saveFiles } from "@/lib/project-store";
import { validateFiles, MAX_FILES_PER_PROJECT, MAX_FILE_BYTES } from "@/lib/validation";
import { readBody, ok, badRequest, unauthorized, notFound, deniedResponse, dbFailure } from "@/lib/http";

export const runtime = "nodejs";

/** Every file at its maximum size, plus 1 MB for paths and JSON framing. Larger bodies are refused before parsing. */
const FILES_BODY_BYTES = MAX_FILES_PER_PROJECT * MAX_FILE_BYTES + 1024 * 1024;

type Ctx = { params: Promise<{ id: string }> };

/** GET returns the current file map and its revision. Any member with viewer access may read. */
export async function GET(_req: Request, ctx: Ctx) {
  try {
    const user = await getUser();
    if (!user) return unauthorized();
    const { id } = await ctx.params;
    if (!(await projectAccess(id, user.id, "viewer"))) return notFound();
    return ok(await readFilesWithRevision(id));
  } catch (e) {
    return dbFailure(e, "projects:files:get");
  }
}

/**
 * PUT replaces the full file set. Editor or owner: viewer gets 403, non-member 404.
 * Optional `expectedRevision` (the revision from the last GET or PUT): when the project changed since,
 * the response is 409 with the current revision and nothing is written.
 */
export async function PUT(req: Request, ctx: Ctx) {
  try {
    const user = await getUser();
    if (!user) return unauthorized();
    const { id } = await ctx.params;
    const body = await readBody(req, FILES_BODY_BYTES);
    if (!body) return badRequest("درخواست نامعتبر است.");
    const files = body.files;
    if (!files || typeof files !== "object" || Array.isArray(files)) return badRequest("فیلد files الزامی است.");
    const problems = validateFiles(files as Record<string, string>);
    if (problems.length) return badRequest(problems[0]);
    const label = typeof body.label === "string" ? body.label : undefined;

    let expectedRevision: string | undefined;
    if (body.expectedRevision !== undefined) {
      if (typeof body.expectedRevision !== "string" || Number.isNaN(Date.parse(body.expectedRevision))) {
        return badRequest("نسخه‌ی مرجع نامعتبر است.");
      }
      expectedRevision = body.expectedRevision;
    }

    const result = await saveFiles(id, user.id, files as Record<string, string>, label, expectedRevision);
    if (typeof result === "object" && "denied" in result) return deniedResponse(result);
    if (result === "invalid") return badRequest("فایل‌ها نامعتبر هستند.");
    if ("conflict" in result) {
      return ok(
        { error: "conflict", message: "این پروژه در جای دیگری تغییر کرده است. نسخه‌ی تازه را بارگذاری کنید.", revision: result.revision },
        409,
      );
    }
    return ok(result);
  } catch (e) {
    return dbFailure(e, "projects:files:put");
  }
}
