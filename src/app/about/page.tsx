import type { Metadata } from "next";
import Link from "next/link";
import { CATEGORIES, LAGOS_CAMPUSES } from "@/lib/types";
import { SITE_URL, SITE_DESCRIPTION, abs } from "@/lib/seo";
import { ALL_FAQS, breadcrumbJsonLd, campusSlug, faqJsonLd } from "@/lib/content";
import { Breadcrumbs, FaqList, Steps, pageWrap, h1Cls, h2Cls, leadCls, bodyCls } from "@/components/content";
import JsonLd from "@/components/JsonLd";

export const metadata: Metadata = {
  title: "What is VibeMarket? Lagos Campus Student Marketplace",
  description:
    "VibeMarket is a student marketplace for Lagos campuses: free storefronts, listings in ₦, in-app chat and orders, and pay on delivery after inspecting the item at a campus meetup.",
  alternates: { canonical: "/about" },
  openGraph: {
    title: "What is VibeMarket? — Your Campus. Your Marketplace.",
    description: SITE_DESCRIPTION, type: "website", url: abs("/about"),
  },
};

const teaserFaqs = ALL_FAQS.filter((f) => [
  "Is it free to open a store on VibeMarket?",
  "How does pay on delivery work on VibeMarket?",
  "Does VibeMarket process payments or hold money in escrow?",
].includes(f.q));

