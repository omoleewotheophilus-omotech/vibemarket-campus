import type { Metadata } from "next";
import Link from "next/link";
import { abs } from "@/lib/seo";
import { ALL_FAQS, FAQ_GROUPS, breadcrumbJsonLd, faqJsonLd } from "@/lib/content";
import { Breadcrumbs, FaqList, pageWrap, h1Cls, h2Cls, leadCls } from "@/components/content";
import JsonLd from "@/components/JsonLd";

export const metadata: Metadata = {
  title: "VibeMarket FAQ — Buying, Selling, Pay on Delivery and Safety",
  description:
    "Answers about VibeMarket, the Lagos campus student marketplace: how buying and selling work, pay on delivery with a handover code, reviews, email verification, notifications, and installing the app.",
  alternates: { canonical: "/faq" },
  openGraph: {
    title: "VibeMarket FAQ — Your Campus. Your Marketplace.",
    description: "How buying, selling, pay on delivery, reviews, and safety work on VibeMarket, the Lagos campus student marketplace.",
    type: "website", url: abs("/faq"),
  },
};

export default function FaqPage() {
  return (
    <div className={pageWrap}>
      <JsonLd data={[
        faqJsonLd(ALL_FAQS),
        breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "FAQ", path: "/faq" }]),
      ]} />
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "FAQ" }]} />
      <h1 className={h1Cls}>Frequently asked questions</h1>
      <p className={leadCls}>
        VibeMarket is a student marketplace for campuses across Lagos, Nigeria. Students open
        free storefronts, list products priced in ₦, and buyers order in the app and usually
        pay on delivery after inspecting the item. Here are direct answers about buying,
        selling, safety, and your account.
      </p>

      {FAQ_GROUPS.map((group) => (
        <section key={group.title} className="mt-10">
          <h2 className={h2Cls}>{group.title}</h2>
          <div className="mt-4"><FaqList faqs={group.faqs} /></div>
        </section>
      ))}

      <section className="mt-10 rounded-lg border border-line bg-[#f7f5fb] px-5 py-6 sm:px-6">
        <h2 className={h2Cls}>Still need help?</h2>
        <p className="mt-2 max-w-3xl text-[15px] leading-relaxed text-[#404145]">
          Email <a href="mailto:officialvibemarket@gmail.com" className="font-semibold text-brand-700 hover:underline">officialvibemarket@gmail.com</a>,
          or read <Link href="/about" className="font-semibold text-brand-700 hover:underline">what VibeMarket is</Link> and
          the <Link href="/sell-on-vibemarket" className="font-semibold text-brand-700 hover:underline">seller guide</Link>.
          For a problem with a listing, store, or order, use the report option on that page.
        </p>
      </section>
    </div>
  );
}
