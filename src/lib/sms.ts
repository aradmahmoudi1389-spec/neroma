import { readSmsConfig, sendFarazPatternSms, SmsError } from "./sms/farazsms";

/**
 * OTP delivery entry point. Uses the FarazSMS adapter. Never logs or returns the code.
 * Throws SmsError (with a safe code) on any failure, so the caller can refuse to report success.
 */
export async function sendOtpSms(phone: string, code: string): Promise<void> {
  if (!/^09\d{9}$/.test(phone) || !/^\d{6}$/.test(code)) {
    throw new SmsError("invalid_response", "ورودی پیامک نامعتبر است.");
  }
  const config = readSmsConfig();
  await sendFarazPatternSms(phone, code, config);
}

/** True only when all three FarazSMS variables are present. Names only; no values are exposed. */
export function smsConfigured(): boolean {
  try {
    readSmsConfig();
    return true;
  } catch {
    return false;
  }
}

export { SmsError };
