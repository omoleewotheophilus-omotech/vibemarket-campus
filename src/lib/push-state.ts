/* Pure push-banner visibility logic (unit-tested in scripts/push-state.test.mjs). */
export type PushState = "loading" | "unsupported" | "ios-not-installed" | "denied"
  | "subscribed" | "default" | "not-configured";

export const PUSH_DISMISS_COOLDOWN_MS = 14 * 24 * 60 * 60 * 1000;

/** Banner shows only for a user who can enable, has not enabled on this
 *  device, and has not dismissed it recently. */
export function shouldShowPushBanner(opts: {
  state: PushState;
  dismissedAt: number;
  enabledOnDevice: boolean;
  now: number;
}): boolean {
  if (opts.state !== "default") return false;
  if (opts.enabledOnDevice) return false;
  if (opts.now - opts.dismissedAt < PUSH_DISMISS_COOLDOWN_MS) return false;
  return true;
}
