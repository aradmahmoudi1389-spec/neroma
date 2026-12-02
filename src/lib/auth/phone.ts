/** Iranian mobile numbers only: 09xxxxxxxxx. Accepts Persian/Arabic digits and +98 / 0098 prefixes. */

const PERSIAN = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC = "٠١٢٣٤٥٦٧٨٩";

export function normalizePhone(input: string): string | null {
  let s = input.trim();
  s = s.replace(/[۰-۹]/g, (d) => String(PERSIAN.indexOf(d)));
  s = s.replace(/[٠-٩]/g, (d) => String(ARABIC.indexOf(d)));
  s = s.replace(/[\s-]/g, "");
  if (s.startsWith("+98")) s = "0" + s.slice(3);
  else if (s.startsWith("0098")) s = "0" + s.slice(4);
  return /^09\d{9}$/.test(s) ? s : null;
}
