export type GarmentSilhouette =
  | 'hoodie'
  | 'dropshoulder'
  | 'sweatshirt'
  | 'polo'
  | 'jogger'
  | 'cap'
  | 'tote'
  | 'jacket';

/**
 * Single row inside the easy Google Sheet "Inventory" tab.
 * One row = one Product + Color + Size variant with exact live stock & buying cost.
 */
export interface InventoryRow {
  sku: string;
  productName: string;
  category: string;
  subcategory: string;
  color: string;
  colorHex: string;
  size: string;
  stock: number;
  buyCost: number;
  sellPrice: number;
  comparePrice?: number;
  imageUrl?: string;
  fabric: string;
  gsm?: string;
  description: string;
  featured?: boolean;
  badge?: string;
  active: boolean;
  silhouette: GarmentSilhouette;
}

export interface ProductVariant {
  sku: string;
  color: string;
  colorHex: string;
  size: string;
  stock: number;
  buyCost: number;
  sellPrice: number;
  comparePrice?: number;
  imageUrl?: string;
}

export interface ProductColorOption {
  color: string;
  colorHex: string;
  imageUrl?: string;
  totalStock: number;
  sizes: ProductVariant[];
}

export interface Product {
  id: string;
  name: string;
  category: string;
  subcategory: string;
  minPrice: number;
  maxPrice: number;
  compareAtPrice?: number;
  totalStock: number;
  sizes: string[];
  colors: ProductColorOption[];
  variants: ProductVariant[];
  featured?: boolean;
  badge?: string;
  fabric: string;
  gsm?: string;
  description: string;
  defaultImageUrl?: string;
  silhouette: GarmentSilhouette;
}

export interface HeroBanner {
  id: string;
  imageUrl?: string;
  mobileImageUrl?: string;
  kicker?: string;
  title: string;
  subtitle: string;
  buttonText: string;
  targetCategory?: string;
  targetUrl?: string;
  accentHex?: string;
  active: boolean;
}

export interface CategoryNode {
  name: string;
  count: number;
  totalStock: number;
  sampleSilhouette: GarmentSilhouette;
  sampleColorHex: string;
  sampleImageUrl?: string;
  subcategories: Array<{ name: string; count: number }>;
}

export interface OfferCard {
  id: string;
  title: string;
  badge?: string;
  subtitle: string;
  discountText?: string;
  imageUrl?: string;
  buttonText: string;
  targetCategory?: string;
  endDate?: string;
  accentColor?: 'orange' | 'navy' | 'crimson' | 'emerald';
  active: boolean;
}

export type PromoType = 'percent' | 'fixed' | 'freeship';

export interface PromoCode {
  code: string;
  type: PromoType;
  value: number;
  maxDiscount?: number;
  minOrder: number;
  minQty?: number;
  targetCategory?: string;
  targetSku?: string;
  startDate?: string;
  endDate?: string;
  label: string;
  showOnSite?: boolean;
  active: boolean;
}

export interface CartItem {
  key: string;
  sku: string;
  productId: string;
  name: string;
  category: string;
  price: number;
  buyCost: number;
  size: string;
  color: string;
  colorHex: string;
  quantity: number;
  maxStock: number;
  imageUrl?: string;
  silhouette: GarmentSilhouette;
}

export type DeliveryZone = 'inside_bhairab' | 'outside_bhairab';

export interface OrderSubmission {
  orderId: string;
  customerName: string;
  phone: string;
  customerEmail?: string;
  address: string;
  city: string;
  deliveryZone: DeliveryZone;
  paymentMethod: 'COD' | 'bKash' | 'Nagad';
  trxId?: string;
  note?: string;
  items: CartItem[];
  subtotal: number;
  totalCost: number;
  discount: number;
  promoCode?: string;
  deliveryFee: number;
  total: number;
  estimatedProfit: number;
  createdAt: string;
  orderDate?: string;
  orderTime?: string;
}

export interface StoreRemoteSettings {
  brandName?: string;
  tagline?: string;
  tickerItems?: string;
  aboutTitle?: string;
  aboutText?: string;
  whatsapp?: string;
  phoneDisplay?: string;
  email?: string;
  address?: string;
  insideBhairabFee?: number;
  outsideBhairabFee?: number;
  insideDhakaFee?: number;
  outsideDhakaFee?: number;
  freeShipThreshold?: number;
  showDiscountBox?: boolean;
  announcement?: string;
  bkashNumber?: string;
  nagadNumber?: string;
  facebookUrl?: string;
  instagramUrl?: string;
  tiktokUrl?: string;
  youtubeUrl?: string;
  footerText?: string;
  copyrightText?: string;
}

export interface StoreDataPayload {
  inventoryRows: InventoryRow[];
  products: Product[];
  banners: HeroBanner[];
  offers: OfferCard[];
  promoCodes: PromoCode[];
  settings?: StoreRemoteSettings;
  source: 'default' | 'sheet' | 'cache';
  syncedAt?: string;
}
