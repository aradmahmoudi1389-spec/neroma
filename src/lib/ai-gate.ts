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

/**
 * Second switch that blocks every provider call while the route still runs its checks.
 * Set NEROMA_DISABLE_PROVIDER_CALLS=true in test or maintenance runs to make sure no request reaches a
 * paid provider. Only the exact value "true" disables calls. This is not fail-closed: a misspelled value does
 * not disable calls, so the fail-closed AI_CHAT_ENABLED gate above remains the primary control.
 */
export function providerCallsDisabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.NEROMA_DISABLE_PROVIDER_CALLS === "true";
}
