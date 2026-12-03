import { NextResponse } from "next/server";
import { auditFiles } from "@/lib/security-audit";
import { getUser } from "@/lib/auth/guard";

export const runtime = "nodejs";

const MAX_FILES = 100;
const MAX_FILE_BYTES = 200_000;

/** Scans a project's files and returns a score with findings. Nothing is stored. */
export async function POST(req: Request) {
  // Session required: the scanner is a private tool, not a public endpoint.
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized", message: "برای استفاده از این بخش وارد شوید." }, { status: 401 });
  }
  let body: { files?: unknown };
  try {
    body = (await req.json()) as { files?: unknown };
  } catch {
    return NextResponse.json({ error: "درخواست نامعتبر است." }, { status: 400 });
  }

  const files = body.files;
  if (!files || typeof files !== "object" || Array.isArray(files)) {
    return NextResponse.json({ error: "فیلد files باید یک شیء باشد." }, { status: 400 });
  }

  const entries = Object.entries(files as Record<string, unknown>);
  if (entries.length > MAX_FILES) {
    return NextResponse.json({ error: `حداکثر ${MAX_FILES} فایل مجاز است.` }, { status: 413 });
  }

  const clean: Record<string, string> = {};
  for (const [name, content] of entries) {
    if (typeof content !== "string" || name.length > 200 || name.includes("..")) {
      return NextResponse.json({ error: "نام یا محتوای فایل نامعتبر است." }, { status: 400 });
    }
    if (content.length > MAX_FILE_BYTES) {
      return NextResponse.json({ error: `هر فایل حداکثر ${MAX_FILE_BYTES} کاراکتر می‌تواند باشد.` }, { status: 413 });
    }
    clean[name] = content;
  }

  return NextResponse.json(auditFiles(clean));
}
