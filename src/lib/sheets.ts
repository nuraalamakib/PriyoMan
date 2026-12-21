import { STORE_CONFIG, LOCAL_STORAGE_KEYS } from '../config';
import { DEFAULT_BANNERS, DEFAULT_INVENTORY_ROWS, DEFAULT_PROMO_CODES } from '../data/defaultCatalog';
import {
  CategoryNode,
  DeliveryZone,
  GarmentSilhouette,
  HeroBanner,
  InventoryRow,
  OrderSubmission,
  Product,
  ProductColorOption,
  ProductVariant,
  PromoCode,
  StoreDataPayload,
  StoreRemoteSettings,
} from '../types/store';

const VALID_SILHOUETTES: GarmentSilhouette[] = [
  'hoodie',
  'dropshoulder',
  'sweatshirt',
  'polo',
  'jogger',
  'cap',
  'tote',
  'jacket',
];

const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL', '2XL', '3XL', 'FREE SIZE'];

function sortSizes(sizes: string[]): string[] {
  return [...sizes].sort((a, b) => {
    const ia = SIZE_ORDER.indexOf(a.toUpperCase());
    const ib = SIZE_ORDER.indexOf(b.toUpperCase());
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b);
  });
}

const COLOR_HEX_MAP: Record<string, string> = {
  black: '#1A1C20',
  'jet black': '#1A1C20',
  'slate black': '#23262B',
  white: '#F1F3F5',
  'chalk white': '#F1F3F5',
  'off white': '#ECEEF0',
  navy: '#192334',
  'midnight navy': '#192334',
  'charcoal navy': '#1E2836',
  blue: '#2D4F7C',
  'steel blue': '#4A627A',
  orange: '#F98636',
  tangerine: '#F98636',
  ember: '#D96B27',
  'burnt ember': '#D96B27',
  brown: '#4A2E25',
  espresso: '#4A2E25',
  'espresso brown': '#4A2E25',
  maroon: '#642330',
  oxblood: '#642330',
  'oxblood maroon': '#642330',
  green: '#1E3D34',
  'forest green': '#1E3D34',
  olive: '#344034',
  'deep olive': '#344034',
  grey: '#7C8590',
  gray: '#7C8590',
  'ash grey': '#8A9199',
  charcoal: '#2A2F36',
  sand: '#C9B9A6',
  sandstone: '#C9B9A6',
  red: '#9B2226',
  beige: '#D7CBB8',
  cream: '#EDE6D6',
  khaki: '#8F8166',
};

