import { getUser } from "@/lib/auth/guard";
import { createProject, listProjects } from "@/lib/project-store";
import { parseProjectName, parseSpace, validateFiles, MAX_PROJECT_NAME } from "@/lib/validation";
import { readBody, ok, badRequest, unauthorized, dbFailure } from "@/lib/http";

export const runtime = "nodejs";

export async function GET() {
  try {
    const user = await getUser();
    if (!user) return unauthorized();
    return ok({ projects: await listProjects(user.id) });
  } catch (e) {
    return dbFailure(e, "projects:list");
  }
}

export async function POST(req: Request) {
  try {
    const user = await getUser();
    if (!user) return unauthorized();

    const body = await readBody(req);
    if (!body) return badRequest("درخواست نامعتبر است.");
    const name = parseProjectName(body.name);
    if (!name) return badRequest(`نام پروژه باید بین ۱ تا ${MAX_PROJECT_NAME} کاراکتر باشد.`);
    const space = parseSpace(body.space ?? "build");
    if (!space) return badRequest("فضای کاری نامعتبر است.");

    const files = (body.files ?? {}) as Record<string, string>;
    const problems = validateFiles(files);
    if (problems.length) return badRequest(problems[0]);

    const localId = typeof body.localId === "string" && body.localId.length <= 64 ? body.localId : undefined;
    const created = await createProject({ ownerId: user.id, name, space, files, localId });
    return ok({ id: created.id, created: created.created }, created.created ? 201 : 200);
  } catch (e) {
    return dbFailure(e, "projects:create");
  }
}
