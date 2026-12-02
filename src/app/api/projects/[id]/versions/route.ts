import { getUser } from "@/lib/auth/guard";
import { listVersions, readFiles, saveFiles } from "@/lib/project-store";
import { readBody, ok, unauthorized, notFound, dbFailure } from "@/lib/http";

export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  try {
    const user = await getUser();
    if (!user) return unauthorized();
    const { id } = await ctx.params;
    const versions = await listVersions(id, user.id);
    return versions ? ok({ versions }) : notFound();
  } catch (e) {
    return dbFailure(e, "projects:versions:list");
  }
}

/** POST saves a labelled snapshot of the current files. No content change means no new version. */
export async function POST(req: Request, ctx: Ctx) {
  try {
    const user = await getUser();
    if (!user) return unauthorized();
    const { id } = await ctx.params;
    const body = await readBody(req);
    const label = body && typeof body.label === "string" ? body.label.slice(0, 120) : "نسخه دستی";
    const result = await saveFiles(id, user.id, await readFiles(id), label);
    if (result === "forbidden") return notFound();
    return ok(result);
  } catch (e) {
    return dbFailure(e, "projects:versions:snapshot");
  }
}
