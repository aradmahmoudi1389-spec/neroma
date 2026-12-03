import { getUser } from "@/lib/auth/guard";
import { restoreVersion } from "@/lib/project-store";
import { ok, badRequest, unauthorized, notFound, deniedResponse, dbFailure } from "@/lib/http";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string; n: string }> };

/** Editor or owner. */
export async function POST(_req: Request, ctx: Ctx) {
  try {
    const user = await getUser();
    if (!user) return unauthorized();
    const { id, n } = await ctx.params;
    const number = Number(n);
    if (!Number.isInteger(number) || number < 1) return badRequest("شماره نسخه نامعتبر است.");

    const result = await restoreVersion(id, user.id, number);
    if (typeof result === "object" && "denied" in result) return deniedResponse(result);
    if (result === "not_found") return notFound();
    if (result === "invalid") return badRequest("نسخه‌ی انتخاب‌شده قابل بازگردانی نیست.");
    return ok(result);
  } catch (e) {
    return dbFailure(e, "projects:versions:restore");
  }
}
