/**
 * أنواع كيانات لوحة مالك المنصة.
 *
 * الملف مقسوم لنصّين:
 *
 * ١. **مربوط بالباك إند** — النظرة العامة (`/admin/stats`) والمتاجر
 *    (`/admin/stores`). الأشكال هون منسوخة حرفياً عن رد السيرفر، فما في
 *    ولا طبقة تحويل بينهم وبين الصفحات. أي فرق بينهن بيصير خطأ ترجمة
 *    مش عطل وقت التشغيل.
 *
 * ٢. **لسا تجريبي** — المستخدمون والتصنيفات والبلاغات والمحتوى والتوصيل.
 *    مسارات الباك إند إلهن بترجّع 404 لحد الآن، فالأشكال تحتهن لسا تصميم
 *    مقترح والـ mock بيولّدها. لما توصل، بتنعدّل هون وبـ mock/ بس.
 */

// ─── تصنيفات الكتالوج ──────────────────────────────────────────

/*
  الأشكال تحت **مشتركة مع لوحة التاجر** (اللي بتقرأها من GET /categories).
  التعريف مكرّر عمداً بالريبوين — نسخة الأدمن هي مصدر الحقيقة لأن هون
  بينكتبوا. أي تعديل على الشكل لازم ينعكس بالاتنين.
*/

export type SizeGroup = "CLOTHING" | "SHOES" | "KIDS" | "ONE_SIZE" | "NUMERIC";

export const SIZE_GROUPS: readonly SizeGroup[] = [
  "CLOTHING",
  "NUMERIC",
  "SHOES",
  "KIDS",
  "ONE_SIZE",
];

/** مقاس مختصر كما يرجع داخل التصنيف */
export interface CategorySizeRef {
  id: number;
  name: string;
  slug: string;
  sizeGroup: SizeGroup;
}

/** مقاس بمكتبة الأدمن (`GET /admin/sizes`) */
export interface AdminSize extends CategorySizeRef {
  sortOrder: number;
  isActive: boolean;
  /** عدد صفوف variantSizes عليه (حتى المؤرشف) */
  usageCount: number;
  /** عدد التصنيفات اللي قائمتها فيه — > 0 بيمنع الأرشفة */
  categoriesCount: number;
  createdAt: string;
  updatedAt: string;
}

/** أنواع تُنشأ من اللوحة (ONE_SIZE من الـ seed بس) */
export const CREATABLE_SIZE_GROUPS: readonly SizeGroup[] = SIZE_GROUPS.filter(
  (group) => group !== "ONE_SIZE",
);

export interface SizePayload {
  /** أي نص — أرقام أو حروف أو "فري سايز" */
  name: string;
  /** اختياري: بلاه السيرفر بيستنتج النوع (أرقام ⇒ NUMERIC، غير هيك ⇒ CLOTHING) */
  sizeGroup?: SizeGroup;
  sortOrder?: number;
}
export type SizeUpdatePayload = Partial<Pick<SizePayload, "name" | "sortOrder">> & {
  isActive?: boolean;
};

/** جسم `PUT /admin/categories/:id/sizes` */
export type CategorySizesPayload = { sizeIds: number[] } | { noSizes: true };

export interface CategoryChild {
  id: number;
  name: string;
  slug: string;
  imageUrl: string | null;
  sizeGroup: SizeGroup;
}

export interface CategoryRoot {
  id: number;
  name: string;
  slug: string;
  imageUrl: string | null;
  /** بيكون null للتصنيف الرئيسي — المجموعة بتيجي من الأبناء */
  sizeGroup: SizeGroup | null;
  children: CategoryChild[];
}

// ─── مشترك ─────────────────────────────────────────────────────

/*
  ما في `EntityStatus` ولا `Suspension` هون بعد ما وصل عقد المستخدمين.

  الاتنين كانوا تخميناً: افترضنا حالة حساب من تلات قيم وسجل إيقاف بسبب
  ومنفّذ. الباك إند بيعبّر عن الإيقاف بعلم بولياني (`isActive`) بلا سبب
  ولا تاريخ ولا منفّذ — فالنوعين انشالوا بدل ما نخلّيهم يوهموا بحقول
  ما بترجع من السيرفر أبداً.

  حالة **المتجر** إشي تاني تماماً — شوف `StoreStatus` تحت.
*/