function resolveColorHex(colorName: string, providedHex?: string): string {
  const clean = (providedHex || '').trim();
  if (/^#[0-9A-Fa-f]{6}$/.test(clean) || /^#[0-9A-Fa-f]{3}$/.test(clean)) return clean;
  return COLOR_HEX_MAP[colorName.toLowerCase().trim()] || '#192334';
}

function inferSilhouette(raw: string | undefined, name: string, category: string, sub: string): GarmentSilhouette {
  const clean = (raw || '').toLowerCase().trim() as GarmentSilhouette;
  if (VALID_SILHOUETTES.includes(clean)) return clean;
  const hay = `${name} ${category} ${sub}`.toLowerCase();
  if (hay.includes('hoodie')) return 'hoodie';
  if (hay.includes('sweatshirt') || hay.includes('crew')) return 'sweatshirt';
  if (hay.includes('polo')) return 'polo';
  if (hay.includes('jacket') || hay.includes('overshirt') || hay.includes('coat')) return 'jacket';
  if (hay.includes('jogger') || hay.includes('pant') || hay.includes('cargo') || hay.includes('trouser')) return 'jogger';
  if (hay.includes('cap') || hay.includes('hat')) return 'cap';
  if (hay.includes('tote') || hay.includes('bag')) return 'tote';
  return 'dropshoulder';
}

function toBool(value: unknown, fallback = true): boolean {
  if (value === undefined || value === null || String(value).trim() === '') return fallback;
  if (typeof value === 'boolean') return value;
  const s = String(value).toLowerCase().trim();
  if (s === 'false' || s === 'no' || s === '0' || s === 'off' || s === 'hidden') return false;
  return s === 'true' || s === 'yes' || s === '1' || s === 'active' || s === 'on';
}

export function normalizeDirectImageUrl(url?: string): string | undefined {
  if (!url || !url.trim()) return undefined;
  const trimmed = url.trim();
  // Fast Google Drive share link conversion to direct CDN image
  const match = trimmed.match(/drive\.google\.com\/file\/d\/([^/?]+)/);
  if (match && match[1]) {
    return `https://lh3.googleusercontent.com/d/${match[1]}=w1600`;
  }
  const openMatch = trimmed.match(/drive\.google\.com\/open\?id=([^&]+)/);
  if (openMatch && openMatch[1]) {
    return `https://lh3.googleusercontent.com/d/${openMatch[1]}=w1600`;
  }
  // GitHub blob link auto-conversion to fast raw URL
  const ghMatch = trimmed.match(/^https:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/([^/]+)\/(.+)$/);
  if (ghMatch) {
    return `https://cdn.jsdelivr.net/gh/${ghMatch[1]}/${ghMatch[2]}@${ghMatch[3]}/${ghMatch[4]}`;
  }
  return trimmed;
}

function slugifyId(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'item';
}

function normalizeInventoryRow(row: Record<string, unknown>, idx: number): InventoryRow | null {
  const productName = String(
    row.ProductName ?? row.productName ?? row.name ?? row.Name ?? ''
  ).trim();
  if (!productName) return null;

  const active = toBool(row.Active ?? row.active, true);
  if (!active) return null;

  const category = String(row.Category ?? row.category ?? 'New Arrivals').trim();
  const subcategory = String(row.Subcategory ?? row.subcategory ?? 'Essentials').trim();
  const color = String(row.Color ?? row.color ?? 'Midnight Navy').trim();
  const colorHex = resolveColorHex(color, String(row.ColorHex ?? row.colorHex ?? ''));
  const size = String(row.Size ?? row.size ?? 'L').trim();
  const sellPrice = Number(row.SellPrice ?? row.sellPrice ?? row.Price ?? row.price ?? 0);
  if (!Number.isFinite(sellPrice) || sellPrice <= 0) return null;

  const compareRaw = Number(row.ComparePrice ?? row.comparePrice ?? row.compareAtPrice ?? 0);
  const buyCost = Number(row.BuyCost ?? row.buyCost ?? row.Cost ?? row.cost ?? 0) || 0;
  const stockRaw = Number(row.Stock ?? row.stock ?? 0);
  const stock = Number.isFinite(stockRaw) ? Math.max(0, Math.floor(stockRaw)) : 0;

  return {
    sku: String(row.SKU ?? row.sku ?? `PM-${idx + 1}`).trim(),
    productName,
    category,
    subcategory,
    color,
    colorHex,
    size,
    stock,
    buyCost,
    sellPrice,
    comparePrice: compareRaw > sellPrice ? compareRaw : undefined,
    imageUrl: normalizeDirectImageUrl(String(row.ImageURL ?? row.imageUrl ?? row.Image ?? '')),
    fabric: String(row.Fabric ?? row.fabric ?? '100% Premium Cotton').trim(),
    gsm: String(row.GSM ?? row.gsm ?? '').trim() || undefined,
    description: String(
      row.Description ?? row.description ?? 'Crafted for confidence with breathable premium fabric and tailored modern fit.'
    ).trim(),
    featured: toBool(row.Featured ?? row.featured, false),
    badge: String(row.Badge ?? row.badge ?? '').trim() || undefined,
    active,
    silhouette: inferSilhouette(
      String(row.Silhouette ?? row.silhouette ?? ''),
      productName,
      category,
      subcategory
    ),
  };
}

/**
 * Groups simple 1-row-per-variant Inventory rows into clean Product objects
 * with exact per-color and per-size live stock!
 */
export function groupInventoryIntoProducts(rows: InventoryRow[]): Product[] {
  const groups = new Map<string, InventoryRow[]>();
  for (const row of rows) {
    if (!row.active) continue;
    const key = `${row.productName.toLowerCase()}__${row.category.toLowerCase()}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(row);
  }

  const products: Product[] = [];
  for (const [, list] of groups.entries()) {
    const first = list[0];
    const colorMap = new Map<string, ProductVariant[]>();
    const colorMeta = new Map<string, { hex: string; imageUrl?: string }>();
    const uniqueSizes = new Set<string>();

    let minPrice = first.sellPrice;
    let maxPrice = first.sellPrice;
    let compareAtPrice = first.comparePrice;
    let totalStock = 0;

    for (const r of list) {
      uniqueSizes.add(r.size);
      totalStock += r.stock;
      if (r.sellPrice < minPrice) minPrice = r.sellPrice;
      if (r.sellPrice > maxPrice) maxPrice = r.sellPrice;
      if (r.comparePrice && (!compareAtPrice || r.comparePrice > compareAtPrice)) {
        compareAtPrice = r.comparePrice;
      }

      const cKey = r.color.toLowerCase();
      if (!colorMap.has(cKey)) {
        colorMap.set(cKey, []);
        colorMeta.set(cKey, { hex: r.colorHex, imageUrl: r.imageUrl });
      } else if (!colorMeta.get(cKey)?.imageUrl && r.imageUrl) {
        colorMeta.set(cKey, { hex: r.colorHex, imageUrl: r.imageUrl });
      }

      colorMap.get(cKey)!.push({
        sku: r.sku,
        color: r.color,
        colorHex: r.colorHex,
        size: r.size,
        stock: r.stock,
        buyCost: r.buyCost,
        sellPrice: r.sellPrice,
        comparePrice: r.comparePrice,
        imageUrl: r.imageUrl,
      });
    }

    const colors: ProductColorOption[] = Array.from(colorMap.entries()).map(([, variants]) => {
      const sorted = [...variants].sort((a, b) => {
        const ia = SIZE_ORDER.indexOf(a.size.toUpperCase());
        const ib = SIZE_ORDER.indexOf(b.size.toUpperCase());
        if (ia !== -1 && ib !== -1) return ia - ib;
        return a.size.localeCompare(b.size);
      });
      const meta = colorMeta.get(variants[0].color.toLowerCase())!;
      return {
        color: variants[0].color,
        colorHex: meta.hex,
        imageUrl: meta.imageUrl,
        totalStock: sorted.reduce((sum, v) => sum + v.stock, 0),
        sizes: sorted,
      };
    });

    products.push({
      id: slugifyId(`${first.productName}-${first.category}`),
      name: first.productName,
      category: first.category,
      subcategory: first.subcategory,
      minPrice,
      maxPrice,
      compareAtPrice,
      totalStock,
      sizes: sortSizes(Array.from(uniqueSizes)),
      colors,
      variants: list.map((r) => ({
        sku: r.sku,
        color: r.color,
        colorHex: r.colorHex,
        size: r.size,
        stock: r.stock,
        buyCost: r.buyCost,
        sellPrice: r.sellPrice,
        comparePrice: r.comparePrice,
        imageUrl: r.imageUrl,
      })),
      featured: list.some((r) => r.featured),
      badge: list.find((r) => r.badge)?.badge,
      fabric: first.fabric,
      gsm: first.gsm,
      description: first.description,
      defaultImageUrl: colors.find((c) => c.imageUrl)?.imageUrl,
      silhouette: first.silhouette,
    });
  }

  return products;
}

function normalizeBanner(row: Record<string, unknown>, idx: number): HeroBanner | null {
  const title = String(row.Title ?? row.title ?? '').trim();
  const imageUrl = normalizeDirectImageUrl(String(row.ImageURL ?? row.imageUrl ?? row.image ?? ''));
  if (!title && !imageUrl) return null;
  const active = toBool(row.Active ?? row.active, true);
  if (!active) return null;

  return {
    id: String(row.SlideNo ?? row.id ?? `banner-${idx + 1}`),
    imageUrl,
    mobileImageUrl: normalizeDirectImageUrl(String(row.MobileImageURL ?? row.mobileImageUrl ?? '')),
    kicker: String(row.Kicker ?? row.kicker ?? '').trim() || undefined,
    title: title || 'New PriyoMan Drop',
    subtitle: String(row.Subtitle ?? row.subtitle ?? '').trim(),
    buttonText: String(row.ButtonText ?? row.buttonText ?? 'Shop Collection').trim(),
    targetCategory: String(row.TargetCategory ?? row.targetCategory ?? 'All').trim() || 'All',
    targetUrl: String(row.TargetURL ?? row.targetUrl ?? '').trim() || undefined,
    accentHex: resolveColorHex('', String(row.AccentHex ?? row.accentHex ?? '#F98636')),
    active,
  };
}

function normalizePromo(row: Record<string, unknown>): PromoCode | null {
  const code = String(row.Code ?? row.code ?? '').trim().toUpperCase();
  if (!code) return null;
  const rawType = String(row.Type ?? row.type ?? 'percent').toLowerCase().trim();
  const type: PromoCode['type'] =
    rawType === 'fixed' || rawType === 'flat'
      ? 'fixed'
      : rawType === 'freeship' || rawType === 'free_shipping'
        ? 'freeship'
        : 'percent';

  return {
    code,
    type,
    value: Number(row.Value ?? row.value ?? 0) || 0,
    minOrder: Number(row.MinOrder ?? row.minOrder ?? 0) || 0,
    label: String(row.Label ?? row.label ?? `${code} discount`).trim(),
    active: toBool(row.Active ?? row.active, true),
  };
}

export function getDefaultStorePayload(): StoreDataPayload {
  return {
    inventoryRows: DEFAULT_INVENTORY_ROWS,
    products: groupInventoryIntoProducts(DEFAULT_INVENTORY_ROWS),
    banners: DEFAULT_BANNERS,
    promoCodes: DEFAULT_PROMO_CODES,
    source: 'default',
  };
}

export function getActiveAppsScriptUrl(): string {
  try {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEYS.scriptUrl)?.trim();
    if (saved) return saved;
  } catch {
    // ignore storage restrictions
  }
  return STORE_CONFIG.APPS_SCRIPT_URL.trim();
}

export function saveAppsScriptUrl(url: string): void {
  try {
    const clean = url.trim();
    if (clean) {
      localStorage.setItem(LOCAL_STORAGE_KEYS.scriptUrl, clean);
    } else {
      localStorage.removeItem(LOCAL_STORAGE_KEYS.scriptUrl);
      localStorage.removeItem(LOCAL_STORAGE_KEYS.cache);
    }
  } catch {
    // ignore storage errors
  }
}

export function getCachedStoreData(): StoreDataPayload | null {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEYS.cache);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoreDataPayload;
    if (Array.isArray(parsed.products) && parsed.products.length > 0) {
      return {
        ...parsed,
        banners: Array.isArray(parsed.banners) && parsed.banners.length > 0 ? parsed.banners : DEFAULT_BANNERS,
        source: 'cache',
      };
    }
  } catch {
    // ignore corrupt cache
  }
  return null;
}

export async function fetchStoreFromSheet(overrideUrl?: string): Promise<StoreDataPayload> {
  const url = (overrideUrl ?? getActiveAppsScriptUrl()).trim();
  if (!url) {
    return getDefaultStorePayload();
  }

  const sep = url.includes('?') ? '&' : '?';
  const endpoint = `${url}${sep}action=all&t=${Date.now()}`;
  const res = await fetch(endpoint, { method: 'GET' });
  if (!res.ok) {
    throw new Error(`Sheet connection failed (HTTP ${res.status}). Check Web App access is set to "Anyone".`);
  }

  const json = await res.json();
  const rawInventory: Record<string, unknown>[] = Array.isArray(json.inventory)
    ? json.inventory
    : Array.isArray(json.products)
      ? json.products
      : Array.isArray(json)
        ? json
        : [];

  const inventoryRows = rawInventory
    .map((row, idx) => normalizeInventoryRow(row, idx))
    .filter((r): r is InventoryRow => r !== null);

  if (inventoryRows.length === 0) {
    throw new Error('No active rows found in your "Inventory" tab. Check Row 1 headers and SellPrice values.');
  }

  const products = groupInventoryIntoProducts(inventoryRows);

  const rawBanners: Record<string, unknown>[] = Array.isArray(json.banners) ? json.banners : [];
  const banners = rawBanners
    .map((row, idx) => normalizeBanner(row, idx))
    .filter((b): b is HeroBanner => b !== null);

  const rawPromos: Record<string, unknown>[] = Array.isArray(json.promoCodes ?? json.promos)
    ? (json.promoCodes ?? json.promos)
    : [];
  const promoCodes = rawPromos
    .map((row) => normalizePromo(row))
    .filter((p): p is PromoCode => p !== null);

  const settings: StoreRemoteSettings | undefined =
    json.settings && typeof json.settings === 'object'
      ? {
          brandName: json.settings.brandName || undefined,
          tagline: json.settings.tagline || undefined,
          whatsapp: json.settings.whatsapp ? String(json.settings.whatsapp) : undefined,
          phoneDisplay: json.settings.phoneDisplay || undefined,
          email: json.settings.email || undefined,
          address: json.settings.address || undefined,
          insideBhairabFee: Number(json.settings.insideBhairabFee ?? json.settings.insideDhakaFee) || undefined,
          outsideBhairabFee: Number(json.settings.outsideBhairabFee ?? json.settings.outsideDhakaFee) || undefined,
          insideDhakaFee: Number(json.settings.insideDhakaFee) || undefined,
          outsideDhakaFee: Number(json.settings.outsideDhakaFee) || undefined,
          freeShipThreshold: Number(json.settings.freeShipThreshold) || undefined,
          announcement: json.settings.announcement || undefined,
          bkashNumber: json.settings.bkashNumber ? String(json.settings.bkashNumber) : undefined,
          nagadNumber: json.settings.nagadNumber ? String(json.settings.nagadNumber) : undefined,
        }
      : undefined;

  const payload: StoreDataPayload = {
    inventoryRows,
    products,
    banners: banners.length > 0 ? banners : DEFAULT_BANNERS,
    promoCodes: promoCodes.length > 0 ? promoCodes : DEFAULT_PROMO_CODES,
    settings,
    source: 'sheet',
    syncedAt: new Date().toISOString(),
  };

  try {
    localStorage.setItem(LOCAL_STORAGE_KEYS.cache, JSON.stringify(payload));
  } catch {
    // ignore quota
  }

  return payload;
}

export function buildCategoryTree(products: Product[]): CategoryNode[] {
  const map = new Map<
    string,
    {
      subs: Map<string, number>;
      stock: number;
      silhouette: GarmentSilhouette;
      colorHex: string;
      imageUrl?: string;
    }
  >();

  for (const p of products) {
    const cat = p.category || 'Collection';
    const sub = p.subcategory || 'General';
    if (!map.has(cat)) {
      map.set(cat, {
        subs: new Map(),
        stock: 0,
        silhouette: p.silhouette,
        colorHex: p.colors[0]?.colorHex || '#192334',
        imageUrl: p.defaultImageUrl,
      });
    }
    const entry = map.get(cat)!;
    entry.stock += p.totalStock;
    if (!entry.imageUrl && p.defaultImageUrl) entry.imageUrl = p.defaultImageUrl;
    entry.subs.set(sub, (entry.subs.get(sub) || 0) + 1);
  }

  return Array.from(map.entries()).map(([name, info]) => {
    const subcategories = Array.from(info.subs.entries()).map(([subName, count]) => ({
      name: subName,
      count,
    }));
    const count = subcategories.reduce((sum, s) => sum + s.count, 0);
    return {
      name,
      count,
      totalStock: info.stock,
      sampleSilhouette: info.silhouette,
      sampleColorHex: info.colorHex,
      sampleImageUrl: info.imageUrl,
      subcategories,
    };
  });
}

export function calculateTotals(
  subtotal: number,
  deliveryZone: DeliveryZone,
  promo: PromoCode | null,
  fees?: { inside?: number; outside?: number; freeThreshold?: number }
) {
  const inside = fees?.inside ?? STORE_CONFIG.insideBhairabFee;
  const outside = fees?.outside ?? STORE_CONFIG.outsideBhairabFee;
  const freeThreshold = fees?.freeThreshold ?? STORE_CONFIG.freeDeliveryThreshold;

  const baseDelivery =
    subtotal >= freeThreshold && subtotal > 0
      ? 0
      : deliveryZone === 'inside_bhairab'
        ? inside
        : outside;

  if (!promo || !promo.active || subtotal < promo.minOrder) {
    return {
      discount: 0,
      deliveryFee: subtotal > 0 ? baseDelivery : 0,
      total: subtotal + (subtotal > 0 ? baseDelivery : 0),
      freeShippingApplied: subtotal >= freeThreshold && subtotal > 0,
    };
  }

  let discount = 0;
  let deliveryFee = subtotal > 0 ? baseDelivery : 0;
  let freeShippingApplied = subtotal >= freeThreshold && subtotal > 0;

  if (promo.type === 'percent') {
    discount = Math.round((subtotal * Math.min(promo.value, 90)) / 100);
  } else if (promo.type === 'fixed') {
    discount = Math.min(subtotal, Math.round(promo.value));
  } else if (promo.type === 'freeship') {
    deliveryFee = 0;
    freeShippingApplied = true;
  }

  const total = Math.max(0, subtotal - discount) + deliveryFee;
  return { discount, deliveryFee, total, freeShippingApplied };
}

export async function submitOrderToSheet(order: OrderSubmission): Promise<{ sent: boolean; message: string }> {
  const url = getActiveAppsScriptUrl();
  if (!url) {
    return { sent: false, message: 'No Apps Script URL connected yet. Confirm via WhatsApp to complete.' };
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'createOrder',
      order,
    }),
  });

  if (!res.ok) {
    throw new Error(`Order sync returned HTTP ${res.status}.`);
  }

  return { sent: true, message: 'Order saved & stock deducted in Google Sheet.' };
}

export function buildWhatsAppOrderUrl(order: OrderSubmission, overrideDigits?: string): string {
  const digits = (overrideDigits || STORE_CONFIG.whatsappDigits).replace(/\D/g, '');
  const lines = [
    `*New Order — ${STORE_CONFIG.brandName}*`,
    `Order ID: ${order.orderId}`,
    `Customer: ${order.customerName}`,
    `Phone: ${order.phone}`,
    `Address: ${order.address}, ${order.city}`,
    `Payment: ${order.paymentMethod}${order.trxId ? ` (TrxID: ${order.trxId})` : ''}`,
    ``,
    `*Items:*`,
    ...order.items.map(
      (item, i) =>
        `${i + 1}. ${item.name} [${item.sku}] (${item.size}, ${item.color}) x${item.quantity} = ৳${item.price * item.quantity}`
    ),
    ``,
    `Subtotal: ৳${order.subtotal}`,
    order.discount > 0 ? `Discount: -৳${order.discount}` : null,
    `Delivery (${order.deliveryZone === 'inside_bhairab' ? 'Inside Bhairab' : 'Outside Bhairab'}): ${order.deliveryFee === 0 ? 'Free' : `৳${order.deliveryFee}`}`,
    `*Total Payable: ৳${order.total}*`,
    order.note ? `Note: ${order.note}` : null,
  ].filter(Boolean);

  return `https://wa.me/${digits}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function formatBDT(amount: number): string {
  return `${STORE_CONFIG.currencySymbol}${Math.round(amount).toLocaleString('en-US')}`;
}

function csvEsc(val: string | number | boolean | undefined): string {
  const s = String(val ?? '');
  return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s;
}

export function generateInventoryCSV(): string {
  const header = [
    'SKU',
    'ProductName',
    'Category',
    'Subcategory',
    'Color',
    'ColorHex',
    'Size',
    'Stock',
    'BuyCost',
    'SellPrice',
    'ComparePrice',
    'ImageURL',
    'Fabric',
    'GSM',
    'Silhouette',
    'Featured',
    'Badge',
    'Active',
    'Description',
  ].join(',');

  const rows = DEFAULT_INVENTORY_ROWS.map((r) =>
    [
      r.sku,
      r.productName,
      r.category,
      r.subcategory,
      r.color,
      r.colorHex,
      r.size,
      r.stock,
      r.buyCost,
      r.sellPrice,
      r.comparePrice ?? '',
      r.imageUrl ?? '',
      r.fabric,
      r.gsm ?? '',
      r.silhouette,
      r.featured ? 'TRUE' : 'FALSE',
      r.badge ?? '',
      r.active ? 'TRUE' : 'FALSE',
      r.description,
    ]
      .map(csvEsc)
      .join(',')
  );

  return [header, ...rows].join('\n');
}

export function generateBannersCSV(): string {
  const header = 'SlideNo,ImageURL,MobileImageURL,Kicker,Title,Subtitle,ButtonText,TargetCategory,Active';
  const rows = DEFAULT_BANNERS.map((b, i) =>
    [i + 1, b.imageUrl ?? '', b.mobileImageUrl ?? '', b.kicker ?? '', b.title, b.subtitle, b.buttonText, b.targetCategory ?? 'All', 'TRUE']
      .map(csvEsc)
      .join(',')
  );
  return [header, ...rows].join('\n');
}

export function generatePromosCSV(): string {
  const header = 'Code,Type,Value,MinOrder,Label,Active';
  const rows = DEFAULT_PROMO_CODES.map((c) =>
    [c.code, c.type, c.value, c.minOrder, c.label, c.active ? 'TRUE' : 'FALSE'].map(csvEsc).join(',')
  );
  return [header, ...rows].join('\n');
}

export const APPS_SCRIPT_CODE = `/**
 * PriyoMan — Complete Free Business ERP & Storefront Backend (Apps Script)
 * ------------------------------------------------------------------------
 * Tabs auto-created by setupPriyoManSheet():
 *   1. Dashboard   -> Automatic Sales, Cost, Expenses, Net Profit & Stock Value!
 *   2. Inventory   -> Easy 1 row per Color + Size (with live Stock auto-deduction)
 *   3. Banners     -> Superfast Hero Banner slider links & headlines
 *   4. PromoCodes  -> Discount codes (percent, fixed, freeship)
 *   5. Orders      -> Website orders + Buying Cost + Profit calculation
 *   6. Expenses    -> Daily business costs (Ads, Rent, Packaging, Courier)
 *   7. Settings    -> Store contact, WhatsApp, bKash/Nagad, Delivery charges
 *
 * SETUP IN 3 MINUTES (ZERO CODING):
 * 1. Create a new Google Sheet -> Extensions -> Apps Script.
 * 2. Delete default code, paste this whole script, Save.
 * 3. Pick "setupPriyoManSheet" in the top bar -> Run (allow permission once).
 * 4. Deploy -> New deployment -> Web app:
 *      Execute as: Me
 *      Who has access: Anyone
 * 5. Copy the Web App URL -> paste into website "Sheet Setup" OR src/config.ts
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('PriyoMan Business')
    .addItem('Setup / Repair All Tabs', 'setupPriyoManSheet')
    .addToUi();
}

function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) || 'all';
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var out = {};

  if (action === 'all' || action === 'inventory') {
    out.inventory = readObjects_(ss.getSheetByName('Inventory'));
  }
  if (action === 'all' || action === 'banners') {
    out.banners = readObjects_(ss.getSheetByName('Banners'));
  }
  if (action === 'all' || action === 'promos') {
    out.promoCodes = readObjects_(ss.getSheetByName('PromoCodes'));
  }
  if (action === 'all' || action === 'settings') {
    out.settings = readKeyValues_(ss.getSheetByName('Settings'));
  }

  return ContentService
    .createTextOutput(JSON.stringify(out))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var payload = JSON.parse(e.postData.contents);
    if (payload.action === 'createOrder' && payload.order) {
      var ss = SpreadsheetApp.getActiveSpreadsheet();
      var ordersSheet = ss.getSheetByName('Orders') || createOrdersSheet_(ss);
      var invSheet = ss.getSheetByName('Inventory');
      var o = payload.order;

      var itemsText = (o.items || []).map(function(i) {
        return i.name + ' [' + (i.sku || '') + '] (' + i.size + ', ' + i.color + ') x' + i.quantity;
      }).join(' | ');

      var totalCost = Number(o.totalCost || 0);
      var revenue = Number(o.subtotal || 0) - Number(o.discount || 0);
      var profit = revenue - totalCost;

      ordersSheet.appendRow([
        new Date(),
        o.orderId || '',
        'Pending',
        o.customerName || '',
        "'" + (o.phone || ''),
        o.address || '',
        o.city || '',
        o.deliveryZone || '',
        o.paymentMethod || 'COD',
        o.trxId || '',
        itemsText,
        Number(o.subtotal || 0),
        o.promoCode || '',
        Number(o.discount || 0),
        Number(o.deliveryFee || 0),
        Number(o.total || 0),
        totalCost,
        profit,
        o.note || ''
      ]);

      // Automatically deduct sold quantity from the exact matching SKU in Inventory!
      if (invSheet && o.items && o.items.length > 0) {
        var data = invSheet.getDataRange().getValues();
        var headers = data[0].map(function(h) { return String(h).trim(); });
        var skuCol = headers.indexOf('SKU');
        var nameCol = headers.indexOf('ProductName');
        var colorCol = headers.indexOf('Color');
        var sizeCol = headers.indexOf('Size');
        var stockCol = headers.indexOf('Stock');

        if (stockCol !== -1) {
          o.items.forEach(function(item) {
            for (var r = 1; r < data.length; r++) {
              var skuMatch = skuCol !== -1 && item.sku && String(data[r][skuCol]).trim() === String(item.sku).trim();
              var variantMatch =
                nameCol !== -1 && colorCol !== -1 && sizeCol !== -1 &&
                String(data[r][nameCol]).trim().toLowerCase() === String(item.name || '').trim().toLowerCase() &&
                String(data[r][colorCol]).trim().toLowerCase() === String(item.color || '').trim().toLowerCase() &&
                String(data[r][sizeCol]).trim().toLowerCase() === String(item.size || '').trim().toLowerCase();

              if (skuMatch || variantMatch) {
                var currentStock = Number(data[r][stockCol]) || 0;
                var newStock = Math.max(0, currentStock - Number(item.quantity || 1));
                invSheet.getRange(r + 1, stockCol + 1).setValue(newStock);
                data[r][stockCol] = newStock;
                break;
              }
            }
          });
        }
      }

      return ContentService
        .createTextOutput(JSON.stringify({ ok: true, orderId: o.orderId }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: 'Unknown action' }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}

function readObjects_(sheet) {
  if (!sheet) return [];
  var values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  var headers = values[0].map(function(h) { return String(h).trim(); });
  var rows = [];
  for (var r = 1; r < values.length; r++) {
    var row = values[r];
    if (row.every(function(c) { return c === '' || c === null; })) continue;
    var obj = {};
    for (var c = 0; c < headers.length; c++) {
      if (headers[c]) obj[headers[c]] = row[c];
    }
    rows.push(obj);
  }
  return rows;
}

function readKeyValues_(sheet) {
  if (!sheet) return {};
  var values = sheet.getDataRange().getValues();
  var out = {};
  for (var r = 1; r < values.length; r++) {
    var k = String(values[r][0] || '').trim();
    if (k) out[k] = values[r][1];
  }
  return out;
}

function createOrdersSheet_(ss) {
  var sheet = ss.insertSheet('Orders');
  sheet.appendRow([
    'Timestamp','OrderID','Status','CustomerName','Phone','Address','City',
    'DeliveryZone','PaymentMethod','TrxID','Items','Subtotal','PromoCode',
    'Discount','DeliveryFee','TotalPayable','ProductCost','NetProfit','Note'
  ]);
  sheet.getRange('A1:S1').setFontWeight('bold').setBackground('#141D2B').setFontColor('#FFFFFF');
  sheet.setFrozenRows(1);
  return sheet;
}

function setupPriyoManSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  // 1. Inventory tab (Simple 1 row per Color + Size)
  var inv = ss.getSheetByName('Inventory') || ss.insertSheet('Inventory');
  if (inv.getLastRow() === 0) {
    inv.appendRow([
      'SKU','ProductName','Category','Subcategory','Color','ColorHex','Size',
      'Stock','BuyCost','SellPrice','ComparePrice','ImageURL','Fabric','GSM',
      'Silhouette','Featured','Badge','Active','Description'
    ]);
    inv.appendRow([
      'PM-HD-ESP-M','Signature Fleece Hoodie','Winter Collection','Heavyweight Hoodies',
      'Espresso Brown','#4A2E25','M',5,980,1650,1950,'','100% Cotton Brushed Fleece','380 GSM',
      'hoodie','TRUE','Bestseller','TRUE','Relaxed drop-shoulder silhouette with brushed fleece.'
    ]);
    inv.appendRow([
      'PM-HD-ESP-L','Signature Fleece Hoodie','Winter Collection','Heavyweight Hoodies',
      'Espresso Brown','#4A2E25','L',9,980,1650,1950,'','100% Cotton Brushed Fleece','380 GSM',
      'hoodie','TRUE','Bestseller','TRUE','Relaxed drop-shoulder silhouette with brushed fleece.'
    ]);
    inv.appendRow([
      'PM-HD-ESP-XL','Signature Fleece Hoodie','Winter Collection','Heavyweight Hoodies',
      'Espresso Brown','#4A2E25','XL',0,980,1650,1950,'','100% Cotton Brushed Fleece','380 GSM',
      'hoodie','TRUE','Bestseller','TRUE','Relaxed drop-shoulder silhouette with brushed fleece.'
    ]);
    inv.appendRow([
      'PM-DS-WHT-L','Core Drop Shoulder Tee','T-Shirts','Drop Shoulder',
      'Chalk White','#F1F3F5','L',18,340,690,850,'','100% Combed Single Jersey','220 GSM',
      'dropshoulder','TRUE','','TRUE','Everyday oversized tee with thick 1-inch collar rib.'
    ]);
    inv.getRange('A1:S1').setFontWeight('bold').setBackground('#141D2B').setFontColor('#FFFFFF');
    inv.setFrozenRows(1);

    // Easy Dropdowns for Size & Active columns
    var sizeRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['XS','S','M','L','XL','XXL','Free Size'], true).build();
    inv.getRange('G2:G500').setDataValidation(sizeRule);
    var boolRule = SpreadsheetApp.newDataValidation().requireValueInList(['TRUE','FALSE'], true).build();
    inv.getRange('P2:P500').setDataValidation(boolRule);
    inv.getRange('R2:R500').setDataValidation(boolRule);
  }

  // 2. Banners tab (Hero slider links)
  var banners = ss.getSheetByName('Banners') || ss.insertSheet('Banners');
  if (banners.getLastRow() === 0) {
    banners.appendRow([
      'SlideNo','ImageURL','MobileImageURL','Kicker','Title','Subtitle','ButtonText','TargetCategory','Active'
    ]);
    banners.appendRow([
      1,'','','Winter Collection · Made from Bangladesh','Wear Your Confidence.',
      'Heavyweight 380 GSM brushed fleece hoodies tailored for modern style.',
      'Shop Winter Collection','Winter Collection','TRUE'
    ]);
    banners.appendRow([
      2,'','','Everyday Essentials','Boxy Drop Shoulder Tees.',
      '220 GSM combed cotton with crisp ribbed collars.',
      'Explore T-Shirts','T-Shirts','TRUE'
    ]);
    banners.getRange('A1:I1').setFontWeight('bold').setBackground('#141D2B').setFontColor('#FFFFFF');
    banners.setFrozenRows(1);
  }

  // 3. PromoCodes tab
  var promos = ss.getSheetByName('PromoCodes') || ss.insertSheet('PromoCodes');
  if (promos.getLastRow() === 0) {
    promos.appendRow(['Code','Type','Value','MinOrder','Label','Active']);
    promos.appendRow(['PRIYO10','percent',10,0,'10% off your order','TRUE']);
    promos.appendRow(['WINTER200','fixed',200,1500,'200 BDT off orders over 1,500','TRUE']);
    promos.appendRow(['FREESHIP','freeship',0,1200,'Free delivery over 1,200','TRUE']);
    promos.getRange('A1:F1').setFontWeight('bold').setBackground('#141D2B').setFontColor('#FFFFFF');
    promos.setFrozenRows(1);
  }

  // 4. Orders tab
  if (!ss.getSheetByName('Orders')) {
    createOrdersSheet_(ss);
  }

  // 5. Expenses tab (Full Business Accounting!)
  var exp = ss.getSheetByName('Expenses') || ss.insertSheet('Expenses');
  if (exp.getLastRow() === 0) {
    exp.appendRow(['Date','Category','Description','Amount']);
    exp.appendRow([new Date(),'Facebook Ads','Winter Hoodie Boost (Example)',500]);
    exp.appendRow([new Date(),'Packaging','Poly bags & tags (Example)',350]);
    exp.getRange('A1:D1').setFontWeight('bold').setBackground('#141D2B').setFontColor('#FFFFFF');
    exp.setFrozenRows(1);
  }

  // 6. Settings tab
  var settings = ss.getSheetByName('Settings') || ss.insertSheet('Settings');
  if (settings.getLastRow() === 0) {
    settings.appendRow(['Key','Value']);
    settings.appendRow(['brandName','PriyoMan']);
    settings.appendRow(['tagline','Wear Your Confidence']);
    settings.appendRow(['whatsapp','8801604340801']);
    settings.appendRow(['phoneDisplay','+880 1604-340801']);
    settings.appendRow(['email','priyomanfashionbrand21@gmail.com']);
    settings.appendRow(['address','Rahim Mansion, Ground Floor, Ideal School Road, Bhairab Bazar, Bangladesh']);
    settings.appendRow(['insideBhairabFee',30]);
    settings.appendRow(['outsideBhairabFee',130]);
    settings.appendRow(['freeShipThreshold',2500]);
    settings.appendRow(['bkashNumber','01604340801']);
    settings.appendRow(['nagadNumber','01604340801']);
    settings.appendRow(['announcement','Winter Hoodie Drop · Inside Bhairab ৳30 · Outside ৳130 · Free delivery over ৳2,500']);
    settings.getRange('A1:B1').setFontWeight('bold').setBackground('#141D2B').setFontColor('#FFFFFF');
    settings.setFrozenRows(1);
  }

  // 7. Automatic Business Hisab Dashboard tab
  var dash = ss.getSheetByName('Dashboard') || ss.insertSheet('Dashboard', 0);
  dash.clear();
  dash.getRange('A1:C1').merge().setValue('PRIYOMAN — BUSINESS HISAB & PROFIT DASHBOARD')
    .setFontWeight('bold').setFontSize(13).setBackground('#141D2B').setFontColor('#FFFFFF');
  dash.getRange('A3:B3').setValues([['Metric', 'Amount / Count']])
    .setFontWeight('bold').setBackground('#F98636').setFontColor('#0E1520');

  dash.getRange('A4:B13').setValues([
    ['Total Orders Received', '=COUNTA(Orders!B2:B)'],
    ['Pending Orders', '=COUNTIF(Orders!C2:C,"Pending")'],
    ['Total Sales Revenue (BDT)', '=SUM(Orders!L2:L)-SUM(Orders!N2:N)'],
    ['Total Product Cost (COGS)', '=SUM(Orders!Q2:Q)'],
    ['Gross Profit (Orders)', '=SUM(Orders!R2:R)'],
    ['Total Business Expenses', '=SUM(Expenses!D2:D)'],
    ['NET PROFIT (After Expenses)', '=B8-B9'],
    ['Total Stock Units Left', '=SUM(Inventory!H2:H)'],
    ['Stock Value (Buy Cost)', '=SUMPRODUCT(Inventory!H2:H, Inventory!I2:I)'],
    ['Low Stock Variants (<= 3)', '=COUNTIFS(Inventory!H2:H,"<=3",Inventory!R2:R,"TRUE")']
  ]);
  dash.getRange('B6:B10').setNumberFormat('#,##0');
  dash.getRange('B12').setNumberFormat('#,##0');
  dash.getRange('A10:B10').setFontWeight('bold').setBackground('#FFF4EC');
  dash.setColumnWidth(1, 260);
  dash.setColumnWidth(2, 160);
}
`;
