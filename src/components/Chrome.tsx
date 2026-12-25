"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { CATEGORIES } from "@/lib/types";
import { PushBanner } from "@/components/PushNotifications";

/* ---------- PWA install: never auto-prompt. Capture the browser event and
   only offer installation from discreet menu/footer/profile items. ---------- */
declare global { interface Window { __vmInstallPrompt?: any } }
export function useInstallPrompt() {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    const check = () => setAvailable(!!window.__vmInstallPrompt);
    check();
    window.addEventListener("vm-install-available", check);
    window.addEventListener("appinstalled", check);
    return () => { window.removeEventListener("vm-install-available", check); window.removeEventListener("appinstalled", check); };
  }, []);
  const install = async () => {
    const prompt = window.__vmInstallPrompt;
    if (!prompt) return;
    prompt.prompt();
    await prompt.userChoice.catch(() => {});
    window.__vmInstallPrompt = undefined;
    window.dispatchEvent(new Event("vm-install-available"));
  };
  return { available, install };
}

export function InstallAppButton({ className = "", iosHint = false }: { className?: string; iosHint?: boolean }) {
  const { available, install } = useInstallPrompt();
  const [isIos, setIsIos] = useState(false);
  const [standalone, setStandalone] = useState(false);
  useEffect(() => {
    setIsIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    setStandalone(window.matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone === true);
  }, []);
  if (standalone) return null;
  if (available) {
    return <button type="button" onClick={install} className={className}>Install app</button>;
  }
  if (iosHint && isIos) {
    return <p className="text-sm text-muted">To install VibeMarket on this iPhone, tap the Share button in Safari, then “Add to Home Screen”.</p>;
  }
  return null;
}


const INSTALL_DISMISS_KEY = "vm-install-dismissed-at";
const INSTALL_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

/** Lovable-style install card: slides up after a short delay when the app is
 *  installable (Android/desktop Chrome) or on iOS Safari. Dismissal is
 *  remembered for 7 days; never shows when already installed. */
export function InstallPrompt() {
  const { available, install } = useInstallPrompt();
  const [visible, setVisible] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [showIosSteps, setShowIosSteps] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone === true;
    if (standalone) return;
    const dismissedAt = Number(localStorage.getItem(INSTALL_DISMISS_KEY) || 0);
    if (Date.now() - dismissedAt < INSTALL_COOLDOWN_MS) return;
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !(window as any).MSStream;
    setIsIos(ios);
    if (!ios && !window.__vmInstallPrompt) return; // wait for beforeinstallprompt
    const t = setTimeout(() => setVisible(true), 2500);
    return () => clearTimeout(t);
  }, [available]);

  if (!visible || (!available && !isIos)) return null;

  const dismiss = () => {
    localStorage.setItem(INSTALL_DISMISS_KEY, String(Date.now()));
    setVisible(false);
  };

  return <div role="dialog" aria-label="Install VibeMarket"
    className="vm-slide-up fixed inset-x-3 bottom-[calc(68px+env(safe-area-inset-bottom))] z-50 rounded-xl border border-line bg-white p-4 shadow-pop sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-[380px] sm:p-5">
    <button type="button" onClick={dismiss} aria-label="Dismiss install prompt"
      className="absolute right-1.5 top-1.5 flex h-11 w-11 items-center justify-center rounded-full text-muted transition hover:bg-gray-100 hover:text-ink">
      <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
    </button>
    <div className="flex items-start gap-3.5 pr-6">
      <img src="/icon-192.png" alt="" className="h-12 w-12 shrink-0 rounded-xl" />
      <div className="min-w-0">
        <h2 className="text-base font-bold leading-snug text-ink">Install VibeMarket</h2>
        <p className="mt-0.5 text-sm leading-snug text-muted">Add the campus marketplace to your home screen.</p>
      </div>
    </div>
    {showIosSteps
      ? <p className="mt-4 rounded-md bg-[#fafafa] px-3.5 py-3 text-sm text-[#62646a]">
          Tap the <span className="font-semibold text-ink">Share</span> button in Safari, then choose
          <span className="font-semibold text-ink"> “Add to Home Screen”</span> and tap <span className="font-semibold text-ink">Add</span>.
        </p>
      : <button type="button"
          onClick={async () => { if (available) { await install(); setVisible(false); } else setShowIosSteps(true); }}
          className="mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-md bg-brand-600 px-5 py-3 text-[15px] font-semibold text-white transition hover:bg-brand-700">
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12m0 0 4.5-4.5M12 15 7.5 10.5M4 19h16" /></svg>
          Install app
        </button>}
  </div>;
}