/** الأدوار اللي بترجع بقوائم المستخدمين — الأدمن ما بينعرض بالقائمة */
export type AdminRole = "MERCHANT" | "CUSTOMER";

export const ADMIN_ROLE_KEYS = [
  "MERCHANT",
  "CUSTOMER",
] as const satisfies readonly AdminRole[];

// ─── ١ · لوحة التحكم ───────────────────────────────────────────

/*
  الأشكال تحت **مطابقة حرفياً** لرد GET /admin/stats — ما في طبقة تحويل.
  المسار بياخد `?period=` بالأيام (رقم) مش `range=7d`؛ `days` و`range`
  بينتجاهلوا بصمت وبيرجّع 30 يوم.
*/

/** القيم اللي أزرار المدى بتبعثها — السيرفر بيقبل أي رقم، وهدول تلاتة كفاية */
export type StatsPeriod = 7 | 30 | 90;

export const STATS_PERIODS: readonly StatsPeriod[] = [7, 30, 90];

export interface StatsPeriodInfo {
  days: number;
  from: string;
  to: string;
}

export interface OrderPerformance {
  byStatus: Record<string, number>;
  stages: Record<"storeAcceptance" | "pickup" | "delivery", {
    averageMinutes: number | null;
    samples: number;
  }>;
}

export interface TopProductRow {
  productId: number | null;
  productName: string;
  storeId: number;
  storeName: string;
  units: number;
}

export interface StockAlertRow {
  variantSizeId: number;
  productId: number;
  productName: string;
  storeId: number;
  storeName: string;
  color: string;
  size: string;
  stock: number;
}

export interface InventoryAlerts {
  lowStockThreshold: number;
  outOfStock: { total: number; items: StockAlertRow[] };
  lowStock: { total: number; items: StockAlertRow[] };
}

export interface StatsCounters {
  guestInstallsToday?: number;
  stores: {
    active: number;
    pending: number;
    rejected: number;
    suspended: number;
    total: number;
  };
  users: {
    merchants: number;
    customers: number;
    total: number;
    /** تسجيلات جديدة **ضمن المدى** — مش الإجمالي */
    newMerchants: number;
    newCustomers: number;
  };
  orders: { total: number; inPeriod: number };
  /** مبالغ نصية Decimal زي أسعار المنتجات — لا تعامَل كأرقام قبل التنسيق */
  revenue: { total: string; inPeriod: string };
  reports: { open: number };
}

/** المتجر جاي **متداخل** جوّا `store` — مش مفلطح زي باقي القوائم */
export interface TopStoreRow {
  store: {
    id: number;
    name: string;
    logoUrl: string | null;
    status: StoreStatus;
  };
  orders: number;
  revenue: string;
}

/** نقطة على منحنى التسجيلات — التاريخ YYYY-MM-DD */
export interface SignupsPoint {
  date: string;
  merchants: number;
  customers: number;
}

export interface OrdersPoint {
  date: string;
  orders: number;
  revenue: string;
}

export interface AdminStatsCharts {
  signups: SignupsPoint[];
  orders: OrdersPoint[];
}

// ─── ٢ · المتاجر ───────────────────────────────────────────────

/**
 * حالة مراجعة المتجر — **مش** حالة تفعيل.
 *
 * الباك إند بيفصل الاتنين: `status` قرار المراجعة (بانتظار · مقبول · مرفوض)
 * و`isActive` إذا المتجر شغّال. ما في مفهوم "موثّق" (isVerified) ولا مسار
 * إيقاف — القبول والرفض بس. الواجهة اتعدّلت لتتبع هذا مش العكس.
 */
export type StoreStatus = "PENDING" | "APPROVED" | "REJECTED";

export const STORE_STATUS_KEYS = [
  "PENDING",
  "APPROVED",
  "REJECTED",
] as const satisfies readonly StoreStatus[];

