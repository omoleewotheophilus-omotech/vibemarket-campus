export const CATEGORIES = [
  "Fashion and Clothing","Shoes and Footwear","Phones and Electronics","Beauty and Skincare",
  "Food and Drinks","Books and Academic Materials","Accessories","Home and Living","Gadgets","Services","Other",
] as const;

export type Role = "buyer" | "seller";
export type OrderStatus =
  | "pending_acceptance" | "accepted" | "rejected" | "awaiting_payment"
  | "payment_proof_submitted" | "payment_confirmed" | "ready_for_collection"
  | "dispatched" | "meetup_confirmed" | "completed" | "cancelled" | "disputed";

export type PaymentMethod = "pay_on_delivery" | "pay_before_delivery";

export const ORDER_STATUS_LABELS: Record<OrderStatus,string> = {
  pending_acceptance:"Pending acceptance", accepted:"Accepted", rejected:"Rejected",
  awaiting_payment:"Awaiting payment", payment_proof_submitted:"Payment proof submitted",
  payment_confirmed:"Payment confirmed", ready_for_collection:"Ready for collection",
  dispatched:"Dispatched", meetup_confirmed:"Meetup confirmed — inspect & pay on delivery",
  completed:"Completed", cancelled:"Cancelled", disputed:"Disputed",
};

/** Controlled transitions: who may move an order from -> to. */
export const ORDER_TRANSITIONS: Record<string,{from:OrderStatus[];actor:"seller"|"buyer"}> = {
  accepted:{from:["pending_acceptance"],actor:"seller"},
  rejected:{from:["pending_acceptance"],actor:"seller"},
  awaiting_payment:{from:["accepted","payment_proof_submitted"],actor:"seller"},
  payment_proof_submitted:{from:["accepted","awaiting_payment"],actor:"buyer"},
  payment_confirmed:{from:["accepted","awaiting_payment","payment_proof_submitted"],actor:"seller"},
  ready_for_collection:{from:["accepted","awaiting_payment","payment_confirmed"],actor:"seller"},
  dispatched:{from:["accepted","awaiting_payment","payment_confirmed"],actor:"seller"},
  completed:{from:["ready_for_collection","dispatched","payment_confirmed"],actor:"buyer"},
  cancelled:{from:["pending_acceptance","accepted","awaiting_payment"],actor:"buyer"},
  disputed:{from:["accepted","awaiting_payment","payment_confirmed","ready_for_collection","dispatched","meetup_confirmed"],actor:"buyer"},
};

export type AdminRole = "full_admin" | "sub_admin";
export const FULL_ADMIN_EMAIL = "omoleewotheophilus@gmail.com";
export interface User { id:string; name:string; email:string; passwordHash:string; role:Role;
  adminRole?:AdminRole; isSuspended?:boolean; suspensionReason?:string; warnings?:number;
  phone?:string; avatarUrl?:string; campusId:string; createdAt:string;
  resetTokenHash?:string; resetTokenExpiry?:string;
  /** Email verification. Undefined = account created before this feature =
   *  grandfathered as verified (never lock existing users out). Only new
   *  registrations are explicitly set to false until they enter the code. */
  emailVerified?:boolean;
  verifyCodeHash?:string; verifyCodeExpiry?:string;
  verifyCodeAttempts?:number; verifyCodeLastSentAt?:string;
  /** Internal only — never exposed raw; public UI gets bucketed labels. */
  lastActiveAt?:string;
  /** Seller onboarding checklist state (steps themselves are derived from
   *  real account/store/product state; only share + dismiss are stored). */
  onboarding?:{ sharedLinkAt?:string; dismissedAt?:string; skippedSteps?:string[] };
  /** Seller re-engagement: opt-out + last-sent stamps prevent spam. */
  notificationPrefs?:{ sellerDigest?:boolean };
  lastDigestAt?:string; lastInactivityNudgeAt?:string; }
export interface Campus { id:string; name:string; shortName:string; city:string; isDefault?:boolean }
export interface Store { id:string; ownerId:string; name:string; slug:string; description:string;
  category:string; campusId:string; logoUrl?:string; coverUrl?:string;
  publicPhone?:string; publicWhatsapp?:string; publicEmail?:string;
  isAvailable:boolean; verified:boolean; createdAt:string; updatedAt:string;
  /** Founding Seller: undefined = automatic (first 50 stores by creation
   *  order), true = admin-granted, false = admin-revoked. */
  foundingOverride?:boolean;
  /** Admin-chosen featured store (homepage + campus pages). */
  featured?:boolean; featuredAt?:string; }
