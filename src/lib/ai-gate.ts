/**
 * Fail-closed switch for the AI chat endpoint.
 * Only the exact value "true" enables it. An unset, empty, or misspelled variable keeps it
 * closed, so a missing setting can never open the endpoint.
 * Local development: set AI_CHAT_ENABLED=true in .env.local.
 * Production: set it only after the session and rate-limit checks have been deployed and verified.
 */
export function chatEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.AI_CHAT_ENABLED === "true";
}

export const CHAT_RATE_PER_MINUTE = 20;