/** مالك المتجر كما بيرجّعه /admin/stores — ما فيه `status`، فيه `isActive` */
export interface StoreOwner {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  emailVerified: boolean;
  isActive: boolean;
  createdAt: string;
}

export interface AdminCatalogProduct {
  id: number;
  name: string;
  price: string;
  compareAtPrice: string | null;
  isActive: boolean;
  archivedAt: string | null;
  category: { id: number; name: string };
  variants: {
    id: number;
    colorName: string | null;
    colorHex: string;
    images: { url: string }[];
    sizes: { id: number; stock: number; size: { name: string } }[];
  }[];
}

export interface AdminStoreListItem {
  governorate?: string | null;
  district?: string | null;
  id: number;
  name: string;
  logoUrl: string | null;
  city: string | null;
  status: StoreStatus;
  isActive: boolean;
  isFeatured?: boolean;
  featuredOrder?: number | null;
  /**
   * وقت إخفاء المتجر عن الزبائن (ISO) — `null` يعني ظاهر.
   * مستقل عن الحظر: `isActive` و`status` ما بيتغيّروا والتاجر ما بيتبلّغ.
   */
  hiddenAt: string | null;
  createdAt: string;
  /** وقت قرار المراجعة — null يعني لسا ما انراجع */
  reviewedAt: string | null;
  /** متداخل مش مفلطح — لهيك `store.owner.name` مش `store.ownerName` */
  owner: StoreOwner;
  productsCount: number;
  ordersCount: number;
}

export interface AdminStoreDetail extends AdminStoreListItem {
  coverUrl: string | null;
  phone: string | null;
  address: string | null;
  /** معبّى لما تكون الحالة REJECTED */
  rejectionReason: string | null;
  updatedAt: string;
  /**
   * المشرف اللي اتخذ القرار — `null` قبل أول مراجعة.
   * الشكل انتأكد من السيرفر بعد تنفيذ قبول فعلي على متجر.
   */
  reviewedBy: { id: number; name: string; email: string } | null;
  categories: {
    id: number;
    name: string;
    slug: string;
    imageUrl: string | null;
  }[];
  /** نص Decimal */
  revenue: string;
}

// ─── ٢.١ · طلبات المتجر ────────────────────────────────────────

export type StoreOrderStatus =
  | "PENDING"
  | "ACCEPTED"
  | "DELIVERY_ACCEPTED"
  | "PICKED_UP"
  | "REJECTED"
  | "DELIVERED"
  | "CANCELLED"
  | "NEW"
  | "PROCESSING"
  | "READY"
  | "SHIPPED"
  | "COMPLETED"
  | "HANDED_TO_COURIER"
  | "PARTIALLY_DELIVERED"
  | "RETURNED";

export const STORE_ORDER_STATUS_KEYS = [
  "PENDING",
  "ACCEPTED",
  "DELIVERY_ACCEPTED",
  "PICKED_UP",
  "REJECTED",
  "DELIVERED",
  "CANCELLED",
  "NEW",
  "PROCESSING",
  "READY",
  "SHIPPED",
  "COMPLETED",
  "HANDED_TO_COURIER",
  "PARTIALLY_DELIVERED",
  "RETURNED",
] as const satisfies readonly StoreOrderStatus[];

export type PaymentMethod = "ONLINE" | "CASH_ON_DELIVERY";

export interface StoreOrderItem {
  id: number;
  productName: string;
  productImage?: string | null;
  /** الحقول الفعلية من تفاصيل طلب الأدمن. */
  image?: string | null;
  colorName?: string | null;
  sizeName?: string | null;
  unitPrice?: string;
  lineTotal?: string;
  variant?: string | null;
  size?: string | null;
  quantity: number;
  price: string;
}

export interface StoreOrder {
  id: number;
  orderNumber: string;
  customerName: string;
  customerPhone?: string | null;
  customerEmail?: string | null;
  itemsCount: number;
  items?: StoreOrderItem[];
  city: string;
  address: string;
  createdAt: string;
  total: string;
  shippingFee?: string;
  paymentMethod: PaymentMethod;
  status: StoreOrderStatus;
}

