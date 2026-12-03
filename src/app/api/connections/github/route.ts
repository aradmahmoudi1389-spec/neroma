import { NextResponse } from "next/server";
import { cleanExport } from "@/lib/inspect-tagger";
import { getUser, checkAccess } from "@/lib/auth/guard";
import { deniedResponse } from "@/lib/http";

export const runtime = "nodejs";

const API = "https://api.github.com";
const REPO_RE = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const BRANCH_RE = /^[A-Za-z0-9._/-]{1,100}$/;
const TOKEN_RE = /^(ghp_|github_pat_)[A-Za-z0-9_]{20,200}$/;
const MAX_FILES = 100;
const MAX_FILE_BYTES = 200_000;

type Body = { token?: unknown; repo?: unknown; branch?: unknown; message?: unknown; files?: unknown };

function encodePath(p: string) {
  return p.split("/").map(encodeURIComponent).join("/");
}

/**
 * Pushes the clean project files to a GitHub repo via the Contents API.
 * The token is used only for this request: it is never stored or logged.
 * Preview-only tags and scripts are removed on the server before anything is sent.
 */
export async function POST(req: Request) {
  // Session required. The push is bound to a project the caller can edit.
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized", message: "برای اتصال گیت‌هاب وارد حساب خود شوید." }, { status: 401 });
  }
  let body: Body & { projectId?: unknown };
  try {
    body = (await req.json()) as Body & { projectId?: unknown };
  } catch {
    return NextResponse.json({ error: "درخواست نامعتبر است." }, { status: 400 });
  }
  const projectId = typeof body.projectId === "string" ? body.projectId : "";
  if (!projectId || projectId.length > 64) {
    return NextResponse.json({ error: "شناسه‌ی پروژه الزامی است." }, { status: 400 });
  }
  const access = await checkAccess(projectId, user.id, "editor");
  if (!access.ok) return deniedResponse(access);

  const token = typeof body.token === "string" ? body.token.trim() : "";
  const repo = typeof body.repo === "string" ? body.repo.trim() : "";
  const branch = typeof body.branch === "string" && body.branch ? body.branch : "main";
  const message = typeof body.message === "string" && body.message.trim() ? body.message.trim().slice(0, 200) : "Update from Neroma";

  if (!TOKEN_RE.test(token)) {
    return NextResponse.json({ error: "توکن گیت‌هاب نامعتبر به نظر می‌رسد." }, { status: 400 });
  }
  if (!REPO_RE.test(repo)) {
    return NextResponse.json({ error: "مخزن باید به شکل owner/repo باشد." }, { status: 400 });
  }
  if (!BRANCH_RE.test(branch) || branch.includes("..")) {
    return NextResponse.json({ error: "نام شاخه نامعتبر است." }, { status: 400 });
  }
  if (!body.files || typeof body.files !== "object" || Array.isArray(body.files)) {
    return NextResponse.json({ error: "فایل‌ها نامعتبر هستند." }, { status: 400 });
  }

  const entries = Object.entries(body.files as Record<string, unknown>);
  if (entries.length === 0 || entries.length > MAX_FILES) {
    return NextResponse.json({ error: `تعداد فایل‌ها باید بین ۱ و ${MAX_FILES} باشد.` }, { status: 400 });
  }
  for (const [path, content] of entries) {
    if (
      typeof content !== "string" ||
      content.length > MAX_FILE_BYTES ||
      path.startsWith("/") ||
      path.split("/").some((seg) => seg === ".." || seg === "")
    ) {
      return NextResponse.json({ error: "یکی از مسیر یا محتوای فایل‌ها نامعتبر است." }, { status: 400 });
    }
  }

  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "neroma-push",
  };
  const pushed: string[] = [];

  for (const [path, raw] of entries as [string, string][]) {
    const content = cleanExport(raw);
    const url = `${API}/repos/${repo}/contents/${encodePath(path)}`;

    // Existing files need their blob sha to be updated.
    let sha: string | undefined;
    const current = await fetch(`${url}?ref=${encodeURIComponent(branch)}`, { headers, signal: AbortSignal.timeout(20_000) });
    if (current.status === 200) {
      sha = ((await current.json()) as { sha?: string }).sha;
    } else if (current.status !== 404) {
      return NextResponse.json(
        { error: `گیت‌هاب خطای ${current.status} داد. دسترسی توکن یا نام مخزن را بررسی کن.`, pushed },
        { status: 502 },
      );
    }

    const put = await fetch(url, {
      method: "PUT",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({
        message,
        content: Buffer.from(content, "utf8").toString("base64"),
        branch,
        ...(sha ? { sha } : {}),
      }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!put.ok) {
      return NextResponse.json(
        { error: `ارسال «${path}» به گیت‌هاب ناموفق بود (${put.status}).`, pushed },
        { status: 502 },
      );
    }
    pushed.push(path);
  }

  return NextResponse.json({ ok: true, pushed });
}
