/**
 * Quick static scan for four common risks. This is a pattern check, not a full
 * audit: it can miss issues and can flag harmless code. Safe to run on the client.
 */

export type Finding = {
  rule: "secret" | "public-secret" | "xss" | "sqli" | "auth";
  file: string;
  line: number;
  severity: "high" | "medium";
  message: string;
};

export type AuditResult = { score: number; findings: Finding[] };

const SECRET_PATTERNS: RegExp[] = [
  /sk-[A-Za-z0-9_-]{20,}/,
  /ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}/,
  /AKIA[0-9A-Z]{16}/,
];
const HARDCODED_RE = /\b(api[_-]?key|secret|token|password|passwd)\b\s*[:=]\s*["'`][^"'`\s]{12,}["'`]/i;
const PUBLIC_SECRET_RE = /NEXT_PUBLIC_[A-Z0-9_]*(KEY|SECRET|TOKEN|PASSWORD)/;
const XSS_RE = /dangerouslySetInnerHTML|\.innerHTML\s*=|document\.write\s*\(|\beval\s*\(/;
const SQLI_TEMPLATE_RE = /\$(queryRawUnsafe|executeRawUnsafe)\b|\b(SELECT|INSERT|UPDATE|DELETE)\b[^;\n]*\$\{/i;
const SQLI_CONCAT_RE = /\b(SELECT|INSERT|UPDATE|DELETE)\b[^;\n]*["']\s*\+\s*\w/i;
const ROUTE_FILE_RE = /(^|\/)api\/.*route\.(ts|js|tsx|mjs)$/;
const AUTH_HINT_RE = /getSession|verifySession|requireUser|requireAuth|getServerSession|\bauth\s*\(|cookies\s*\(|authorization/i;

const WEIGHT = { high: 15, medium: 8 } as const;

export function auditFiles(files: Record<string, string>): AuditResult {
  const findings: Finding[] = [];

  for (const [file, content] of Object.entries(files)) {
    const lines = content.split("\n");

    lines.forEach((text, i) => {
      const line = i + 1;
      const push = (f: Omit<Finding, "file" | "line">) => findings.push({ file, line, ...f });

      if (SECRET_PATTERNS.some((re) => re.test(text))) {
        push({ rule: "secret", severity: "high", message: "کلید یا توکن در متن کد دیده شد؛ آن را به متغیر محیطی منتقل کن." });
      }
      if (PUBLIC_SECRET_RE.test(text)) {
        push({ rule: "public-secret", severity: "high", message: "متغیر NEXT_PUBLIC_ شامل کلید محرمانه است و در مرورگر لو می‌رود." });
      }
      if (HARDCODED_RE.test(text) && !text.includes("process.env")) {
        push({ rule: "secret", severity: "high", message: "مقدار محرمانه‌ی هاردکدشده در کد است." });
      }
      if (XSS_RE.test(text)) {
        push({ rule: "xss", severity: "high", message: "تزریق HTML خام؛ خطر XSS. محتوای کاربر را escape کن یا از متن ساده استفاده کن." });
      }
      if (SQLI_TEMPLATE_RE.test(text) || SQLI_CONCAT_RE.test(text)) {
        push({ rule: "sqli", severity: "high", message: "ساخت کوئری با رشته‌ی ترکیبی؛ از پارامتر (prepared statement) استفاده کن." });
      }
    });

    if (ROUTE_FILE_RE.test(file) && !AUTH_HINT_RE.test(content)) {
      findings.push({
        rule: "auth",
        file,
        line: 1,
        severity: "medium",
        message: "این روت API بررسی سشن یا احراز هویت کاربر ندارد.",
      });
    }
  }

  // Deduplicate identical findings on the same line.
  const seen = new Set<string>();
  const unique = findings.filter((f) => {
    const k = `${f.rule}|${f.file}|${f.line}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  const penalty = unique.reduce((sum, f) => sum + WEIGHT[f.severity], 0);
  return { score: Math.max(0, 100 - penalty), findings: unique };
}