export interface AdminOrderCustomer {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
}

export interface AdminOrderStoreOwner {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
}

export interface AdminOrderStore {
  id: number;
  name: string;
  slug?: string;
  logoUrl?: string | null;
  owner?: AdminOrderStoreOwner | null;
}

export interface AdminOrderGroupSibling {
  id: number;
  orderNumber: string;
  storeId: number;
  storeName?: string;
  status: StoreOrderStatus;
  subtotal?: string;
  total: string;
}

export interface AdminOrderGroup {
  id: number;
  groupNumber?: string;
  totalAmount: string;
  orders: AdminOrderGroupSibling[];
  /** نسخة الكود المجمّدة على الطلبية — `null` بلا كود. */
  promo?: {
    code: string;
    owner: PromoOwner;
    type: PromoType;
    percent: number | null;
    store: { id: number; name: string } | null;
  } | null;
  /** مجموع خصم المنتجات على كل متاجر الطلبية. */
  discountTotal?: string | null;
}

// ─── أكواد الخصم ───────────────────────────────────────────────

export type PromoOwner = "PLATFORM" | "STORE";
export type PromoType = "PERCENT" | "FREE_DELIVERY";
export type PromoStatus = "ACTIVE" | "ENDED";
export type PromoDuration = "12H" | "1D" | "3D" | "7D" | "CUSTOM";

/** عنصر `GET /admin/promo-codes` (MOBILE-PROMO.md §6). المبالغ نصوص. */
export interface AdminPromoCode {
  id: number;
  code: string;
  owner: PromoOwner;
  store: { id: number; name: string } | null;
  type: PromoType;
  percent: number | null;
  maxDiscount: string | null;
  minOrder: string | null;
  startsAt: string;
  endsAt: string;
  stoppedAt: string | null;
  status: PromoStatus;
  usesCount: number;
  discountTotal: string;
}

/** جسم `POST /admin/promo-codes` — الاختياري الفاضي ما بينبعت. */
export interface PromoCreateBody {
  code: string;
  type: PromoType;
  percent?: number;
  maxDiscount?: number;
  minOrder?: number;
  duration: PromoDuration;
  endsAt?: string;
}

export interface AdminOrderDetail {
  id: number;
  orderNumber: string;
  status: StoreOrderStatus;
  subtotal?: string;
  shippingFee?: string;
  total: string;
  paymentMethod: PaymentMethod;
  recipientName: string;
  recipientPhone: string;
  city: string;
  address: string;
  notes?: string | null;
  createdAt: string;
  updatedAt?: string;
  store: AdminOrderStore;
  customer: AdminOrderCustomer;
  items: StoreOrderItem[];
  group?: AdminOrderGroup | null;
  /** الإجماليات التي يرجعها عقد الأدمن الحديث. */
  money?: {
    productsTotal?: string | null;
    deliveryFee?: string | null;
    payableTotal?: string | null;
    finalProductsTotal?: string | null;
    finalTotal?: string | null;
    /** خصم الكود على هالطلب — `null` بلا كود. */
    discount?: string | null;
    /** حصة التوصيل المعفاة للزبون. */
    deliveryWaived?: string | null;
    promo?: {
      code: string | null;
      fundedBy: PromoOwner;
      type: PromoType | null;
      percent: number | null;
      freeDelivery: boolean;
    } | null;
  } | null;
  /** التسوية المجمّدة بعد إغلاق الطلب. */
  settlement?: {
    discountAmount?: string | null;
    deliveryWaived?: string | null;
    promoFundedBy?: PromoOwner | null;
    [key: string]: unknown;
  } | null;
  /** عنوان التوصيل كما يرجع من `GET /admin/orders/:id`. */
  delivery?: {
    recipientName?: string | null;
    recipientPhone?: string | null;
    city?: string | null;
    area?: string | null;
    street?: string | null;
    details?: string | null;
    fee?: string | null;
    notes?: string | null;
  } | null;
}