export default function AboutPage() {
  return (
    <div className={pageWrap}>
      <JsonLd data={[
        {
          "@context": "https://schema.org", "@type": "Organization",
          "@id": `${SITE_URL}/#organization`, name: "VibeMarket",
          slogan: "Your Campus. Your Marketplace.", url: SITE_URL,
          logo: abs("/icon-512.png"), email: "officialvibemarket@gmail.com",
          description: SITE_DESCRIPTION,
          areaServed: { "@type": "City", name: "Lagos, Nigeria" },
          contactPoint: { "@type": "ContactPoint", email: "officialvibemarket@gmail.com", contactType: "customer support" },
        },
        {
          "@context": "https://schema.org", "@type": "AboutPage",
          name: "What is VibeMarket?", url: abs("/about"), inLanguage: "en-NG",
          about: { "@id": `${SITE_URL}/#organization` },
          mainEntity: { "@id": `${SITE_URL}/#organization` },
        },
        breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "About", path: "/about" }]),
        faqJsonLd(teaserFaqs),
      ]} />
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "About" }]} />
      <h1 className={h1Cls}>What is VibeMarket?</h1>
      <p className={leadCls}>
        VibeMarket is a student marketplace for campuses across Lagos, Nigeria. Students and
        campus businesses open free storefronts, list products and services priced in Nigerian
        Naira (₦), and buyers discover them, chat with sellers in the app, place orders, and
        usually pay on delivery after inspecting the item at a campus meetup. Its tagline is
        “Your Campus. Your Marketplace.”
      </p>
      <p className={`mt-4 max-w-3xl ${bodyCls}`}>
        Unlike selling only through WhatsApp status or social media posts — where only your
        contacts see your products and posts disappear — a VibeMarket storefront stays visible
        to students searching your campus, with listings, chats, orders, meetup confirmation,
        and reviews organised in one place.
      </p>

      <section className="mt-10">
        <h2 className={h2Cls}>Who VibeMarket is for</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {[
            { t: "Student sellers", d: "Students and campus businesses selling fashion, food, phones, books, beauty products, gadgets, or services to people on their own campus." },
            { t: "Student buyers", d: "Students who want to find products and services near their hostel or faculty, compare sellers, and inspect items before paying." },
            { t: "Campus communities", d: "Anyone buying from or selling to Lagos campus students, across LASUSTECH, UNILAG, LASU, YABATECH, and other campuses." },
          ].map((c) => (
            <div key={c.t} className="rounded-lg border border-line bg-white p-4">
              <h3 className="font-semibold text-ink">{c.t}</h3>
              <p className="mt-1 text-sm leading-relaxed text-[#62646a]">{c.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-10">
        <h2 className={h2Cls}>How buying works</h2>
        <div className="mt-4">
          <Steps steps={[
            { title: "Discover", text: "Search or browse by category and campus, and compare real listings, prices in ₦, reviews, and seller response times." },
            { title: "Chat and order", text: "Message the seller in the app with questions, then place your order. Pay on delivery is the default and recommended option." },
            { title: "Agree the meetup", text: "The seller accepts, sets any delivery fee, and you both agree and confirm a meetup place and time. You receive a 4-digit handover code only you can see." },
            { title: "Inspect, then pay", text: "Meet in a public campus place, inspect the item, pay the seller directly, and give them the handover code to complete the order. Then leave a verified-order review." },
          ]} />
        </div>
      </section>

      <section className="mt-10">
        <h2 className={h2Cls}>How selling works</h2>
        <div className="mt-4">
          <Steps steps={[
            { title: "Open a free storefront", text: "Create an account, verify your email with a 6-digit code, and set up your store with a name, description, category, and campus." },
            { title: "List your products", text: "Add photos, prices in ₦, and descriptions. Listings publish immediately — no approval wait, and seller verification is optional." },
            { title: "Receive chats and orders", text: "Buyers message you first and place orders in the app. Accept orders, set delivery fees, and confirm meetups from your seller dashboard." },
            { title: "Get paid and reviewed", text: "Buyers pay you directly, usually on delivery. Completed orders earn verified-order reviews, and a shareable review link lets past customers review you too." },
          ]} />
        </div>
        <p className="mt-4">
          <Link href="/sell-on-vibemarket" className="inline-flex min-h-[44px] items-center font-semibold text-brand-700 hover:underline">Read the full seller guide →</Link>
        </p>
      </section>

      <section className="mt-10 rounded-lg border border-line bg-[#f7f5fb] px-5 py-6 sm:px-6">
        <h2 className={h2Cls}>Safety: inspect first, then pay</h2>
        <p className={`mt-2 max-w-3xl ${bodyCls}`}>
          VibeMarket records orders but does not process payments, hold money in escrow, or
          charge commission — buyers and sellers pay each other directly. That is why pay on
          delivery is the default: nobody should have to send money to a stranger in advance.
          Email verification is required to message, order, and sell; sellers can optionally
          earn a Verified badge; no-shows and disputes go on reliability records the admin
          team can act on. Meet in a public place on campus and inspect before paying.
        </p>
      </section>

      <section className="mt-10">
        <h2 className={h2Cls}>Campuses served</h2>
        <p className={`mt-2 max-w-3xl ${bodyCls}`}>
          VibeMarket serves Lagos campuses. Each campus page shows live listings and stores
          for that campus:
        </p>
        <ul className="mt-4 grid grid-cols-1 gap-2 min-[480px]:grid-cols-2 lg:grid-cols-3">
          {LAGOS_CAMPUSES.map((c) => (
            <li key={c.id}>
              <Link href={`/campus/${campusSlug(c)}`} className="flex min-h-[48px] items-center justify-between gap-2 rounded-lg border border-line bg-white px-4 py-2.5 transition hover:border-brand-200">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-ink">{c.shortName}</span>
                  <span className="block truncate text-[13px] text-muted">{c.name} · {c.city}</span>
                </span>
                <span className="shrink-0 text-brand-700" aria-hidden="true">→</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-10">
        <h2 className={h2Cls}>Categories</h2>
        <p className="mt-3 flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <Link key={c} href={`/explore?category=${encodeURIComponent(c)}`}
              className="inline-flex min-h-[40px] items-center rounded-full border border-[#c5c6c9] bg-white px-3.5 py-1.5 text-sm font-medium text-[#404145] transition hover:border-brand-600 hover:text-brand-700">
              {c}
            </Link>
          ))}
        </p>
      </section>

      <section className="mt-10">
        <h2 className={h2Cls}>Common questions</h2>
        <div className="mt-4"><FaqList faqs={teaserFaqs} /></div>
        <p className="mt-3">
          <Link href="/faq" className="inline-flex min-h-[44px] items-center font-semibold text-brand-700 hover:underline">See all frequently asked questions →</Link>
        </p>
      </section>

      <section className="mt-10 border-t border-line pt-6">
        <h2 className={h2Cls}>Contact</h2>
        <p className={`mt-2 ${bodyCls}`}>
          Email <a href="mailto:officialvibemarket@gmail.com" className="font-semibold text-brand-700 hover:underline">officialvibemarket@gmail.com</a>.
          For a problem with a specific listing, store, or order, use the report option on that
          page so the admin team can see exactly what you are reporting.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href="/explore" className="inline-flex min-h-[44px] items-center rounded-md bg-brand-600 px-5 py-2.5 font-semibold text-white transition hover:bg-brand-700">Explore the marketplace</Link>
          <Link href="/register?role=seller" className="inline-flex min-h-[44px] items-center rounded-md border border-brand-600 px-5 py-2.5 font-semibold text-brand-700 transition hover:bg-brand-600 hover:text-white">Open your free storefront</Link>
        </div>
      </section>
    </div>
  );
}
