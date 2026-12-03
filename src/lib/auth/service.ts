import { db } from "@/lib/db";
import { normalizePhone } from "./phone";
import { OTP_MAX_ATTEMPTS, OTP_TTL_MS, generateOtpCode, hashOtp, otpMatches } from "./otp";
import { hashSessionToken, newSessionToken, sessionExpiry } from "./session";
import { sendOtpSms, SmsError } from "@/lib/sms";

export type ServiceError = { status: number; code: string; message: string };

const SEND_COOLDOWN_MS = 60 * 1000;
const SENDS_PER_HOUR = 5;

function err(status: number, code: string, message: string): ServiceError {
  return { status, code, message };
}

export async function sendOtp(rawPhone: unknown): Promise<{ ok: true; expiresInSeconds: number } | ServiceError> {
  const phone = typeof rawPhone === "string" ? normalizePhone(rawPhone) : null;
  if (!phone) return err(400, "invalid_phone", "شماره موبایل معتبر نیست. شکل درست: 09123456789");

  if (!process.env.OTP_SECRET || process.env.OTP_SECRET.length < 32) {
    return err(503, "otp_not_configured", "سرویس ورود هنوز پیکربندی نشده است.");
  }

  const now = Date.now();
  // Check and claim happen in one transaction that holds a per-phone advisory lock, so parallel
  // requests for the same number cannot both pass the cooldown. The SMS call stays outside the lock.
  let claimed: { ok: true; slotId: string } | { ok: false; error: ServiceError };
  try {
    claimed = await db.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${phone}))`;
        const recent = await tx.otpCode.count({ where: { phone, createdAt: { gt: new Date(now - SEND_COOLDOWN_MS) } } });
        if (recent > 0) {
          return { ok: false as const, error: err(429, "cooldown", "لطفاً کمی صبر کنید و دوباره تلاش کنید.") };
        }
        const hour = await tx.otpCode.count({ where: { phone, createdAt: { gt: new Date(now - 60 * 60 * 1000) } } });
        if (hour >= SENDS_PER_HOUR) {
          return { ok: false as const, error: err(429, "hourly_limit", "تعداد درخواست کد برای این شماره زیاد است. بعداً تلاش کنید.") };
        }
        // Placeholder row reserves the cooldown slot; it is removed if the SMS does not go out.
        const slot = await tx.otpCode.create({
          data: { phone, codeHash: "pending", expiresAt: new Date(now), consumedAt: new Date(now) },
          select: { id: true },
        });
        return { ok: true as const, slotId: slot.id };
      },
      // Six sequential round-trips to a remote database can exceed Prisma's 5 s default.
      { timeout: 20_000, maxWait: 20_000 },
    );
  } catch {
    // Lock wait or transaction failure: refuse rather than send without the guard.
    return err(503, "otp_busy", "درخواست‌ها زیاد است. چند ثانیه بعد دوباره تلاش کنید.");
  }
  if (!claimed.ok) return claimed.error;

  const code = generateOtpCode();
  try {
    await sendOtpSms(phone, code);
  } catch (e) {
    await db.otpCode.delete({ where: { id: claimed.slotId } }).catch(() => undefined);
    // No code is stored and no success is reported unless the provider accepted the request.
    if (e instanceof SmsError && e.code === "config_missing") {
      // Names of missing variables are logged server-side only; the user sees a generic message.
      console.error(`[auth/send-otp] ${e.message}`);
      return err(503, "sms_not_configured", "ارسال پیامک هنوز فعال نشده است.");
    }
    if (e instanceof SmsError && e.code === "timeout") {
      return err(504, "sms_timeout", "سرویس پیامک پاسخ نداد. کمی بعد دوباره تلاش کنید.");
    }
    console.error(`[auth/send-otp] sms failure: ${e instanceof SmsError ? e.code : "unknown"}`);
    return err(502, "sms_failed", "ارسال کد ناموفق بود. دوباره تلاش کنید.");
  }

  // Turn the reserved slot into the real OTP row (one row per send).
  await db.otpCode.update({
    where: { id: claimed.slotId },
    data: { codeHash: hashOtp(phone, code), expiresAt: new Date(now + OTP_TTL_MS), consumedAt: null },
  });
  // Keep the table small: drop codes older than a day.
  await db.otpCode.deleteMany({ where: { phone, createdAt: { lt: new Date(now - 24 * 60 * 60 * 1000) } } });
  return { ok: true, expiresInSeconds: Math.round(OTP_TTL_MS / 1000) };
}

export type VerifiedSession = {
  user: { id: string; phone: string; name: string | null };
  token: string;
  expiresAt: Date;
};

export async function verifyOtp(
  rawPhone: unknown,
  rawCode: unknown,
): Promise<VerifiedSession | ServiceError> {
  const phone = typeof rawPhone === "string" ? normalizePhone(rawPhone) : null;
  const code = typeof rawCode === "string" && /^\d{6}$/.test(rawCode) ? rawCode : null;
  if (!phone || !code) return err(400, "invalid_input", "شماره یا کد وارد شده معتبر نیست.");

  const now = new Date();
  const otp = await db.otpCode.findFirst({
    where: { phone, consumedAt: null, expiresAt: { gt: now } },
    orderBy: { createdAt: "desc" },
  });
  if (!otp) return err(400, "code_expired", "کد منقضی شده یا وجود ندارد. کد جدید بگیرید.");
  if (otp.attempts >= OTP_MAX_ATTEMPTS) {
    return err(429, "too_many_attempts", "تعداد تلاش‌ها زیاد است. کد جدید بگیرید.");
  }

  if (!otpMatches(phone, code, otp.codeHash)) {
    // Conditional update: parallel wrong guesses cannot exceed the limit by much.
    await db.otpCode.updateMany({
      where: { id: otp.id, attempts: { lt: OTP_MAX_ATTEMPTS } },
      data: { attempts: { increment: 1 } },
    });
    const left = Math.max(0, OTP_MAX_ATTEMPTS - (otp.attempts + 1));
    return err(400, "code_invalid", `کد اشتباه است. ${left} تلاش باقی مانده.`);
  }

  // Single use: only one request can flip consumedAt from null.
  const consumed = await db.otpCode.updateMany({
    where: { id: otp.id, consumedAt: null, expiresAt: { gt: now } },
    data: { consumedAt: now },
  });
  if (consumed.count !== 1) return err(400, "code_used", "این کد قبلاً استفاده شده است.");

  const user = await db.user.upsert({
    where: { phone },
    update: { lastLoginAt: now },
    create: { phone, lastLoginAt: now },
    select: { id: true, phone: true, name: true },
  });

  const token = newSessionToken();
  const expiresAt = sessionExpiry();
  await db.session.create({
    data: { userId: user.id, tokenHash: hashSessionToken(token), expiresAt },
  });
  await purgeExpiredSessions(user.id);
  return { user, token, expiresAt };
}

/**
 * Deletes this user's expired and revoked sessions. Expired rows are already rejected on read;
 * this stops them from accumulating. Scoped to one user so the cost stays bounded per login.
 */
export async function purgeExpiredSessions(userId: string, now = new Date()): Promise<number> {
  const result = await db.session.deleteMany({
    where: { userId, OR: [{ expiresAt: { lte: now } }, { revokedAt: { not: null } }] },
  });
  return result.count;
}

export async function currentUser(token: string | undefined) {
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { tokenHash: hashSessionToken(token) },
    select: {
      id: true,
      lastSeenAt: true,
      expiresAt: true,
      revokedAt: true,
      user: { select: { id: true, phone: true, name: true } },
    },
  });
  if (!session || session.revokedAt || session.expiresAt <= new Date()) return null;
  // Write lastSeenAt at most once an hour to avoid a write on every request.
  if (Date.now() - session.lastSeenAt.getTime() > 60 * 60 * 1000) {
    await db.session.update({ where: { id: session.id }, data: { lastSeenAt: new Date() } });
  }
  return session.user;
}

export async function revokeSession(token: string | undefined): Promise<void> {
  if (!token) return;
  await db.session.updateMany({
    where: { tokenHash: hashSessionToken(token), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