// ─── ٣ · المستخدمون ────────────────────────────────────────────

/*
  مطابق حرفياً لرد `/admin/users` — بلا طبقة تحويل، زي المتاجر.

  ⚠️ ما في `status` للحساب ولا كائن `suspension`. الباك إند بيعبّر عن
  الإيقاف بعلم بولياني واحد `isActive`، وما بيحفظ سبب — لهيك الإيقاف
  باللوحة صار تأكيد بسيط بلا حقل سبب.
*/

/** ملخّص متجر التاجر جوّا رد المستخدمين — أخفّ من AdminStoreListItem */
export interface UserStoreSummary {
  id: number;
  name: string;
  status: StoreStatus;
  isActive: boolean;
}

export interface AdminUserListItem {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  role: AdminRole;
  emailVerified: boolean;
  /** `false` = الحساب موقوف — ما في حقل status */
  isActive: boolean;
  createdAt: string;
  /** `null` للزبون · متداخل للتاجر */
  store: UserStoreSummary | null;
  ordersCount: number;
}

export interface AdminUserDetail extends AdminUserListItem {
  updatedAt: string;
  addressesCount: number;
  addresses?: {
    id: number;
    label: string;
    fullName: string;
    phone: string;
    city: string;
    area: string | null;
    street: string;
    details: string | null;
    isDefault: boolean;
  }[];
  /** `false` = حساب غوغل بلا كلمة مرور */
  hasPassword: boolean;
  linkedGoogle: boolean;
  /**
   * المبلغ بيختلف اسمه حسب الدور — نص Decimal بالحالتين:
   * التاجر بياخد `revenue` (إيرادات متجره) والزبون `totalSpent` (مصروفه).
   * الاتنين اختياريين لأن كل رد بيحمل واحد بس.
   */
  revenue?: string;
  totalSpent?: string;
}

// ─── ٤ · التصنيفات ✅ ──────────────────────────────────────────

/*
  مطابق حرفياً لرد `/admin/categories`.

  الشجرة **مستويين بس** — الباك إند بيرفض إضافة تصنيف تحت تصنيف فرعي
  برسالة «الشجرة مستويين بس». الجذر بلا `sizeGroup` والفرعي إلزامي إله.
*/

/** الحقول المشتركة بين الجذر والفرعي — نفس الشكل بالضبط من السيرفر */
export interface AdminCategoryNode {
  id: number;
  name: string;
  /** بينتولّد من الاسم وقت الإنشاء، وما بينتغيّر مع إعادة التسمية */
  slug: string;
  imageUrl: string | null;
  /** ترتيب العرض 0–9999 — الأصغر أول */
  sortOrder: number;
  /** `false` = مخفي عن الزبائن. بديل الحذف لما يكون التصنيف مربوط */
  isActive: boolean;
  /** `null` للجذر · إلزامي للفرعي */
  sizeGroup: SizeGroup | null;
  /** قائمة مقاسات الفرعي بترتيب الأدمن — [] للرئيسي (اختياري بنوع الـ mock فقط) */
  sizes?: CategorySizeRef[];
  /** القائمة هي «مقاس واحد» وحده = بدون مقاس */
  noSizes?: boolean;
  /** منتجات التصنيف بلون واحد بلا اختيار لون (الفرعي بس — الجذر دايمًا false) */
  noColors?: boolean;
  parentId: number | null;
  createdAt: string;
  updatedAt: string;
  childrenCount: number;
  productsCount: number;
  /** عدد المتاجر المرتبطة — بيمنع الحذف زي المنتجات والأبناء */
  storesCount: number;
}

/** الفرعي ما بيجي معه `children` — الشجرة مستويين */
export type AdminCategoryChild = AdminCategoryNode;

export interface AdminCategoryRoot extends AdminCategoryNode {
  children: AdminCategoryChild[];
}