export interface Product { id:string; storeId:string; sellerId:string; name:string; description:string;
  price:number; category:string; subcategory?:string; images:string[]; stock:number|null;
  condition?:string; isAvailable:boolean; campusId:string; views:number;
  createdAt:string; updatedAt:string; }
export interface Order { id:string; reference:string; productId:string; storeId:string;
  buyerId:string; sellerId:string; productName:string; productImage?:string;
  unitPrice:number; quantity:number; total:number; buyerName:string; buyerPhone:string;
  fulfilment:"delivery"|"collection"; address?:string; message?:string;
  status:OrderStatus; rejectionReason?:string; paymentInstructions?:string;
  paymentProof?:{dataUrl:string;uploadedAt:string}; proofRejectionNote?:string;
  /** Undefined on orders placed before this feature = pay_before_delivery. */
  paymentMethod?:PaymentMethod;
  /** Seller-set on accept for pay-on-delivery; total = items + deliveryFee. */
  deliveryFee?:number;
  meetup?:{ place:string; time:string; proposedBy:string;
    buyerConfirmed:boolean; sellerConfirmed:boolean; confirmedAt?:string };
  /** Handover code itself is derived server-side, never stored. */
  handoverCodeVersion?:number; handoverAttempts?:number; handoverLocked?:boolean;
  sellerHandoverConfirmed?:boolean; buyerReceiptConfirmed?:boolean;
  cancellationReason?:string; cancelledBy?:string; cancelledAfterConfirm?:boolean;
  disputeReason?:string;
  noShow?:{ reportedBy:string; against:string; reason?:string; at:string };
  idempotencyKey:string; statusHistory:{status:OrderStatus;at:string;by:string;note?:string}[];
  createdAt:string; updatedAt:string; }
export interface Notification { id:string; userId:string; title:string; message:string;
  link?:string; isRead:boolean; createdAt:string }
export interface SavedProduct { id:string; userId:string; productId:string; createdAt:string }
export interface Report { id:string; reporterId:string; targetType:"product"|"store"|"order";
  targetId:string; reason:string; details?:string; status:"open"|"reviewed"; createdAt:string }
export interface VerificationSubmission { id:string; userId:string; storeId?:string;
  documentType:string; note?:string; documentDataUrl?:string;
  status:"pending"|"approved"|"rejected"; createdAt:string }
export interface Review { id:string; orderId?:string; productId?:string; storeId:string;
  buyerId:string; buyerName?:string; rating:number; text:string; createdAt:string;
  /** Undefined on legacy reviews = verified_order. Customer reviews come via
   *  the seller's shareable link and carry less weight in the overall rating. */
  kind?:"verified_order"|"customer"; updatedAt?:string; editCount?:number;
  /** Two-way blind reviews: verified-order reviews written after this
   *  feature are blind until both sides review or 7 days after completion.
   *  Undefined/false on legacy + customer reviews = visible immediately. */
  blind?:boolean; revealedAt?:string }
export const BUYER_REVIEW_TAGS = [
  "Showed up on time","Paid as agreed","Respectful","Good communication",
  "Late","Hard to reach",
] as const;
/** Seller -> buyer review for a completed order. Blind until both sides
 *  review or 7 days after completion; only counted/shown after reveal.
 *  Kept in its own collection so it can never pollute store ratings, and
 *  never published on public storefronts/product pages. */
export interface BuyerReview { id:string; orderId:string; storeId:string;
  sellerId:string; sellerName?:string; buyerId:string; buyerName?:string;
  rating:number; text:string; tags:string[]; createdAt:string;
  updatedAt?:string; editCount?:number; revealedAt?:string }
/** Privacy-respecting analytics event: aggregates only, no raw IP, no private
 *  pages. visitorHash rotates daily. Pruned after 90 days. */
export interface AnalyticsEvent { id:string; day:string; pathType:string;
  productId?:string; storeId?:string; category?:string; campusId?:string;
  search?:string; referrerType:string; visitorHash:string; createdAt:string }
