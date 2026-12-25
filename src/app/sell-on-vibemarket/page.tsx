import type { Metadata } from "next";
import Link from "next/link";
import { abs } from "@/lib/seo";
import { ALL_FAQS, breadcrumbJsonLd, faqJsonLd } from "@/lib/content";
import { Breadcrumbs, FaqList, Steps, pageWrap, h1Cls, h2Cls, leadCls, bodyCls } from "@/components/content";
import JsonLd from "@/components/JsonLd";

export const metadata: Metadata = {
  title: "How to Sell to Students on Campus — Seller Guide",
  description:
    "Open a free VibeMarket storefront and sell to students on Lagos campuses: list products in ₦, receive chats and orders, confirm meetups, get paid on delivery, and collect reviews.",
  alternates: { canonical: "/sell-on-vibemarket" },
  openGraph: {
    title: "Sell on VibeMarket — Your Campus. Your Marketplace.",
    description: "Free storefronts for Lagos campus student sellers: listings publish immediately, buyers order in-app, and pay on delivery after inspecting the item.",
    type: "website", url: abs("/sell-on-vibemarket"),
  },
};

const sellerFaqs = ALL_FAQS.filter((f) => [
  "Is it free to open a store on VibeMarket?",
  "How do reviews work for sellers?",
  "Do I need student ID verification to sell?",
].includes(f.q));

const COMPARISON: { label: string; whatsapp: string; vibemarket: string }[] = [
  { label: "Who sees your products", whatsapp: "Only your contacts and status viewers", vibemarket: "Students searching your campus and other Lagos campuses" },
  { label: "How long posts last", whatsapp: "Status disappears in 24 hours; you repost daily", vibemarket: "Listings stay up until you remove or sell out" },
  { label: "Orders", whatsapp: "Tracked manually across chat threads", vibemarket: "Recorded in-app with status, meetup confirmation, and a handover code" },
  { label: "Payment trust", whatsapp: "Buyers must trust you before paying", vibemarket: "Pay on delivery: buyer inspects first, then pays you directly" },
  { label: "Reviews", whatsapp: "Screenshots and word of mouth", vibemarket: "Verified-order reviews plus a shareable review link for past customers" },
  { label: "Cost", whatsapp: "Free, but limited reach", vibemarket: "Free storefront, no commission currently" },
];

