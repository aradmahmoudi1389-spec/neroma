/**
 * SMS delivery adapter. No provider is configured in this environment, so this never
 * pretends to send. Each provider must be implemented against its verified API before
 * SMS_PROVIDER is set. The OTP code is never included in any error or log line.
 */

export class SmsNotConfiguredError extends Error {
  constructor() {
    super("SMS provider is not configured (SMS_PROVIDER / SMS_API_KEY).");
  }
}

export class SmsProviderUnsupportedError extends Error {
  constructor(provider: string) {
    super(`SMS provider "${provider}" has no verified adapter yet.`);
  }
}

export async function sendOtpSms(phone: string, code: string): Promise<void> {
  // Inputs are checked here too, so this adapter never sends malformed data to a provider.
  if (!/^09\d{9}$/.test(phone) || !/^\d{6}$/.test(code)) throw new Error("invalid sms input");

  const provider = process.env.SMS_PROVIDER?.trim();
  const key = process.env.SMS_API_KEY?.trim();
  if (!provider || !key) throw new SmsNotConfiguredError();
  // Intentionally unimplemented until a provider's API is verified against its documentation.
  throw new SmsProviderUnsupportedError(provider);
}

export function smsConfigured(): boolean {
  return !!(process.env.SMS_PROVIDER && process.env.SMS_API_KEY);
}