export interface Conversation { id:string; buyerId:string; sellerId:string; storeId:string;
  productId?:string; orderId?:string; createdAt:string; lastMessageAt:string }
export interface Message { id:string; conversationId:string; senderId:string; text:string;
  imageDataUrl?:string; isRead:boolean; createdAt:string }
export interface AuditEntry { id:string; actorId:string; actorName:string; actorRole:string;
  action:string; targetType:string; targetId:string; reason?:string; createdAt:string }
export interface ProductView { id:string; productId:string; userId?:string; createdAt:string }
/** Web Push subscription for one browser/device of a user. */
export interface PushSubscriptionRecord { id:string; userId:string; endpoint:string;
  keys:{ p256dh:string; auth:string }; userAgent?:string;
  createdAt:string; updatedAt:string }

export interface DB {
  users:User[]; campuses:Campus[]; stores:Store[]; products:Product[]; orders:Order[];
  notifications:Notification[]; savedProducts:SavedProduct[]; reports:Report[];
  verificationSubmissions:VerificationSubmission[]; reviews:Review[]; buyerReviews:BuyerReview[];
  productViews:ProductView[];
  conversations:Conversation[]; messages:Message[]; auditLog:AuditEntry[];
  pushSubscriptions:PushSubscriptionRecord[]; analyticsEvents:AnalyticsEvent[];
  settings:{ adminClaimUsed?:boolean; lastBackupAt?:string; lastDigestRunAt?:string };
}

export const LAGOS_CAMPUSES: Campus[] = [
  { id:"lasustech", name:"Lagos State University of Science and Technology", shortName:"LASUSTECH", city:"Ikorodu, Lagos", isDefault:true },
  { id:"unilag", name:"University of Lagos", shortName:"UNILAG", city:"Akoka, Lagos" },
  { id:"lasu", name:"Lagos State University", shortName:"LASU", city:"Ojo, Lagos" },
  { id:"lasued", name:"Lagos State University of Education", shortName:"LASUED", city:"Oto/Ijanikin, Lagos" },
  { id:"yabatech", name:"Yaba College of Technology", shortName:"YABATECH", city:"Yaba, Lagos" },
  { id:"pau", name:"Pan-Atlantic University", shortName:"PAU", city:"Ibeju-Lekki, Lagos" },
  { id:"caleb", name:"Caleb University", shortName:"Caleb", city:"Imota, Lagos" },
  { id:"augustine", name:"Augustine University", shortName:"AUI", city:"Ilara-Epe, Lagos" },
  { id:"anchor", name:"Anchor University", shortName:"AUL", city:"Ayobo, Lagos" },
  { id:"fcet-akoka", name:"Federal College of Education (Technical)", shortName:"FCET Akoka", city:"Akoka, Lagos" },
  { id:"noun-lagos", name:"National Open University of Nigeria (Lagos)", shortName:"NOUN Lagos", city:"Lagos" },
  { id:"other-lagos", name:"Other Lagos campus", shortName:"Other Lagos", city:"Lagos" },
];

export const seedDB = (): DB => ({
  stores:[], products:[], orders:[], notifications:[], savedProducts:[],
  reports:[], verificationSubmissions:[], reviews:[], buyerReviews:[], productViews:[], conversations:[], messages:[],
  auditLog:[], pushSubscriptions:[], analyticsEvents:[], settings:{},
  // Aira (Sub Admin) seed account: password stored only as scrypt hash; nobody logs in with it directly.
  users:[{ id:"aira-sub-admin", name:"Aira (Sub Admin)", email:"aira@vibemarket.local",
    passwordHash:"scrypt:19093dcf4e24ed53458d45b43d8f02be:2f997dde2e101ba54db01a321f892b644cebe0c2539fdffd86dbd541630fb6c2d34d80a08fb25ad1200241a9d574a7d49071cc625ea3e385034ebf2014bed350", role:"buyer", adminRole:"sub_admin", campusId:"lasustech", emailVerified:true,
    createdAt:"2026-12-23T00:00:00.000Z" }],
  campuses: LAGOS_CAMPUSES,
});

export const formatNaira = (n:number) => "₦" + n.toLocaleString("en-NG",{maximumFractionDigits:2});
export const slugify = (s:string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,60) || "store";
