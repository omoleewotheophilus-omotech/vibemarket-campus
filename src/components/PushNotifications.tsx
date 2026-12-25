"use client";
import { useCallback, useEffect, useState } from "react";
import { api, btnGhost, btnPrimary } from "@/lib/client";
import { shouldShowPushBanner, type PushState } from "@/lib/push-state";

/* Web Push permission UX.
 * Rules: never prompt on first page load; explain first, prompt only from
 * an explicit Enable tap; dismissal remembered; honest states for
 * unsupported browsers, denied permission, and iOS (installed app only). */

const DISMISS_KEY = "vm-push-dismissed-at";
/* Endpoint this device enabled push with. Lets the banner stay hidden
 * immediately and across reloads, even before async checks finish. */
const ENABLED_KEY = "vm-push-enabled-endpoint";
/* User explicitly turned push off on this device: permission may still be
 * "granted" in the browser, so never silently resubscribe after this. */
const OPTED_OUT_KEY = "vm-push-opted-out";
/* Banner (layout) and settings card (profile/seller) are separate
 * components; this event keeps every instance in sync so enabling in
 * one place hides/updates the other without a reload. */
const CHANGED_EVENT = "vm-push-changed";
const broadcastPushChanged = () => window.dispatchEvent(new Event(CHANGED_EVENT));

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone === true;

export function usePush() {
  const [state, setState] = useState<PushState>("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        setState(isIos() && !isStandalone() ? "ios-not-installed" : "unsupported");
        return;
      }
      const status = await api("/api/push/status").catch(() => null);
      if (!status?.configured) { setState("not-configured"); return; }
      if (Notification.permission === "denied") {
        localStorage.removeItem(ENABLED_KEY); setState("denied"); return;
      }
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (Notification.permission === "granted" && !localStorage.getItem(OPTED_OUT_KEY)) {
        // Permission already granted: heal a lost/rotated subscription
        // silently (no prompt) instead of asking the user to enable again.
        if (!sub && status.publicKey) {
          sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(status.publicKey),
          }).catch(() => null);
        }
        if (sub) {
          // Make sure the server has this device (idempotent re-register
          // only when it looks missing, to avoid a write on every load).
          if (localStorage.getItem(ENABLED_KEY) !== sub.endpoint || !status.devices) {
            await api("/api/push/subscribe", { method: "POST",
              body: JSON.stringify({ subscription: sub.toJSON(), userAgent: navigator.userAgent }) })
              .catch(() => {});
          }
          localStorage.setItem(ENABLED_KEY, sub.endpoint);
          setState("subscribed");
          return;
        }
      }
      localStorage.removeItem(ENABLED_KEY);
      setState("default");
    } catch { setState("unsupported"); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => {
    const onChanged = () => { refresh(); };
    window.addEventListener(CHANGED_EVENT, onChanged);
    return () => window.removeEventListener(CHANGED_EVENT, onChanged);
  }, [refresh]);

  const enable = useCallback(async () => {
    setBusy(true); setError("");
    try {
      const status = await api("/api/push/status");
      const publicKey = status.publicKey || process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!status.configured || !publicKey) { setState("not-configured"); return false; }
      const permission = await Notification.requestPermission();
      if (permission !== "granted") { setState(permission === "denied" ? "denied" : "default"); return false; }
      const reg = await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
      await api("/api/push/subscribe", { method: "POST",
        body: JSON.stringify({ subscription: sub.toJSON(), userAgent: navigator.userAgent }) });
      localStorage.removeItem(OPTED_OUT_KEY);
      localStorage.setItem(ENABLED_KEY, sub.endpoint);
      setState("subscribed");
      broadcastPushChanged();
      return true;
    } catch {
      setError("Notifications could not be enabled on this device. Please try again.");
      return false;
    } finally { setBusy(false); }
  }, []);

  const disable = useCallback(async () => {
    setBusy(true); setError("");
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await api("/api/push/subscribe", { method: "DELETE",
          body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {});
        await sub.unsubscribe().catch(() => {});
      }
      localStorage.removeItem(ENABLED_KEY);
      localStorage.setItem(OPTED_OUT_KEY, "1");
      localStorage.setItem(DISMISS_KEY, String(Date.now())); // don't nag via banner
      setState("default");
      broadcastPushChanged();
    } catch { setError("Could not turn notifications off. Please try again."); }
    finally { setBusy(false); }
  }, []);

  return { state, busy, error, enable, disable, refresh };
}

const BellIcon = () => (
  <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M18 16v-5a6 6 0 1 0-12 0v5l-1.5 3h15ZM10 21a2.2 2.2 0 0 0 4 0" />
  </svg>
);

