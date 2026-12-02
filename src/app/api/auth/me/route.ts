import { getUser } from "@/lib/auth/guard";
import { ok, dbFailure } from "@/lib/http";

export const runtime = "nodejs";

export async function GET() {
  try {
    const user = await getUser();
    if (!user) return ok({ user: null }, 401);
    return ok({ user });
  } catch (e) {
    return dbFailure(e, "auth/me");
  }
}