/** جسم `POST /admin/categories` */
export interface CategoryPayload {
  name: string;
  imageUrl?: string | null;
  /** موجود = تصنيف فرعي · غايب = تصنيف رئيسي */
  parentId?: number;
  /** للفرعي: قائمة المقاسات (sizeIds) أو بدون مقاس (noSizes). ممنوع للجذر */
  sizeIds?: number[];
  noSizes?: boolean;
  /** للفرعي فقط — على الجذر السيرفر بيرفضه (INVALID) */
  noColors?: boolean;
  /** @deprecated قديم — السيرفر بيحوّله لقائمة. استعمل sizeIds */
  sizeGroup?: SizeGroup;
  sortOrder?: number;
  isActive?: boolean;
}

/**
 * جسم `PATCH /admin/categories/:id` — كل الحقول اختيارية.
 *
 * مقاسات التصنيف ما بتنحفظ هون: `PUT /admin/categories/:id/sizes`
 * (`setCategorySizes`) — `PATCH` ما بياخد `sizeIds`.
 */
export type CategoryUpdatePayload = Partial<
  Pick<CategoryPayload, "name" | "imageUrl" | "sortOrder" | "isActive" | "noColors">
>;

/** جسم `PATCH /admin/categories/reorder` */
export interface CategoryReorderPayload {
  parentId: number | null;
  ids: number[];
}

/** تفاصيل الرفض 409 — بترجع مع رسالة السيرفر وبتشرح ليش ما انحذف */
export interface CategoryDeleteBlock {
  childrenCount: number;
  productsCount: number;
  storesCount: number;
}

// ─── ٥ · تقييمات المنتجات وطلبات المتاجر ──────────────────────

export interface AdminRatingItem {
  id: number;
  productId?: number;
  product?: {
    id: number;
    name: string;
    imageUrl?: string | null;
    price?: string;
  } | null;
  productName?: string;
  productImage?: string | null;
  productPrice?: string | null;
  storeId?: number;
  store?: {
    id: number;
    name: string;
    city?: string | null;
    logoUrl?: string | null;
  } | null;
  storeName?: string;
  storeLogoUrl?: string | null;
  storeCity?: string | null;
  storeAverageRating?: number;
  storeTotalReviews?: number;
  user?: {
    id: number;
    name: string;
    email: string;
    phone?: string | null;
  } | null;
  customerName?: string;
  customerPhone?: string | null;
  customerId?: number;
  orderId?: number;
  order?: {
    id: number;
    orderNumber?: string;
  } | null;
  orderNumber?: string;
  rating: number;
  comment: string | null;
  images?: string[];
  isHidden?: boolean;
  hidden?: boolean;
  hiddenReason?: string | null;
  hiddenAt?: string | null;
  createdAt: string;
}

export type ProductReview = AdminRatingItem;

/** الرد الحقيقي لـ GET /admin/stores/top-rated؛ Decimal يصل كنص. */
export interface TopRatedStore {
  id: number;
  name: string;
  logoUrl: string | null;
  district: string | null;
  ratingAvg: string | number | null;
  ratingCount: number;
}

export interface StoreRatingSummary {
  storeId: number;
  storeName: string;
  storeLogoUrl: string | null;
  city: string | null;
  averageRating: number;
  totalReviews: number;
  ratingDistribution: {
    5: number;
    4: number;
    3: number;
    2: number;
    1: number;
  };
}

export interface ReviewsOverviewStats {
  platformAverage: number;
  totalReviews: number;
  positivePercentage: number;
  hiddenCount: number;
  starCounts: {
    5: number;
    4: number;
    3: number;
    2: number;
    1: number;
  };
}

export type ReviewTarget = "PRODUCT" | "STORE";

/**
 * التقييم — على منتج أو على المتجر ككل.
 *
 * ⚠️ `isHidden` بتحجب التقييم **عن الزبون بس**. التاجر بيضل يشوفه — مقرّرة
 * كسياسة منتج، فأي نص بالواجهة لازم يقول "مخفي عن الزبائن" مش "محذوف".
 */
export interface Review {
  id: number;
  targetType: ReviewTarget;
  targetId: number;
  targetName: string;
  rating: number;
  comment: string | null;
  author: { id: number; name: string };
  storeId: number;
  storeName: string;
  isHidden: boolean;
  hiddenReason: string | null;
  hiddenAt: string | null;
  createdAt: string;
}