/** Dismissible banner shown to logged-in users who have not enabled push. */
export function PushBanner({ isSeller }: { isSeller?: boolean }) {
  const { state, busy, error, enable } = usePush();
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const canShow = shouldShowPushBanner({
      state,
      dismissedAt: Number(localStorage.getItem(DISMISS_KEY) || 0),
      enabledOnDevice: !!localStorage.getItem(ENABLED_KEY),
      now: Date.now(),
    });
    if (!canShow) { setVisible(false); return; }
    const t = setTimeout(() => setVisible(true), 4000); // never on first load
    return () => clearTimeout(t);
  }, [state]);
  if (!visible || state !== "default") return null;
  const dismiss = () => { localStorage.setItem(DISMISS_KEY, String(Date.now())); setVisible(false); };
  return <div className="border-b border-brand-100 bg-brand-50">
    <div className="mx-auto flex max-w-site flex-wrap items-center justify-center gap-x-4 gap-y-2 px-4 py-3 lg:px-8">
      <span className="flex items-center gap-2.5 text-sm text-ink">
        <span className="text-brand-700"><BellIcon /></span>
        <span>{isSeller
          ? <><strong>Never miss an order.</strong> Turn on notifications to get alerted instantly about new orders and messages.</>
          : <><strong>Get notified about orders and messages</strong> so you never miss an update from a seller.</>}</span>
      </span>
      <span className="flex items-center gap-2">
        <button type="button" disabled={busy}
          onClick={async () => { if (await enable()) setVisible(false); }}
          className="min-h-[44px] rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50">
          {busy ? "Enabling…" : "Enable notifications"}
        </button>
        {error && <span className="w-full text-center text-sm font-medium text-red-700">{error}</span>}
        <button type="button" onClick={dismiss}
          className="min-h-[44px] rounded-md px-3 py-2 text-sm font-semibold text-muted transition hover:text-ink">
          Not now
        </button>
      </span>
    </div>
  </div>;
}

/** Settings card (profile + seller dashboard) with every permission state. */
export function PushSettingsCard({ seller = false }: { seller?: boolean }) {
  const { state, busy, error, enable, disable } = usePush();
  return <section className="rounded-lg border border-line bg-white p-4 shadow-card sm:p-6">
    <div className="flex items-start gap-3.5">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700"><BellIcon /></span>
      <div className="min-w-0">
        <h2 className="text-lg font-bold text-ink">Notifications</h2>
        <p className="mt-1 text-sm text-muted">
          {seller
            ? "Get an instant alert on this device when a buyer places an order, sends a message, or uploads payment proof — even when VibeMarket is closed."
            : "Get an instant alert on this device when a seller accepts your order, replies to your message, or confirms your payment — even when VibeMarket is closed."}
        </p>
      </div>
    </div>
    <div className="mt-4">
      {state === "loading" && <p className="text-sm text-muted">Checking notification support on this device…</p>}
      {state === "subscribed" && <div className="flex flex-wrap items-center gap-3">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-3 py-1.5 text-sm font-semibold text-green-700">
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m4.5 12.5 5 5 10-11" /></svg>
          Notifications are on for this device
        </span>
        <button type="button" disabled={busy} onClick={disable} className={btnGhost}>
          {busy ? "Turning off…" : "Turn off"}
        </button>
      </div>}
      {state === "default" && <button type="button" disabled={busy} onClick={enable} className={btnPrimary}>
        {busy ? "Enabling…" : "Enable notifications"}
      </button>}
      {state === "denied" && <p className="rounded-md bg-amber-50 px-3.5 py-3 text-sm text-amber-900">
        Notifications are blocked for VibeMarket in this browser. To turn them on, open your
        browser site settings for vibemarket.com.ng, set Notifications to “Allow”, then reload this page.
      </p>}
      {state === "ios-not-installed" && <p className="rounded-md bg-[#fafafa] px-3.5 py-3 text-sm text-[#62646a]">
        On iPhone and iPad, notifications work after you add VibeMarket to your home screen
        (iOS 16.4 or later): tap the <strong className="text-ink">Share</strong> button in Safari,
        choose <strong className="text-ink">“Add to Home Screen”</strong>, open VibeMarket from the
        new icon, then enable notifications here.
      </p>}
      {state === "unsupported" && <p className="text-sm text-muted">
        This browser does not support push notifications. Try Chrome on Android or a recent
        desktop browser — your in-app notifications will keep working either way.
      </p>}
      {state === "not-configured" && <p className="text-sm text-muted">
        Push notifications are not available just yet. Your in-app notifications will keep working.
      </p>}
      {error && <p className="mt-3 text-sm font-medium text-red-700">{error}</p>}
    </div>
  </section>;
}
