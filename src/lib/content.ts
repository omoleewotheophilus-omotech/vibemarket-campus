import { LAGOS_CAMPUSES, type Campus } from "@/lib/types";
import { abs } from "@/lib/seo";

/**
 * AEO/GEO content layer: answer-first, factual copy about VibeMarket.
 * Only real product facts — no invented statistics, users, or claims.
 */

export const campusSlug = (c: Campus) => c.id;
export const campusBySlug = (slug: string) =>
  LAGOS_CAMPUSES.find((c) => c.id === slug) || null;

export interface Faq { q: string; a: string; links?: { label: string; href: string }[] }
export interface FaqGroup { title: string; faqs: Faq[] }

export const FAQ_GROUPS: FaqGroup[] = [
  {
    title: "Buying on VibeMarket",
    faqs: [
      {
        q: "What is VibeMarket?",
        a: "VibeMarket is a student marketplace for campuses across Lagos, Nigeria. Students and campus businesses open free storefronts, list products and services priced in Nigerian Naira (₦), and buyers discover them, chat with sellers in the app, place orders, and usually pay on delivery after inspecting the item at a campus meetup. Its tagline is “Your Campus. Your Marketplace.”",
        links: [{ label: "About VibeMarket", href: "/about" }, { label: "Explore listings", href: "/explore" }],
      },
      {
        q: "How do I buy something on VibeMarket?",
        a: "Browse or search the marketplace, open a product, and tap Buy Now / Place Order, or message the seller first if you have questions. Choose pay on delivery (recommended), agree a meetup place and time with the seller, inspect the item when you meet, pay the seller directly, and give them your 4-digit handover code to complete the order.",
        links: [{ label: "Explore the marketplace", href: "/explore" }],
      },
      {
        q: "Which campuses does VibeMarket cover?",
        a: "VibeMarket serves Lagos campuses including LASUSTECH (Ikorodu), University of Lagos (UNILAG), Lagos State University (LASU), LASUED, Yaba College of Technology (YABATECH), Pan-Atlantic University, Caleb University, Augustine University, Anchor University, Federal College of Education (Technical) Akoka, and National Open University of Nigeria (Lagos). You can filter listings by campus when exploring.",
        links: [{ label: "Browse by campus", href: "/campus" }],
      },
      {
        q: "What can I buy on VibeMarket?",
        a: "Listings cover fashion and clothing, shoes and footwear, phones and electronics, beauty and skincare, food and drinks, books and academic materials, accessories, home and living, gadgets, and services. What is available at any moment depends on what student sellers have listed, and every listing shows its price in ₦.",
        links: [{ label: "Shop by category", href: "/explore" }],
      },
      {
        q: "Do I need an account to buy?",
        a: "You can browse listings without an account. To message a seller, place an order, or save products, you need a free account with a verified email address. Email verification uses a 6-digit code sent to your inbox.",
        links: [{ label: "Create a free account", href: "/register" }],
      },
    ],
  },
  {
    title: "Selling on VibeMarket",
    faqs: [
      {
        q: "How do I sell to students on my campus?",
        a: "Create a free account, verify your email, open your storefront, and list your products with photos and prices in ₦. Listings publish immediately — there is no approval wait. Buyers on your campus and other Lagos campuses can then discover your store, message you in the app, and place orders.",
        links: [{ label: "Seller guide", href: "/sell-on-vibemarket" }, { label: "Open your storefront", href: "/register?role=seller" }],
      },
      {
        q: "Is it free to open a store on VibeMarket?",
        a: "Yes. Opening a storefront and listing products is free, and VibeMarket currently charges no commission. Buyers pay sellers directly, usually on delivery after inspecting the item, so the full amount goes to the seller.",
        links: [{ label: "Start selling", href: "/register?role=seller" }],
      },
      {
        q: "How is VibeMarket different from selling only on WhatsApp?",
        a: "On WhatsApp, only your contacts and status viewers see your products, and posts disappear. On VibeMarket your storefront stays visible to students searching your campus, listings stay up until you remove them, and chats, orders, meetup confirmation, and reviews are organised in one place instead of being lost in chat threads.",
        links: [{ label: "VibeMarket vs WhatsApp-only selling", href: "/sell-on-vibemarket" }],
      },
      {
        q: "How do reviews work on VibeMarket?",
        a: "Reviews go both ways. After a completed order, the buyer reviews the seller and the seller reviews the buyer (showed up on time, paid as agreed). Order reviews are blind: neither side sees the other's until both submit or 7 days after completion, so there are no revenge reviews. Verified-order reviews count double in a store's overall rating. Customer reviews come from a shareable review link a seller can send to past customers; the customer must sign up and verify their email before reviewing, and those reviews count single. A buyer's rating is only visible to sellers they order from and to the buyer — never publicly.",
        links: [{ label: "Seller guide", href: "/sell-on-vibemarket" }],
      },
      {
        q: "What is a Founding Seller on VibeMarket?",
        a: "The first 50 stores created on VibeMarket are Founding Sellers and carry a Founding Seller badge on their storefront and listings. Founding sellers will be featured free when students resume in January. Featured stores on the homepage and campus pages are chosen by VibeMarket.",
        links: [{ label: "Open your store", href: "/sell-on-vibemarket" }],
      },
      {
        q: "Do I need student ID verification to sell?",
        a: "No. Seller verification is optional on VibeMarket and listings publish immediately without it. Sellers who choose to verify and are approved receive a Verified badge on their storefront; unverified sellers can still list, receive orders, and sell normally.",
      },
    ],
  },
  {
    title: "Safety and payments",
    faqs: [
      {
        q: "How does pay on delivery work on VibeMarket?",
        a: "Pay on delivery is the default and recommended payment method. The seller accepts your order and sets any delivery fee, you both agree and confirm a meetup place and time, and you receive a 4-digit handover code only you can see. At the meetup you inspect the item first, pay the seller directly by cash or transfer, then give them the code so they can complete the order.",
      },
      {
        q: "Does VibeMarket process payments or hold money in escrow?",
        a: "No. VibeMarket records orders but does not process payments, hold funds in escrow, or charge commission. Buyers and sellers pay each other directly, which is why pay on delivery — inspect first, then pay — is the recommended method.",
      },
      {
        q: "What if a seller asks me to pay before delivery?",
        a: "Paying before delivery is an option on some orders, where you transfer money to the seller and upload a payment screenshot for the seller to confirm. It carries more risk, especially with a new or unverified seller, because VibeMarket cannot refund money sent directly to a seller. The safer choice is pay on delivery after inspecting the item.",
      },
      {
        q: "What happens if someone does not show up to a meetup?",
        a: "After both sides confirm a meetup, either side can report a no-show, and buyers can report a product that is not as described before paying. Reports go to the admin team, and repeated no-shows appear on a user's reliability record. Cancelling after both sides have confirmed requires a reason.",
      },
      {
        q: "How do I stay safe when meeting a seller or buyer?",
        a: "Meet in a public place on campus, inspect the item before paying, and never pay in advance to a new seller. Keep communication inside VibeMarket chat so there is a record, and report suspicious listings or behaviour from the product, store, or order page.",
      },
    ],
  },
  {
    title: "Account and app",
    faqs: [
      {
        q: "Why do I need to verify my email?",
        a: "Email verification proves the address belongs to you, which reduces fake accounts. New users receive a 6-digit code by email and must enter it before they can message sellers, place orders, or sell. Browsing does not require verification.",
      },
      {
        q: "Can I add VibeMarket to my phone home screen?",
        a: "Yes. VibeMarket is an installable web app. Open vibemarket.com.ng in your browser and tap Install app when the popup appears, or use Add to Home Screen. It then opens full-screen from your home screen like a normal app, with no app-store download.",
      },
      {
        q: "Does VibeMarket send notifications?",
        a: "Yes, if you enable them. VibeMarket can send push notifications for new orders, messages, order updates, and payment events. You opt in per device from the notification banner, your profile, or the seller dashboard. On iPhone, notifications work from the installed home-screen app.",
      },
      {
        q: "Who can message whom on VibeMarket?",
        a: "Buyers start conversations: a buyer messages a seller about a product, store, or order, and the seller replies inside that conversation. Sellers cannot initiate new conversations to buyers, which keeps inboxes free of unsolicited selling messages.",
      },
      {
        q: "How do I contact VibeMarket?",
        a: "Email officialvibemarket@gmail.com. For a problem with a specific listing, store, or order, use the report option on that page so the admin team can see exactly what you are reporting.",
        links: [{ label: "About VibeMarket", href: "/about" }],
      },
    ],
  },
];