/* ---------- Icons (inline SVG, no emoji) ---------- */
const I = ({ d, className = "h-6 w-6" }: { d: string; className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
export const IconSearch = ({ className = "h-5 w-5" }) => <I className={className} d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm10 17-4.35-4.35" />;
const IconHome = ({ className = "h-6 w-6" }) => <I className={className} d="m3 10.5 9-7.5 9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1Z" />;
const IconCompass = ({ className = "h-6 w-6" }) => <><svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5Z" /></svg></>;
const IconHeart = ({ className = "h-6 w-6" }) => <I className={className} d="M12 20.5C7 16.5 3.5 13.3 3.5 9.6A4.6 4.6 0 0 1 12 6.7a4.6 4.6 0 0 1 8.5 2.9c0 3.7-3.5 6.9-8.5 10.9Z" />;
const IconOrders = ({ className = "h-6 w-6" }) => <I className={className} d="M6 3h12v18l-2-1.5L14 21l-2-1.5L10 21l-2-1.5L6 21Z M9 8h6M9 12h6" />;
const IconUser = ({ className = "h-6 w-6" }) => <><svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5c1.4-3.4 4.2-5 7.5-5s6.1 1.6 7.5 5" /></svg></>;
const IconChat = ({ className = "h-6 w-6" }) => <I className={className} d="M21 12a8 8 0 0 1-8 8H4l-1 1V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8Z" />;
const IconBell = ({ className = "h-6 w-6" }) => <I className={className} d="M18 16v-5a6 6 0 1 0-12 0v5l-1.5 3h15ZM10 21a2.2 2.2 0 0 0 4 0" />;

const SHORT_CATEGORY: Record<string, string> = {
  "Fashion and Clothing": "Fashion",
  "Shoes and Footwear": "Shoes",
  "Phones and Electronics": "Phones & Electronics",
  "Beauty and Skincare": "Beauty & Skincare",
  "Food and Drinks": "Food & Drinks",
  "Books and Academic Materials": "Books & Study",
  "Accessories": "Accessories",
  "Home and Living": "Home & Living",
  "Gadgets": "Gadgets",
  "Services": "Services",
  "Other": "More",
};

export function Logo() {
  return <Link href="/" className="inline-flex min-h-[44px] shrink-0 items-center text-[20px] font-bold leading-none tracking-tight text-ink min-[400px]:text-[24px]" aria-label="VibeMarket home">
    Vibe<span className="text-brand-600">Market</span><span className="text-brand-600">.</span>
  </Link>;
}

function SearchBox({ autoFocus = false }: { autoFocus?: boolean }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  return <form className="flex w-full overflow-hidden rounded-md border border-[#c5c6c9] bg-white transition focus-within:border-ink"
    onSubmit={(e) => { e.preventDefault(); router.push(`/explore?search=${encodeURIComponent(q)}`); }}>
    <input value={q} autoFocus={autoFocus} onChange={(e) => setQ(e.target.value)}
      placeholder="What are you looking for on campus?" aria-label="Search VibeMarket"
      className="h-11 min-w-0 flex-1 px-4 text-base sm:text-[15px] text-ink placeholder:text-muted outline-none" />
    <button type="submit" aria-label="Search" className="flex w-12 shrink-0 items-center justify-center bg-brand-600 text-white transition hover:bg-brand-700">
      <IconSearch />
    </button>
  </form>;
}

export default function Chrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [me, setMe] = useState<any>(null);
  useEffect(() => { api("/api/bootstrap").then(setMe).catch(() => {}); }, [pathname]);
  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").then((r) => r.update()).catch(() => {});
    // Capture the browser install event so our own polished install card
    // (and the footer/profile items) can trigger it at the right moment.
    const onPrompt = (e: Event) => {
      e.preventDefault();
      window.__vmInstallPrompt = e;
      window.dispatchEvent(new Event("vm-install-available"));
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);
  const user = me?.user;
  // Privacy-respecting page-view beacon (public pages only; server also
  // rejects private paths). No cookies, no raw IP stored server-side.
  useEffect(() => {
    const path = pathname + window.location.search;
    const payload = JSON.stringify({ path, referrer: document.referrer || "" });
    try {
      if (navigator.sendBeacon) navigator.sendBeacon("/api/analytics/beacon",
        new Blob([payload], { type: "application/json" }));
      else fetch("/api/analytics/beacon", { method: "POST", headers: { "Content-Type": "application/json" },
        body: payload, keepalive: true }).catch(() => {});
    } catch { /* analytics must never break the page */ }
  }, [pathname]);
  const bottomNav = [
    { href: "/", label: "Home", Icon: IconHome },
    { href: "/explore", label: "Explore", Icon: IconCompass },
    { href: "/saved", label: "Saved", Icon: IconHeart },
    { href: "/orders", label: "Orders", Icon: IconOrders },
    { href: user ? "/profile" : "/login", label: "Profile", Icon: IconUser },
  ];
  const badge = (n: number) => n > 0 && (
    <span className="absolute right-0 top-0 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand-600 px-1 text-[11px] font-bold leading-none text-white">{n}</span>
  );

  return <>
    <header className="sticky top-0 z-40 bg-white">
      <div className="border-b border-line">
        <div className="mx-auto flex h-16 max-w-site items-center gap-1.5 px-3 min-[400px]:gap-2 sm:h-[72px] sm:gap-4 sm:px-4 lg:px-8">
          <Logo />
          <div className="mx-2 hidden max-w-[560px] flex-1 md:block lg:mx-8"><SearchBox /></div>
          <nav className="ml-auto flex items-center gap-1 text-[15px] font-semibold text-[#62646a] sm:gap-2" aria-label="Main">
            <Link href="/explore" className="hidden px-2 py-2 transition hover:text-brand-700 lg:block">Explore</Link>
            <Link href="/stores" className="hidden px-2 py-2 transition hover:text-brand-700 lg:block">Stores</Link>
            {user?.role === "seller"
              ? <Link href="/sell" className="hidden px-2 py-2 transition hover:text-brand-700 sm:block">Seller dashboard</Link>
              : <Link href={user ? "/profile#sell" : "/register?role=seller"} className="hidden px-2 py-2 transition hover:text-brand-700 sm:block">Become a Seller</Link>}
            {user?.adminRole && <Link href="/admin"
              className="ml-0.5 inline-flex min-h-[44px] items-center rounded-md bg-brand-600 px-3 py-2 text-sm font-bold text-white transition hover:bg-brand-700 sm:ml-1 sm:px-3.5 sm:text-[15px]">
              Admin</Link>}
            {user && <>
              <Link href="/messages" aria-label="Messages" className="relative flex h-11 w-11 items-center justify-center rounded-full transition hover:bg-gray-100 hover:text-brand-700">
                <IconChat />{badge(me.unreadMessages || 0)}
              </Link>
              <Link href="/notifications" aria-label="Notifications" className="relative flex h-11 w-11 items-center justify-center rounded-full transition hover:bg-gray-100 hover:text-brand-700">
                <IconBell />{badge(me.unread || 0)}
              </Link>
              <Link href="/profile" aria-label="Your profile" className="ml-1 hidden h-11 w-11 shrink-0 items-center justify-center sm:flex"><span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-brand-600 text-sm font-bold text-white">
                {user.avatarUrl ? <img src={user.avatarUrl} alt="" className="h-full w-full object-cover" /> : user.name.slice(0, 1).toUpperCase()}</span>
              </Link>
            </>}
            {!user && <>
              <Link href="/login" className="inline-flex min-h-[44px] items-center px-2 py-2 transition hover:text-brand-700">Sign in</Link>
              <Link href="/register" className="ml-1 inline-flex min-h-[44px] items-center rounded-md border border-brand-600 px-4 py-2 font-semibold text-brand-700 transition hover:bg-brand-600 hover:text-white">Join</Link>
            </>}
          </nav>
        </div>
        <div className="px-4 pb-3 md:hidden"><SearchBox /></div>
      </div>
      <div className="border-b border-line">
        <nav className="no-scrollbar mx-auto flex max-w-site items-center gap-5 overflow-x-auto px-4 sm:gap-7 lg:px-8" aria-label="Categories">
          {CATEGORIES.map((c) => (
            <Link key={c} href={`/explore?category=${encodeURIComponent(c)}`}
              className="inline-flex min-h-[44px] items-center whitespace-nowrap border-b-2 border-transparent py-2.5 text-sm text-[#62646a] transition hover:border-brand-600 hover:text-ink">
              {SHORT_CATEGORY[c] || c}
            </Link>
          ))}
        </nav>
      </div>
    </header>

    {user && me?.emailVerification?.required && pathname !== "/verify-email" && (
      <div className="border-b border-amber-200 bg-amber-50">
        <div className="mx-auto flex max-w-site flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 py-2.5 text-center text-sm text-amber-900 lg:px-8">
          <span>Verify your email to message sellers, place orders and sell on VibeMarket.</span>
          <Link href="/verify-email" className="font-bold text-brand-700 hover:underline">Verify your email</Link>
        </div>
      </div>
    )}

    {user && !["/verify-email", "/login", "/register", "/profile"].includes(pathname) &&
      pathname !== "/sell" && !pathname.startsWith("/sell/") &&
      <PushBanner isSeller={user.role === "seller"} />}

    <main className="min-h-[70vh] pb-[calc(72px+env(safe-area-inset-bottom))] sm:pb-0">{children}</main>

    <footer className="border-t border-line bg-white pb-[calc(64px+env(safe-area-inset-bottom))] sm:pb-0">
      <div className="mx-auto grid max-w-site grid-cols-2 gap-x-6 gap-y-8 px-4 py-10 sm:py-12 md:grid-cols-4 lg:px-8">
        <div className="col-span-2 md:col-span-1">
          <Logo />
          <p className="mt-3 max-w-xs text-sm text-muted">Your Campus. Your Marketplace. Buy and sell products and services with students across Lagos campuses.</p>
        </div>
        <nav aria-label="Marketplace">
          <h3 className="text-sm font-bold text-ink">Marketplace</h3>
          <ul className="mt-2 text-sm text-muted">
            <li><Link href="/explore" className="inline-flex min-h-[40px] items-center hover:text-brand-700 hover:underline">Explore products</Link></li>
            <li><Link href="/stores" className="inline-flex min-h-[40px] items-center hover:text-brand-700 hover:underline">Discover stores</Link></li>
            <li><Link href="/explore?sort=popular" className="inline-flex min-h-[40px] items-center hover:text-brand-700 hover:underline">Popular on campus</Link></li>
            <li><Link href="/saved" className="inline-flex min-h-[40px] items-center hover:text-brand-700 hover:underline">Saved items</Link></li>
            <li><Link href="/campus" className="inline-flex min-h-[40px] items-center hover:text-brand-700 hover:underline">Browse by campus</Link></li>
            <li><Link href="/about" className="inline-flex min-h-[40px] items-center hover:text-brand-700 hover:underline">About VibeMarket</Link></li>
            <li><Link href="/faq" className="inline-flex min-h-[40px] items-center hover:text-brand-700 hover:underline">FAQ</Link></li>
          </ul>
        </nav>
        <nav aria-label="Selling">
          <h3 className="text-sm font-bold text-ink">Selling</h3>
          <ul className="mt-2 text-sm text-muted">
            <li><Link href="/sell-on-vibemarket" className="inline-flex min-h-[40px] items-center hover:text-brand-700 hover:underline">How to sell on campus</Link></li>
            <li><Link href="/register?role=seller" className="inline-flex min-h-[40px] items-center hover:text-brand-700 hover:underline">Become a Seller</Link></li>
            <li><Link href="/sell" className="inline-flex min-h-[40px] items-center hover:text-brand-700 hover:underline">Seller dashboard</Link></li>
            <li><Link href="/sell/products/new" className="inline-flex min-h-[40px] items-center hover:text-brand-700 hover:underline">List a product</Link></li>
            <li><Link href="/sell/verification" className="inline-flex min-h-[40px] items-center hover:text-brand-700 hover:underline">Seller verification</Link></li>
          </ul>
        </nav>
        <nav aria-label="Account">
          <h3 className="text-sm font-bold text-ink">Account</h3>
          <ul className="mt-2 text-sm text-muted">
            <li><Link href="/login" className="inline-flex min-h-[40px] items-center hover:text-brand-700 hover:underline">Sign in</Link></li>
            <li><Link href="/register" className="inline-flex min-h-[40px] items-center hover:text-brand-700 hover:underline">Join VibeMarket</Link></li>
            <li><Link href="/orders" className="inline-flex min-h-[40px] items-center hover:text-brand-700 hover:underline">Your orders</Link></li>
            <li><Link href="/messages" className="inline-flex min-h-[40px] items-center hover:text-brand-700 hover:underline">Messages</Link></li>
            <li><InstallAppButton className="inline-flex min-h-[40px] items-center hover:text-brand-700 hover:underline" /></li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-site flex-wrap items-center gap-x-6 gap-y-2 px-4 py-5 text-[13px] text-muted lg:px-8">
          <span>© {new Date().getFullYear()} VibeMarket</span>
          <span>Lagos campuses · Prices in ₦</span>
          <span>VibeMarket records orders but does not process or guarantee payments — buyers and sellers pay each other directly.</span>
        </div>
      </div>
    </footer>

    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] sm:hidden" aria-label="Mobile">
      <div className="grid grid-cols-5">
        {bottomNav.map(({ href, label, Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return <Link key={label} href={href} aria-current={active ? "page" : undefined}
            className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${active ? "text-brand-700" : "text-muted"}`}>
            <Icon className="h-6 w-6" />{label}
          </Link>;
        })}
      </div>
    </nav>
    <InstallPrompt />
  </>;
}