export type ReportTarget = "REVIEW" | "PRODUCT" | "STORE";
/** الباك إند يستخدم PENDING كحالة البلاغ المفتوح. */
export type ReportStatus = "OPEN" | "PENDING" | "RESOLVED" | "DISMISSED";

export interface AdminReportListItem {
  id: number;
  targetType: ReportTarget;
  targetId: number;
  /** سطر مختصر بيوصف المحتوى المبلّغ عنه — عشان الجدول ما يحتاج جلب إضافي */
  targetPreview: string;
  reason: string;
  /** وصف البلاغ اللي كتبه الزبون (حتى ٣٠٠ حرف) — اختياري */
  details?: string | null;
  reporter: { id: number; name: string };
  status: ReportStatus;
  createdAt: string;
}

/** لقطة المحتوى المبلّغ عنه — نوع واحد منها بيكون معبّى حسب targetType */
export interface ReportedContent {
  review: Review | null;
  product: {
    id: number;
    name: string;
    price: string;
    image: string | null;
    storeId: number;
    storeName: string;
    isActive: boolean;
  } | null;
  store: {
    id: number;
    name: string;
    logoUrl: string | null;
    city: string | null;
    status: StoreStatus;
  } | null;
}

export interface AdminReportDetail extends AdminReportListItem {
  note: string | null;
  details?: string | null;
  content: ReportedContent;
  /** بلاغات سابقة على نفس الهدف — بتساعد المشرف يقرّر */
  relatedCount: number;
  resolvedAt: string | null;
}

/** شكل تفاصيل البلاغ كما يرجع من GET /admin/reports/:id. */
export interface AdminReportApiDetail {
  id: number;
  targetType: ReportTarget;
  targetId: number;
  reason: string;
  details?: string | null;
  status: ReportStatus;
  adminNote?: string | null;
  createdAt: string;
  updatedAt?: string;
  reporter: { id: number; name: string; email?: string; phone?: string | null; avatarUrl?: string | null };
  store?: { id: number; name: string; logoUrl?: string | null; city?: string | null; status?: StoreStatus; isActive?: boolean } | null;
  review?: Review | null;
  product?: { id: number; name: string; price?: string | number; image?: string | null; storeId?: number; storeName?: string; isActive?: boolean } | null;
  target?: { id: number; name?: string; title?: string } | null;
  /** عدّاد بلاغات نفس المتجر من الباك إند: الكل + المعلّق. */
  targetReports?: { total: number; pending: number } | null;
}

/** الصف المختصر من `GET /admin/orders` — قائمة كل طلبات المنصة. */
export interface AdminOrderListItem {
  id: number;
  orderNumber: string;
  status: StoreOrderStatus;
  total: string;
  itemsCount: number;
  createdAt: string;
  recipientName: string;
  city: string | null;
  thumbnail: string | null;
  store: { id: number; name: string } | null;
  customer: { id: number; name: string; email?: string } | null;
}

// ─── تذاكر الدعم ───────────────────────────────────────────────

/** تذكرة دعم من تاجر للأدمن — لا محادثة داخل التطبيق. */
export type SupportTicketStatus = "OPEN" | "RESOLVED";

export interface SupportTicketUser {
  id: number;
  name: string;
  email: string;
  phone: string | null;
}

export interface SupportTicketResolver {
  id: number;
  name: string;
  email: string;
}

/** نفس الشكل في القائمة والتفاصيل كما يرسله `/admin/support/tickets`. */
export interface AdminSupportTicket {
  id: number;
  subject: string;
  message: string;
  status: SupportTicketStatus;
  adminNote: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
  user: SupportTicketUser;
  resolvedBy: SupportTicketResolver | null;
}

// ─── ٦ · المحتوى ───────────────────────────────────────────────

export interface HomeContent {
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl: string | null;
  featuredStoreIds: number[];
  featuredCategoryIds: number[];
}

/** قائمة مغلقة مؤقتاً — لحد ما يتأكد إذا الباك إند بده CRUD حر للصفحات */
export type StaticPageKey = "terms" | "privacy" | "about";