export const ALL_FAQS: Faq[] = FAQ_GROUPS.flatMap((g) => g.faqs);

export const faqJsonLd = (faqs: Faq[]) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
});

export const breadcrumbJsonLd = (items: { name: string; path: string }[]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map((item, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: item.name,
    item: abs(item.path),
  })),
});

/** Answer-first intro + mini FAQ per category, shown on explore pages. */
export const CATEGORY_CONTENT: Record<string, { intro: string; faqs: Faq[] }> = {
  "Fashion and Clothing": {
    intro: "Buy fashion and clothing from student sellers on Lagos campuses — thrift finds, new outfits, and campus styles priced in ₦. Order in the app, meet the seller on campus, inspect the item, then pay on delivery.",
    faqs: [
      { q: "Can I inspect clothes before paying?", a: "Yes. With pay on delivery you meet the seller, check the size, fabric, and condition, and only pay if you are happy with the item." },
      { q: "How do I find fashion sellers on my campus?", a: "Filter this category by your campus, or open a seller's storefront to see everything they list. Verified sellers carry a Verified badge." },
    ],
  },
  "Shoes and Footwear": {
    intro: "Shop sneakers, sandals, and footwear from students and campus businesses across Lagos. Prices are in ₦, and pay on delivery lets you check the size and condition at the meetup before you pay.",
    faqs: [
      { q: "What if the shoes do not fit?", a: "Inspect and try them at the meetup before paying. If they are not right, do not complete the handover — report the issue on the order instead of paying." },
    ],
  },
  "Phones and Electronics": {
    intro: "Find phones and electronics listed by sellers on Lagos campuses, priced in ₦. For higher-value items, pay on delivery is strongly recommended: test the device at a public campus meetup before any money changes hands.",
    faqs: [
      { q: "Is it safe to buy a phone on VibeMarket?", a: "Use pay on delivery, meet in a public place on campus, and test the phone thoroughly — screen, battery, cameras, and network — before paying. Never transfer money in advance to a new seller." },
    ],
  },
  "Beauty and Skincare": {
    intro: "Discover beauty and skincare products from student sellers across Lagos campuses. Check the seller's reviews and response time, order in the app, and pay on delivery after inspecting the product.",
    faqs: [
      { q: "How do I choose a trustworthy beauty seller?", a: "Look for the Verified badge, read verified-order reviews, and check how quickly the seller usually responds. Pay on delivery so you can inspect seals and expiry dates first." },
    ],
  },
  "Food and Drinks": {
    intro: "Order food, snacks, cakes, and drinks from student food businesses on Lagos campuses. Chat with the seller in the app, agree a pickup or delivery meetup, and pay on delivery.",
    faqs: [
      { q: "How does food delivery work on campus?", a: "The seller sets any delivery fee when accepting your order, and you both confirm a meetup place and time — a hostel gate, faculty building, or other public campus spot." },
    ],
  },
  "Books and Academic Materials": {
    intro: "Buy and sell textbooks and academic materials with students on your campus. Second-hand textbooks, handouts, and study materials are priced in ₦, and pay on delivery lets you check the edition and condition before paying.",
    faqs: [
      { q: "Can I sell my used textbooks after exams?", a: "Yes. Open a free storefront, list each book with its edition and condition, and students on your campus can find and order them. Listings publish immediately." },
    ],
  },
  "Accessories": {
    intro: "Shop bags, watches, jewellery, and everyday accessories from Lagos campus sellers. Order in-app, meet on campus, inspect the item, then pay on delivery.",
    faqs: [
      { q: "How do I know an accessory is genuine?", a: "Inspect it at the meetup before paying, read the seller's verified-order reviews, and prefer sellers with a Verified badge for higher-value items." },
    ],
  },
  "Home and Living": {
    intro: "Find hostel and home essentials — bedding, kitchen items, storage, and decor — from students across Lagos campuses, priced in ₦ with pay on delivery at a campus meetup.",
    faqs: [
      { q: "Can I buy hostel items from graduating students?", a: "Yes, students list new and used hostel items on VibeMarket. Filter by your campus to find sellers near your hostel." },
    ],
  },
  "Gadgets": {
    intro: "Browse gadgets and accessories — earbuds, chargers, power banks, and more — from campus sellers in Lagos. Test the gadget at the meetup and pay on delivery.",
    faqs: [
      { q: "Should I test a gadget before paying?", a: "Always. With pay on delivery you can power it on and check it works at the meetup before giving the seller your handover code." },
    ],
  },
  "Services": {
    intro: "Hire student services on Lagos campuses — hair, printing, design, repairs, tutoring, and more. Message the seller in the app, agree the details, and confirm completion before final payment.",
    faqs: [
      { q: "How do I book a student service?", a: "Open the service listing, message the seller or place an order, agree scope, price, and timing in chat, and keep communication inside VibeMarket so there is a record." },
    ],
  },
  "Other": {
    intro: "Everything else students are buying and selling across Lagos campuses. If it does not fit another category, it lives here — priced in ₦, with pay on delivery at a campus meetup.",
    faqs: [
      { q: "What if I cannot find what I need?", a: "Search by keyword, browse your campus page, or check back — new listings publish immediately as sellers add them." },
    ],
  },
};

export const campusFaqs = (c: Campus): Faq[] => [
  {
    q: `Where can I buy and sell on ${c.shortName} campus?`,
    a: `VibeMarket is a student marketplace serving ${c.name} (${c.shortName}) in ${c.city}. Students open free storefronts, list products priced in ₦, and buyers order in the app and pay on delivery after inspecting the item at a campus meetup.`,
  },
  {
    q: `How do I start selling on ${c.shortName}?`,
    a: `Create a free VibeMarket account, verify your email, open your storefront, and list your first product with photos and a price. Listings publish immediately, and students at ${c.shortName} and other Lagos campuses can discover your store.`,
  },
  {
    q: `Is pay on delivery available at ${c.shortName}?`,
    a: `Yes. Pay on delivery is the default on VibeMarket: agree a public meetup place on or near ${c.shortName} campus, inspect the item, pay the seller directly, and complete the order with your 4-digit handover code.`,
  },
];
