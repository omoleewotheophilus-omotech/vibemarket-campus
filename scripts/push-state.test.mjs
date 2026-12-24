// Unit tests for push banner visibility logic. Compiles the TS helper
// with the project's TypeScript, then asserts the state matrix.
import { execSync } from "node:child_process";
import assert from "node:assert";
execSync("npx tsc src/lib/push-state.ts --outDir /tmp/push-state-test --module nodenext --target es2022", { stdio: "inherit" });
const { shouldShowPushBanner, PUSH_DISMISS_COOLDOWN_MS } = await import("/tmp/push-state-test/push-state.js");
const now = Date.now();
const base = { state: "default", dismissedAt: 0, enabledOnDevice: false, now };
assert.equal(shouldShowPushBanner(base), true, "shows for eligible user");
assert.equal(shouldShowPushBanner({ ...base, state: "subscribed" }), false, "hidden once subscribed");
assert.equal(shouldShowPushBanner({ ...base, enabledOnDevice: true }), false, "hidden if enabled on device");
assert.equal(shouldShowPushBanner({ ...base, dismissedAt: now - 1000 }), false, "hidden during dismissal cooldown");
assert.equal(shouldShowPushBanner({ ...base, dismissedAt: now - PUSH_DISMISS_COOLDOWN_MS - 1 }), true, "shows again after cooldown");
for (const state of ["loading", "unsupported", "ios-not-installed", "denied", "not-configured"])
  assert.equal(shouldShowPushBanner({ ...base, state }), false, `hidden in ${state}`);
console.log("push-state: all assertions passed");
