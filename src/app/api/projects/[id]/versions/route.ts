import { getUser } from "@/lib/auth/guard";
import { listVersions, readFiles, saveFiles } from "@/lib/project-store";
import { readBody, ok, unauthorized, deniedResponse, dbFailure } from "@/lib/http";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  try {
    const user = await getUser();
    if (!user) return unauthorized();
    const { id } = await ctx.params;
    const versions = await listVersions(id, user.id);
    if (!Array.isArray(versions)) return deniedResponse(versions);
    return ok({ versions });
  } catch (e) {
    return dbFailure(e, "projects:versions:list");
  }
}

/** POST saves a labelled snapshot of the current files. Editor or owner. */
export async function POST(req: Request, ctx: Ctx) {
  try {
    const user = await getUser();
    if (!user) return unauthorized();
    const { id } = await ctx.params;
    const body = await readBody(req);
    const label = body && typeof body.label === "string" ? body.label.slice(0, 120) : "نسخه دستی";
    const result = await saveFiles(id, user.id, await readFiles(id), label);
    if (typeof result === "object" && "denied" in result) return deniedResponse(result);
    return ok(result);
  } catch (e) {
    return dbFailure(e, "projects:versions:snapshot");
  }
}