export default function SellGuidePage() {
  return (
    <div className={pageWrap}>
      <JsonLd data={[
        {
          "@context": "https://schema.org", "@type": "HowTo",
          name: "How to sell to students on campus with VibeMarket",
          description: "Open a free VibeMarket storefront, list products priced in ₦, receive chats and orders, confirm a campus meetup, and get paid on delivery.",
          totalTime: "PT10M",
          step: [
            { "@type": "HowToStep", position: 1, name: "Create your account", text: "Register on vibemarket.com.ng and verify your email with the 6-digit code sent to your inbox.", url: abs("/register?role=seller") },
            { "@type": "HowToStep", position: 2, name: "Open your storefront", text: "Add your store name, description, category, and campus. Opening a store is free." },
            { "@type": "HowToStep", position: 3, name: "List your products", text: "Add photos, prices in ₦, and clear descriptions. Listings publish immediately with no approval wait." },
            { "@type": "HowToStep", position: 4, name: "Receive chats and orders", text: "Buyers message you first and place orders in the app. Accept orders and set any delivery fee from your seller dashboard." },
            { "@type": "HowToStep", position: 5, name: "Meet, get paid, complete", text: "Confirm a public campus meetup, hand over the item after the buyer inspects and pays you directly, and enter their 4-digit handover code to complete the order." },
          ],
        },
        faqJsonLd(sellerFaqs),
        breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Sell on VibeMarket", path: "/sell-on-vibemarket" }]),
      ]} />
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Sell on VibeMarket" }]} />
      <h1 className={h1Cls}>How to sell to students on campus</h1>
      <p className={leadCls}>
        Open a free VibeMarket storefront, list your products with photos and prices in ₦, and
        students on your campus and other Lagos campuses can discover your store, message you,
        and place orders. Listings publish immediately, there is no commission currently, and
        buyers usually pay on delivery after inspecting the item — so nobody has to send money
        to a stranger in advance.
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link href="/register?role=seller" className="inline-flex min-h-[44px] items-center rounded-md bg-brand-600 px-5 py-2.5 font-semibold text-white transition hover:bg-brand-700">Open your free storefront</Link>
        <Link href="/stores" className="inline-flex min-h-[44px] items-center rounded-md border border-brand-600 px-5 py-2.5 font-semibold text-brand-700 transition hover:bg-brand-600 hover:text-white">See campus stores</Link>
      </div>

      <section className="mt-10">
        <h2 className={h2Cls}>Start selling in five steps</h2>
        <div className="mt-4">
          <Steps steps={[
            { title: "Create your account", text: "Register and verify your email with the 6-digit code sent to your inbox. A buyer account can activate selling without a second account." },
            { title: "Open your storefront", text: "Add your store name, description, main category, and campus. Your store gets its own shareable link." },
            { title: "List your products", text: "Photos, honest descriptions, condition, and prices in ₦. Listings publish immediately — verification is optional." },
            { title: "Receive chats and orders", text: "Buyers start conversations and place orders. Enable push notifications so you never miss an order, and reply quickly — your response time shows on your store." },
            { title: "Meet, get paid, complete", text: "Confirm a public campus meetup, let the buyer inspect, receive payment directly, and enter their handover code to complete the order and earn a verified-order review." },
          ]} />
        </div>
      </section>

      <section className="mt-10">
        <h2 className={h2Cls}>VibeMarket vs selling only on WhatsApp</h2>
        <p className={`mt-2 max-w-3xl ${bodyCls}`}>
          WhatsApp is where many campus sellers start, and it still works for chatting with
          people who already know you. The difference is discovery and organisation:
        </p>
        <div className="mt-4 overflow-x-auto rounded-lg border border-line bg-white">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-[#f7f5fb]">
                <th scope="col" className="px-4 py-3 font-bold text-ink"> </th>
                <th scope="col" className="px-4 py-3 font-bold text-ink">WhatsApp only</th>
                <th scope="col" className="px-4 py-3 font-bold text-brand-700">VibeMarket</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {COMPARISON.map((row) => (
                <tr key={row.label}>
                  <th scope="row" className="px-4 py-3 align-top font-semibold text-ink">{row.label}</th>
                  <td className="px-4 py-3 align-top text-[#62646a]">{row.whatsapp}</td>
                  <td className="px-4 py-3 align-top text-[#404145]">{row.vibemarket}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className={`mt-3 max-w-3xl text-sm text-muted`}>
          Many sellers use both: share your VibeMarket store link on WhatsApp status so new
          buyers can browse everything you sell, order in the app, and pay on delivery.
        </p>
      </section>

      <section className="mt-10">
        <h2 className={h2Cls}>Collect reviews that build trust</h2>
        <p className={`mt-2 max-w-3xl ${bodyCls}`}>
          Completed orders earn <strong>verified-order reviews</strong>, which count double in
          your overall rating. Your seller dashboard also gives you a{" "}
          <strong>shareable review link</strong> to send past customers: they sign up, verify
          their email, and leave a <strong>customer review</strong> that counts single. Both
          kinds are labelled honestly, so buyers can see exactly where your rating comes from.
        </p>
      </section>

      <section className="mt-10">
        <h2 className={h2Cls}>Tips that help sellers get orders</h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {[
            { t: "Reply fast", d: "Your typical response time and last-active status show on your store. Enable push notifications and answer chats quickly." },
            { t: "Use clear photos and prices", d: "Real photos, the exact condition, sizes, and a price in ₦ on every listing. Buyers skip listings they have to ask about." },
            { t: "Keep pay on delivery on", d: "Inspect-first payment removes the biggest reason buyers hesitate with a new seller." },
            { t: "Share your store link", d: "Post your storefront and review links on WhatsApp status and campus groups so past customers can find and review you." },
            { t: "Show up to meetups", d: "Confirmed meetups are commitments. No-shows go on your reliability record and repeated reports trigger a warning." },
            { t: "Consider verification", d: "Optional seller verification earns a Verified badge after approval, which helps buyers trust a new store." },
          ].map((tip) => (
            <li key={tip.t} className="rounded-lg border border-line bg-white p-4">
              <h3 className="font-semibold text-ink">{tip.t}</h3>
              <p className="mt-1 text-sm leading-relaxed text-[#62646a]">{tip.d}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-10">
        <h2 className={h2Cls}>Seller questions</h2>
        <div className="mt-4"><FaqList faqs={sellerFaqs} /></div>
        <p className="mt-3">
          <Link href="/faq" className="inline-flex min-h-[44px] items-center font-semibold text-brand-700 hover:underline">See all frequently asked questions →</Link>
        </p>
      </section>
    </div>
  );
}
