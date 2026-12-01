import { NextResponse } from "next/server";

export const runtime = "nodejs";

type Msg = { role: string; content: string };

// Primary and fallback providers. Keys come only from server environment variables.
const UPSTREAMS = [
  { name: "tars", url: "https://api.tars.chat/v1/chat/completions", key: process.env.TARS_API_KEY },
  { name: "avalai", url: "https://api.avalai.ir/v1/chat/completions", key: process.env.AVALAI_API_KEY },
];

export async function POST(req: Request) {
  let body: { model?: unknown; messages?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "درخواست نامعتبر است." }, { status: 400 });
  }

  const messages: Msg[] = Array.isArray(body.messages)
    ? body.messages
        .filter(
          (m): m is Msg =>
            typeof m === "object" &&
            m !== null &&
            ["user", "assistant", "system"].includes((m as Msg).role) &&
            typeof (m as Msg).content === "string",
        )
        .slice(-30)
        .map((m) => ({ role: m.role, content: m.content.slice(0, 8000) }))
    : [];

  if (messages.length === 0) {
    return NextResponse.json({ error: "پیامی برای ارسال نیست." }, { status: 400 });
  }

  const model =
    typeof body.model === "string" && body.model.length > 0 && body.model.length <= 80
      ? body.model
      : "claude-haiku-5-5";

  const errors: string[] = [];

  for (const up of UPSTREAMS) {
    if (!up.key) {
      errors.push(`${up.name}: کلید تنظیم نشده`);
      continue;
    }
    try {
      const res = await fetch(up.url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${up.key}`,
        },
        body: JSON.stringify({ model, messages }),
        signal: AbortSignal.timeout(120_000),
      });
      if (!res.ok) {
        errors.push(`${up.name}: HTTP ${res.status}`);
        continue;
      }
      const data = (await res.json()) as { choices?: { message?: { content?: unknown } }[] };
      const reply = data.choices?.[0]?.message?.content;
      if (typeof reply === "string") {
        return NextResponse.json({ reply });
      }
      errors.push(`${up.name}: پاسخ نامعتبر`);
    } catch {
      errors.push(`${up.name}: اتصال ناموفق`);
    }
  }

  // Details stay on the server log; the client gets a generic message.
  console.error("[api/chat] all providers failed:", errors.join(" | "));
  return NextResponse.json({ error: "سرویس هوش مصنوعی در دسترس نیست. کمی بعد دوباره تلاش کن." }, { status: 502 });
}