export const STATIC_PAGE_KEYS: readonly StaticPageKey[] = [
  "terms",
  "privacy",
  "about",
];

export interface StaticPage {
  key: StaticPageKey;
  title: string;
  body: string;
  updatedAt: string;
}

export type BannerSlot = 1 | 2 | 3;
export interface Banner {
  slot: BannerSlot;
  imageUrl: string | null;
  isPublished: boolean;
  createdAt?: string | null;
  updatedAt?: string | null;
  updatedBy?: AdminContentAuthor | null;
}
export interface BannerPayload { imageUrl: string; }

// ─── إدارة المحتوى والصفحات الثابتة 🟢 ──────────────────────

export type AdminContentKey = "terms" | "privacy" | "about" | "faq";

export interface AdminContentAuthor {
  id: number;
  name: string;
  email: string;
}

export interface AdminContentPageListItem {
  key: AdminContentKey;
  title: string;
  isPublished: boolean;
  updatedAt: string | null;
  updatedBy: AdminContentAuthor | null;
}

export interface AdminContentPageDetail {
  key: AdminContentKey;
  title: string;
  html: string;
  isPublished: boolean;
  createdAt: string | null;
  updatedAt: string | null;
  updatedBy: AdminContentAuthor | null;
}

export interface AdminContentPagePayload {
  title: string;
  html: string;
}

// ─── نظام الإشعارات والجرس 🔔 ──────────────────────────────────

export type NotificationType =
  | "ORDER_PLACED"
  | "ORDER_ACCEPTED"
  | "ORDER_REJECTED"
  | "ORDER_DELIVERED"
  | "ORDER_CANCELLED"
  | "STORE_APPROVED"
  | "STORE_REJECTED"
  | "STORE_SUSPENDED"
  | "STORE_ACTIVATED"
  | string;

export interface AppNotification {
  id: number;
  type: NotificationType;
  title: string;
  body: string;
  data?: {
    groupId?: number | string;
    orderId?: number | string;
    orderNumber?: string;
    storeId?: number | string;
    [key: string]: unknown;
  } | null;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationsListResponse {
  unread?: number;
  notifications?: AppNotification[];
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// ─── حدود مشتركة ───────────────────────────────────────────────

export const ADMIN_LIMITS = {
  pageLimit: 15,
  /** أقصر سبب مقبول — بيمنع "لا" و"." كسبب إيقاف */
  reasonMin: 10,
  reasonMax: 500,
  /** ملاحظة المشرف على البلاغ — لازم تطابق reports.adminNote بالباك إند */
  reportNoteMax: 1000,
  storeRejectReasonMax: 255,
  categoryNameMin: 2,
  categoryNameMax: 60,
  bannerTitleMax: 100,
  pageTitleMax: 120,
  pageBodyMax: 20000,
} as const;

// ─── إشعارات الزبائن (Broadcast) ──────────────────────────────

export type BroadcastAudience = "ALL" | "ANDROID" | "IOS" | "EMAILS";

/** سجل إرسال: `GET /admin/broadcasts` و`POST /admin/broadcasts`. */
export interface Broadcast {
  id: number;
  title: string;
  body: string;
  link: string | null;
  imageUrl: string | null;
  audience: BroadcastAudience;
  emails: string[];
  recipients: number;
  devices: number;
  delivered: number;
  createdAt: string;
}

/** `POST /admin/broadcasts/preview` → `preview`. */
export interface BroadcastPreview {
  recipients: number;
  devices: number;
  notFoundEmails: string[];
  /** غايب بردود السيرفر الأقدم من صورة الإشعار */
  noDeviceEmails?: string[];
  target: { type: "product" | "store"; id: number; name: string } | null;
}

/** جسم المعاينة والإرسال — `emails` للجمهور EMAILS فقط، و`link` اختياري. */
export interface BroadcastBody {
  title: string;
  body: string;
  audience: BroadcastAudience;
  emails?: string[];
  link?: string;
  imageUrl?: string;
}
