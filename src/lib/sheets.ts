import { STORE_CONFIG, LOCAL_STORAGE_KEYS } from '../config';
import {
  DEFAULT_BANNERS,
  DEFAULT_INVENTORY_ROWS,
  DEFAULT_OFFERS,
  DEFAULT_PROMO_CODES,
} from '../data/defaultCatalog';
import {
  CartItem,
  CategoryNode,
  DeliveryZone,
  GarmentSilhouette,
  HeroBanner,
  InventoryRow,
  OfferCard,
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
  'sky blue': '#6DAEDB',
  'steel blue': '#4A627A',
  'royal blue': '#2247A8',
  orange: '#F98636',
  tangerine: '#F98636',
  ember: '#D96B27',
  'burnt ember': '#D96B27',
  rust: '#B34D2A',
  brown: '#4A2E25',
  coffee: '#5C3D2E',
  chocolate: '#3E2723',
  espresso: '#4A2E25',
  'espresso brown': '#4A2E25',
  maroon: '#642330',
  oxblood: '#642330',
  'oxblood maroon': '#642330',
  green: '#1E3D34',
  'bottle green': '#133A2E',
  'forest green': '#1E3D34',
  'mint green': '#74C69D',
  mint: '#74C69D',
  teal: '#1B6B73',
  olive: '#344034',
  'deep olive': '#344034',
  'army green': '#4B5320',
  grey: '#7C8590',
  gray: '#7C8590',
  ash: '#98A0A8',
  'ash grey': '#8A9199',
  'ash gray': '#8A9199',
  charcoal: '#2A2F36',
  sand: '#C9B9A6',
  sandstone: '#C9B9A6',
  red: '#9B2226',
  pink: '#E5989B',
  purple: '#5A3D6B',
  lavender: '#B8A9C9',
  mustard: '#C99700',
  yellow: '#E6B800',
  beige: '#D7CBB8',
  cream: '#EDE6D6',
  khaki: '#8F8166',
};

function resolveColorHex(colorName: string, providedHex?: string): string {
  const clean = (providedHex || '').trim();
  if (/^#[0-9A-Fa-f]{6}$/.test(clean) || /^#[0-9A-Fa-f]{3}$/.test(clean)) return clean;
  const key = colorName.toLowerCase().trim();
  if (COLOR_HEX_MAP[key]) return COLOR_HEX_MAP[key];
  // Partial keyword match so custom names like "Dark Navy" or "Light Grey" still get a sensible swatch
  for (const [k, v] of Object.entries(COLOR_HEX_MAP)) {
    if (key.includes(k)) return v;
  }
  return '#192334';
}

function inferSilhouette(
  raw: string | undefined,
  name: string,
  category: string,
  sub: string
): GarmentSilhouette {
  const clean = (raw || '').toLowerCase().trim() as GarmentSilhouette;
  if (VALID_SILHOUETTES.includes(clean)) return clean;
  const hay = `${name} ${category} ${sub}`.toLowerCase();
  if (hay.includes('hoodie')) return 'hoodie';
  if (hay.includes('sweatshirt') || hay.includes('crew')) return 'sweatshirt';
  if (hay.includes('polo')) return 'polo';
  if (hay.includes('jacket') || hay.includes('overshirt') || hay.includes('coat')) return 'jacket';
  if (hay.includes('jogger') || hay.includes('pant') || hay.includes('cargo') || hay.includes('trouser')) {
    return 'jogger';
  }
  if (hay.includes('cap') || hay.includes('hat')) return 'cap';
  if (hay.includes('tote') || hay.includes('bag')) return 'tote';
  return 'dropshoulder';
}

function toBool(value: unknown, fallback = true): boolean {
  if (value === undefined || value === null || String(value).trim() === '') return fallback;
  if (typeof value === 'boolean') return value;
  const s = String(value).toLowerCase().trim();
  if (s === 'false' || s === 'no' || s === '0' || s === 'off' || s === 'hidden' || s === 'না') {
    return false;
  }
  return s === 'true' || s === 'yes' || s === '1' || s === 'active' || s === 'on' || s === 'হ্যাঁ';
}

/**
 * Strips Bangla explanations inside brackets from Sheet headers so BOTH
 * "ProductName (প্রোডাক্টের নাম)" and legacy "ProductName" resolve cleanly!
 */
function canonicalKey(rawKey: string): string {
  return rawKey
    .replace(/\([^)]*\)/g, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toLowerCase();
}

function normalizeRowKeys(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    const ck = canonicalKey(k);
    if (ck && !(ck in out)) out[ck] = v;
  }
  return out;
}

function pickField(norm: Record<string, unknown>, ...keys: string[]): unknown {
  for (const k of keys) {
    const ck = canonicalKey(k);
    if (norm[ck] !== undefined && norm[ck] !== null && String(norm[ck]).trim() !== '') {
      return norm[ck];
    }
  }
  return undefined;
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
  // GitHub blob link auto-conversion to fast jsDelivr CDN URL
  const ghMatch = trimmed.match(/^https:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/([^/]+)\/(.+)$/);
  if (ghMatch) {
    return `https://cdn.jsdelivr.net/gh/${ghMatch[1]}/${ghMatch[2]}@${ghMatch[3]}/${ghMatch[4]}`;
  }
  return trimmed;
}

function slugifyId(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'item'
  );
}

function makeAutoSku(productName: string, color: string, size: string, fallbackIdx: number): string {
  const pPart = slugifyId(productName).replace(/-/g, '').slice(0, 6).toUpperCase() || 'ITEM';
  const cPart = slugifyId(color).replace(/-/g, '').slice(0, 3).toUpperCase() || 'CLR';
  const sPart = size.replace(/\s+/g, '').toUpperCase().slice(0, 4) || String(fallbackIdx + 1);
  return `PM-${pPart}-${cPart}-${sPart}`;
}

/**
 * Supports BOTH:
 *  1) EASY 1-Row-Per-Color format (columns S, M, L, XL, XXL, FreeSize) -> 3 colors = just 3 lines!
 *  2) Legacy 1-Row-Per-Size format (columns Size, Stock)
 */
function normalizeInventoryRowToVariants(rawRow: Record<string, unknown>, idx: number): InventoryRow[] {
  const n = normalizeRowKeys(rawRow);
  const productName = String(pickField(n, 'productName', 'name', 'title') ?? '').trim();
  if (!productName) return [];

  const active = toBool(pickField(n, 'active', 'show'), true);
  if (!active) return [];

  const category = String(pickField(n, 'category') ?? 'New Arrivals').trim();
  const subcategory = String(pickField(n, 'subcategory', 'sub') ?? 'Essentials').trim();
  const color = String(pickField(n, 'color', 'colour') ?? 'Midnight Navy').trim();
  const colorHex = resolveColorHex(color, String(pickField(n, 'colorHex', 'hex') ?? ''));
  const sellPrice = Number(pickField(n, 'sellPrice', 'price') ?? 0);
  if (!Number.isFinite(sellPrice) || sellPrice <= 0) return [];

  const compareRaw = Number(pickField(n, 'comparePrice', 'compareAtPrice', 'oldPrice') ?? 0);
  const buyCost = Number(pickField(n, 'buyCost', 'cost') ?? 0) || 0;
  const baseSku = String(pickField(n, 'sku') ?? '').trim();
  const imageUrl = normalizeDirectImageUrl(String(pickField(n, 'imageUrl', 'image', 'photo') ?? ''));
  const fabric = String(pickField(n, 'fabric') ?? '100% Premium Cotton').trim();
  const gsm = String(pickField(n, 'gsm') ?? '').trim() || undefined;
  const description = String(
    pickField(n, 'description', 'details') ??
      'Crafted for confidence with breathable premium fabric and tailored modern fit.'
  ).trim();
  const featured = toBool(pickField(n, 'featured'), false);
  const badge = String(pickField(n, 'badge', 'tag') ?? '').trim() || undefined;
  const silhouette = inferSilhouette(
    String(pickField(n, 'silhouette', 'design') ?? ''),
    productName,
    category,
    subcategory
  );

  // Detect NEW easy 1-row-per-color format by checking size columns
  const matrixCols: Array<{ key: string; label: string }> = [
    { key: 'xs', label: 'XS' },
    { key: 's', label: 'S' },
    { key: 'm', label: 'M' },
    { key: 'l', label: 'L' },
    { key: 'xl', label: 'XL' },
    { key: 'xxl', label: 'XXL' },
    { key: 'freesize', label: 'Free Size' },
  ];

  const hasMatrixColumns = matrixCols.some((c) => Object.prototype.hasOwnProperty.call(n, c.key));

  if (hasMatrixColumns) {
    const variants: InventoryRow[] = [];
    let anyPopulated = false;
    for (const col of matrixCols) {
      if (!Object.prototype.hasOwnProperty.call(n, col.key)) continue;
      const cellVal = n[col.key];
      const cellStr = String(cellVal ?? '').trim();
      if (cellStr === '') continue; // Blank cell means this product doesn't come in this size!
      const stockNum = Number(cellStr);
      if (!Number.isFinite(stockNum)) continue;
      anyPopulated = true;
      const stock = Math.max(0, Math.floor(stockNum));
      const sku = baseSku
        ? `${baseSku}-${col.label.replace(/\s+/g, '').toUpperCase()}`
        : makeAutoSku(productName, color, col.label, idx);

      variants.push({
        sku,
        productName,
        category,
        subcategory,
        color,
        colorHex,
        size: col.label,
        stock,
        buyCost,
        sellPrice,
        comparePrice: compareRaw > sellPrice ? compareRaw : undefined,
        imageUrl,
        fabric,
        gsm,
        description,
        featured,
        badge,
        active,
        silhouette,
      });
    }

    // If user created a row in matrix format but left all size cells blank, show 0 stock placeholder for Free Size
    if (!anyPopulated && variants.length === 0) {
      variants.push({
        sku: baseSku || makeAutoSku(productName, color, 'L', idx),
        productName,
        category,
        subcategory,
        color,
        colorHex,
        size: 'L',
        stock: 0,
        buyCost,
        sellPrice,
        comparePrice: compareRaw > sellPrice ? compareRaw : undefined,
        imageUrl,
        fabric,
        gsm,
        description,
        featured,
        badge,
        active,
        silhouette,
      });
    }
    return variants;
  }

  // Fallback: Legacy 1-row-per-size format (Size + Stock columns)
  const size = String(pickField(n, 'size') ?? 'L').trim();
  const stockRaw = Number(pickField(n, 'stock', 'qty') ?? 0);
  const stock = Number.isFinite(stockRaw) ? Math.max(0, Math.floor(stockRaw)) : 0;

  return [
    {
      sku: baseSku || makeAutoSku(productName, color, size, idx),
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
      imageUrl,
      fabric,
      gsm,
      description,
      featured,
      badge,
      active,
      silhouette,
    },
  ];
}

/**
 * Groups Inventory variants into clean Product cards with per-color & per-size live stock!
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

function normalizeBanner(rawRow: Record<string, unknown>, idx: number): HeroBanner | null {
  const n = normalizeRowKeys(rawRow);
  const title = String(pickField(n, 'title') ?? '').trim();
  const imageUrl = normalizeDirectImageUrl(String(pickField(n, 'imageUrl', 'image') ?? ''));
  if (!title && !imageUrl) return null;
  const active = toBool(pickField(n, 'active'), true);
  if (!active) return null;

  return {
    id: String(pickField(n, 'slideNo', 'id') ?? `banner-${idx + 1}`),
    imageUrl,
    mobileImageUrl: normalizeDirectImageUrl(String(pickField(n, 'mobileImageUrl', 'mobileImage') ?? '')),
    kicker: String(pickField(n, 'kicker') ?? '').trim() || undefined,
    title: title || 'New PriyoMan Drop',
    subtitle: String(pickField(n, 'subtitle') ?? '').trim(),
    buttonText: String(pickField(n, 'buttonText') ?? 'Shop Collection').trim(),
    targetCategory: String(pickField(n, 'targetCategory') ?? 'All').trim() || 'All',
    targetUrl: String(pickField(n, 'targetUrl') ?? '').trim() || undefined,
    accentHex: resolveColorHex('', String(pickField(n, 'accentHex') ?? '#F98636')),
    active,
  };
}

function normalizeDateString(val: unknown): string | undefined {
  if (val === undefined || val === null || String(val).trim() === '') return undefined;
  const s = String(val).trim();
  // Match ISO or YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const ms = Date.parse(s);
  if (Number.isFinite(ms)) {
    const d = new Date(ms);
    return d.toISOString().slice(0, 10);
  }
  return undefined;
}

function normalizeOffer(rawRow: Record<string, unknown>, idx: number): OfferCard | null {
  const n = normalizeRowKeys(rawRow);
  const title = String(pickField(n, 'title') ?? '').trim();
  const imageUrl = normalizeDirectImageUrl(String(pickField(n, 'imageUrl', 'image') ?? ''));
  if (!title && !imageUrl) return null;

  const active = toBool(pickField(n, 'active'), false);
  const rawAccent = String(pickField(n, 'accentColor', 'theme') ?? 'orange').toLowerCase().trim();
  const accentColor: OfferCard['accentColor'] =
    rawAccent === 'navy' || rawAccent === 'crimson' || rawAccent === 'emerald' ? rawAccent : 'orange';

  return {
    id: `offer-${idx + 1}-${slugifyId(title || 'card').slice(0, 12)}`,
    title: title || 'Limited Flash Sale',
    badge: String(pickField(n, 'badge', 'tag') ?? '').trim() || undefined,
    subtitle: String(pickField(n, 'subtitle') ?? '').trim(),
    discountText: String(pickField(n, 'discountText', 'discount') ?? '').trim() || undefined,
    imageUrl,
    buttonText: String(pickField(n, 'buttonText') ?? 'Shop Offer').trim(),
    targetCategory: String(pickField(n, 'targetCategory') ?? 'All').trim() || 'All',
    endDate: normalizeDateString(pickField(n, 'endDate', 'expiry')),
    accentColor,
    active,
  };
}

function normalizePromo(rawRow: Record<string, unknown>): PromoCode | null {
  const n = normalizeRowKeys(rawRow);
  const code = String(pickField(n, 'code') ?? '').trim().toUpperCase();
  if (!code) return null;
  const rawType = String(pickField(n, 'type') ?? 'percent').toLowerCase().trim();
  const type: PromoCode['type'] =
    rawType === 'fixed' || rawType === 'flat'
      ? 'fixed'
      : rawType === 'freeship' || rawType === 'free_shipping' || rawType === 'freeshipping'
        ? 'freeship'
        : 'percent';

  return {
    code,
    type,
    value: Math.max(0, Number(pickField(n, 'value') ?? 0) || 0),
    maxDiscount: Math.max(0, Number(pickField(n, 'maxDiscount', 'maxCap') ?? 0) || 0),
    minOrder: Math.max(0, Number(pickField(n, 'minOrder') ?? 0) || 0),
    minQty: Math.max(0, Math.floor(Number(pickField(n, 'minQty', 'minItems') ?? 0) || 0)),
    targetCategory: String(pickField(n, 'targetCategory', 'category') ?? 'All').trim() || 'All',
    startDate: normalizeDateString(pickField(n, 'startDate')),
    endDate: normalizeDateString(pickField(n, 'endDate', 'expiry')),
    label: String(pickField(n, 'label') ?? 'Discount applied').trim(),
    showOnSite: toBool(pickField(n, 'showOnSite', 'show'), false),
    active: toBool(pickField(n, 'active'), true),
  };
}

export function getDefaultStorePayload(): StoreDataPayload {
  return {
    inventoryRows: DEFAULT_INVENTORY_ROWS,
    products: groupInventoryIntoProducts(DEFAULT_INVENTORY_ROWS),
    banners: DEFAULT_BANNERS,
    offers: DEFAULT_OFFERS,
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
        banners:
          Array.isArray(parsed.banners) && parsed.banners.length > 0 ? parsed.banners : DEFAULT_BANNERS,
        offers: Array.isArray(parsed.offers) ? parsed.offers : [],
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
    throw new Error(
      `Sheet connection failed (HTTP ${res.status}). Check Web App access is set to "Anyone".`
    );
  }

  const json = await res.json();
  const rawInventory: Record<string, unknown>[] = Array.isArray(json.inventory)
    ? json.inventory
    : Array.isArray(json.products)
      ? json.products
      : Array.isArray(json)
        ? json
        : [];

  const inventoryRows = rawInventory.flatMap((row, idx) => normalizeInventoryRowToVariants(row, idx));

  if (inventoryRows.length === 0) {
    throw new Error(
      'No active rows found in your "Inventory" tab. Check ProductName, SellPrice, and Active=TRUE.'
    );
  }

  const products = groupInventoryIntoProducts(inventoryRows);

  const rawBanners: Record<string, unknown>[] = Array.isArray(json.banners) ? json.banners : [];
  const banners = rawBanners
    .map((row, idx) => normalizeBanner(row, idx))
    .filter((b): b is HeroBanner => b !== null);

  const rawOffers: Record<string, unknown>[] = Array.isArray(json.offers) ? json.offers : [];
  const offers = rawOffers
    .map((row, idx) => normalizeOffer(row, idx))
    .filter((o): o is OfferCard => o !== null);

  const rawPromos: Record<string, unknown>[] = Array.isArray(json.promoCodes ?? json.promos)
    ? (json.promoCodes ?? json.promos)
    : [];
  const promoCodes = rawPromos
    .map((row) => normalizePromo(row))
    .filter((p): p is PromoCode => p !== null);

  const rawSettings =
    json.settings && typeof json.settings === 'object'
      ? normalizeRowKeys(json.settings as Record<string, unknown>)
      : null;

  const settings: StoreRemoteSettings | undefined = rawSettings
    ? {
        brandName: (pickField(rawSettings, 'brandName') as string) || undefined,
        tagline: (pickField(rawSettings, 'tagline') as string) || undefined,
        tickerItems: (pickField(rawSettings, 'tickerItems', 'marqueeText', 'ticker') as string) || undefined,
        aboutTitle: (pickField(rawSettings, 'aboutTitle') as string) || undefined,
        aboutText: (pickField(rawSettings, 'aboutText', 'aboutDescription') as string) || undefined,
        whatsapp: pickField(rawSettings, 'whatsapp')
          ? String(pickField(rawSettings, 'whatsapp'))
          : undefined,
        phoneDisplay: (pickField(rawSettings, 'phoneDisplay') as string) || undefined,
        email: (pickField(rawSettings, 'email') as string) || undefined,
        address: (pickField(rawSettings, 'address') as string) || undefined,
        insideBhairabFee:
          Number(pickField(rawSettings, 'insideBhairabFee', 'insideDhakaFee')) || undefined,
        outsideBhairabFee:
          Number(pickField(rawSettings, 'outsideBhairabFee', 'outsideDhakaFee')) || undefined,
        freeShipThreshold: Number(pickField(rawSettings, 'freeShipThreshold')) || undefined,
        showDiscountBox:
          pickField(rawSettings, 'showDiscountBox') !== undefined
            ? toBool(pickField(rawSettings, 'showDiscountBox'), true)
            : true,
        announcement: (pickField(rawSettings, 'announcement') as string) || undefined,
        bkashNumber: pickField(rawSettings, 'bkashNumber')
          ? String(pickField(rawSettings, 'bkashNumber'))
          : undefined,
        nagadNumber: pickField(rawSettings, 'nagadNumber')
          ? String(pickField(rawSettings, 'nagadNumber'))
          : undefined,
        facebookUrl: (pickField(rawSettings, 'facebookUrl', 'facebook') as string) || undefined,
        instagramUrl: (pickField(rawSettings, 'instagramUrl', 'instagram') as string) || undefined,
        tiktokUrl: (pickField(rawSettings, 'tiktokUrl', 'tiktok') as string) || undefined,
        youtubeUrl: (pickField(rawSettings, 'youtubeUrl', 'youtube') as string) || undefined,
        footerText: (pickField(rawSettings, 'footerText') as string) || undefined,
        copyrightText: (pickField(rawSettings, 'copyrightText', 'copyright') as string) || undefined,
      }
    : undefined;

  const payload: StoreDataPayload = {
    inventoryRows,
    products,
    banners: banners.length > 0 ? banners : DEFAULT_BANNERS,
    offers,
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

/**
 * Strong, airtight discount validation supporting:
 * - Active flag
 * - StartDate & EndDate window (Bangladesh timezone +06:00)
 * - TargetCategory restriction (or 'All')
 * - MinOrder (on eligible subtotal)
 * - MinQty (on eligible item count)
 * - Percent with MaxDiscount cap, Fixed capped at eligible subtotal, and Free Delivery
 */
export function evaluateDiscountCode(
  promo: PromoCode,
  items: CartItem[],
  subtotal: number
): { valid: boolean; reason?: string; eligibleSubtotal: number; eligibleQty: number } {
  if (!promo.active) {
    return { valid: false, reason: 'This code is currently inactive.', eligibleSubtotal: 0, eligibleQty: 0 };
  }

  const nowMs = Date.now();
  if (promo.startDate) {
    const startMs = Date.parse(`${promo.startDate}T00:00:00+06:00`);
    if (Number.isFinite(startMs) && nowMs < startMs) {
      return { valid: false, reason: 'This offer has not started yet.', eligibleSubtotal: 0, eligibleQty: 0 };
    }
  }
  if (promo.endDate) {
    const endMs = Date.parse(`${promo.endDate}T23:59:59+06:00`);
    if (Number.isFinite(endMs) && nowMs > endMs) {
      return { valid: false, reason: 'This code has expired.', eligibleSubtotal: 0, eligibleQty: 0 };
    }
  }

  const targetCat = (promo.targetCategory || 'All').trim().toLowerCase();
  const isAll = !targetCat || targetCat === 'all';
  const eligibleItems = isAll
    ? items
    : items.filter((i) => i.category.trim().toLowerCase() === targetCat);

  const eligibleSubtotal = isAll
    ? subtotal
    : eligibleItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const eligibleQty = eligibleItems.reduce((sum, i) => sum + i.quantity, 0);

  if (!isAll && eligibleItems.length === 0) {
    return {
      valid: false,
      reason: `Valid only for ${promo.targetCategory} items.`,
      eligibleSubtotal: 0,
      eligibleQty: 0,
    };
  }

  if (promo.minQty && promo.minQty > 0 && eligibleQty < promo.minQty) {
    return {
      valid: false,
      reason: `Add at least ${promo.minQty} eligible item(s) to use this code.`,
      eligibleSubtotal,
      eligibleQty,
    };
  }

  if (promo.minOrder > 0 && eligibleSubtotal < promo.minOrder) {
    return {
      valid: false,
      reason: `Minimum ${formatBDT(promo.minOrder)} order required.`,
      eligibleSubtotal,
      eligibleQty,
    };
  }

  return { valid: true, eligibleSubtotal, eligibleQty };
}

export function calculateTotals(
  subtotal: number,
  deliveryZone: DeliveryZone,
  promo: PromoCode | null,
  fees?: { inside?: number; outside?: number; freeThreshold?: number },
  items: CartItem[] = []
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

  if (!promo || subtotal <= 0) {
    return {
      discount: 0,
      deliveryFee: subtotal > 0 ? baseDelivery : 0,
      total: subtotal + (subtotal > 0 ? baseDelivery : 0),
      freeShippingApplied: subtotal >= freeThreshold && subtotal > 0,
      discountInvalidReason: undefined as string | undefined,
    };
  }

  const check = evaluateDiscountCode(promo, items, subtotal);
  if (!check.valid) {
    return {
      discount: 0,
      deliveryFee: baseDelivery,
      total: subtotal + baseDelivery,
      freeShippingApplied: subtotal >= freeThreshold,
      discountInvalidReason: check.reason,
    };
  }

  let discount = 0;
  let deliveryFee = baseDelivery;
  let freeShippingApplied = subtotal >= freeThreshold;

  if (promo.type === 'percent') {
    const pct = Math.max(0, Math.min(promo.value, 95));
    const raw = Math.round((check.eligibleSubtotal * pct) / 100);
    const capped = promo.maxDiscount && promo.maxDiscount > 0 ? Math.min(raw, promo.maxDiscount) : raw;
    discount = Math.min(check.eligibleSubtotal, capped);
  } else if (promo.type === 'fixed') {
    discount = Math.min(check.eligibleSubtotal, Math.max(0, Math.round(promo.value)));
  } else if (promo.type === 'freeship') {
    deliveryFee = 0;
    freeShippingApplied = true;
  }

  const total = Math.max(0, subtotal - discount) + deliveryFee;
  return {
    discount,
    deliveryFee,
    total,
    freeShippingApplied,
    discountInvalidReason: undefined as string | undefined,
  };
}

export async function submitOrderToSheet(
  order: OrderSubmission
): Promise<{ sent: boolean; message: string }> {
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

/**
 * Generates the NEW SUPER-EASY 1-Row-Per-Color Inventory CSV template with Bangla bracket explanations!
 * Example: 3 colors of a Drop Shoulder T-shirt = only 3 rows!
 */
export function generateInventoryCSV(): string {
  const header = [
    'ProductName (প্রোডাক্টের নাম)',
    'Category (ক্যাটাগরি - অটো বাটন হবে)',
    'Subcategory (সাব-ক্যাটাগরি)',
    'Color (রঙের নাম)',
    'ColorHex (কালার কোড #000000)',
    'S (স্টক)',
    'M (স্টক)',
    'L (স্টক)',
    'XL (স্টক)',
    'XXL (স্টক)',
    'FreeSize (স্টক)',
    'BuyCost (কেনা দাম - হিসাবের জন্য)',
    'SellPrice (বিক্রি দাম)',
    'ComparePrice (আগের দাম - কাটা দাগ)',
    'ImageURL (ছবির লিংক)',
    'Fabric (কাপড়ের নাম)',
    'GSM (কাপড়ের পুরুত্ব)',
    'Silhouette (ছবি না থাকলে ডিজাইন)',
    'Featured (আগে দেখাবে?)',
    'Badge (ছবির ওপরের ট্যাগ)',
    'Active (ওয়েবসাইটে দেখাবে?)',
    'Description (প্রোডাক্টের বিবরণ)',
    'SKU (খালি রাখলে অটো হবে)',
  ].join(',');

  // Collapse DEFAULT_INVENTORY_ROWS into 1 row per Product + Color
  const map = new Map<string, { meta: InventoryRow; stocks: Record<string, number> }>();
  for (const r of DEFAULT_INVENTORY_ROWS) {
    const key = `${r.productName}__${r.category}__${r.color}`;
    if (!map.has(key)) {
      map.set(key, { meta: r, stocks: {} });
    }
    map.get(key)!.stocks[r.size.toUpperCase()] = r.stock;
  }

  const rows = Array.from(map.values()).map(({ meta, stocks }) =>
    [
      meta.productName,
      meta.category,
      meta.subcategory,
      meta.color,
      meta.colorHex,
      stocks['S'] ?? '',
      stocks['M'] ?? '',
      stocks['L'] ?? '',
      stocks['XL'] ?? '',
      stocks['XXL'] ?? '',
      stocks['FREE SIZE'] ?? '',
      meta.buyCost,
      meta.sellPrice,
      meta.comparePrice ?? '',
      meta.imageUrl ?? '',
      meta.fabric,
      meta.gsm ?? '',
      meta.silhouette,
      meta.featured ? 'TRUE' : 'FALSE',
      meta.badge ?? '',
      meta.active ? 'TRUE' : 'FALSE',
      meta.description,
      '',
    ]
      .map(csvEsc)
      .join(',')
  );

  return [header, ...rows].join('\n');
}

export function generateBannersCSV(): string {
  const header = [
    'SlideNo (স্লাইড নং)',
    'ImageURL (ডেস্কটপ ব্যানার লিংক)',
    'MobileImageURL (মোবাইল ব্যানার লিংক)',
    'Kicker (ছোট লেখা)',
    'Title (বড় শিরোনাম)',
    'Subtitle (বিস্তারিত লেখা)',
    'ButtonText (বাটনের লেখা)',
    'TargetCategory (কোন ক্যাটাগরি খুলবে)',
    'Active (দেখাবে?)',
  ].join(',');

  const rows = DEFAULT_BANNERS.map((b, i) =>
    [
      i + 1,
      b.imageUrl ?? '',
      b.mobileImageUrl ?? '',
      b.kicker ?? '',
      b.title,
      b.subtitle,
      b.buttonText,
      b.targetCategory ?? 'All',
      'TRUE',
    ]
      .map(csvEsc)
      .join(',')
  );
  return [header, ...rows].join('\n');
}

export function generateOffersCSV(): string {
  const header = [
    'Active (দেখাবে? হ্যাঁ/না)',
    'Title (অফারের নাম)',
    'Badge (ছোট ট্যাগ)',
    'DiscountText (ছাড়ের লেখা)',
    'Subtitle (বিস্তারিত লেখা)',
    'ImageURL (অফার ছবির লিংক)',
    'ButtonText (বাটনের লেখা)',
    'TargetCategory (কোন ক্যাটাগরি খুলবে)',
    'EndDate (শেষ তারিখ YYYY-MM-DD)',
    'AccentColor (রঙের থিম)',
  ].join(',');

  const rows = DEFAULT_OFFERS.map((o) =>
    [
      o.active ? 'TRUE' : 'FALSE',
      o.title,
      o.badge ?? 'FLASH SALE',
      o.discountText ?? '',
      o.subtitle,
      o.imageUrl ?? '',
      o.buttonText,
      o.targetCategory ?? 'All',
      o.endDate ?? '',
      o.accentColor ?? 'orange',
    ]
      .map(csvEsc)
      .join(',')
  );
  return [header, ...rows].join('\n');
}

export function generatePromosCSV(): string {
  const header = [
    'Code (ডিসকাউন্ট কোড)',
    'Type (ধরন: percent/fixed/freeship)',
    'Value (ছাড়ের মান)',
    'MaxDiscount (সর্বোচ্চ ছাড় টাকা)',
    'MinOrder (সর্বনিম্ন অর্ডার টাকা)',
    'MinQty (সর্বনিম্ন পিস সংখ্যা)',
    'TargetCategory (কোন ক্যাটাগরিতে)',
    'StartDate (শুরু তারিখ)',
    'EndDate (শেষ তারিখ)',
    'Label (অফারের বিবরণ)',
    'ShowOnSite (কার্টে দেখাবে?)',
    'Active (চালু আছে?)',
  ].join(',');

  const rows = DEFAULT_PROMO_CODES.map((c) =>
    [
      c.code,
      c.type,
      c.value,
      c.maxDiscount ?? 0,
      c.minOrder,
      c.minQty ?? 1,
      c.targetCategory ?? 'All',
      c.startDate ?? '',
      c.endDate ?? '',
      c.label,
      c.showOnSite ? 'TRUE' : 'FALSE',
      c.active ? 'TRUE' : 'FALSE',
    ]
      .map(csvEsc)
      .join(',')
  );
  return [header, ...rows].join('\n');
}

export const APPS_SCRIPT_CODE = `/**
 * PriyoMan — Super-Easy Google Sheets ERP & Storefront Backend (Apps Script v3)
 * ---------------------------------------------------------------------------
 * Tabs auto-created by setupPriyoManSheet():
 *   1. Dashboard   -> Automatic Sales, Cost, Expenses, Net Profit & Stock Value!
 *   2. Inventory   -> SUPER EASY 1 row per Color (S, M, L, XL, XXL, FreeSize columns!)
 *                     3 colors of a T-shirt = just 3 rows! (Bangla hints + Dropdowns!)
 *   3. Offers      -> Animated Flash Sale / Offer photocards + countdown timer!
 *   4. Banners     -> Superfast Hero Banner slider links & headlines
 *   5. PromoCodes  -> Strong Discount engine (percent + MaxCap, fixed, freeship, ShowOnSite toggle)
 *   6. Orders      -> Website orders + automatic stock deduction + Profit calculation
 *   7. Expenses    -> Daily business costs (Ads, Rent, Packaging, Courier)
 *   8. Settings    -> Store contact, WhatsApp, bKash/Nagad, Delivery fees & showDiscountBox
 *
 * SETUP IN 3 MINUTES (ZERO CODING):
 * 1. Open your Google Sheet -> Extensions -> Apps Script.
 * 2. Replace old code with this whole script -> Save.
 * 3. Select "setupPriyoManSheet" in the top bar -> Run (allow permission once).
 * 4. Deploy -> Manage deployments -> Edit (or New deployment) -> Web app:
 *      Execute as: Me
 *      Who has access: Anyone
 * 5. Copy the Web App URL -> paste into website "Sheet Setup" OR src/config.ts
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('PriyoMan Business')
    .addItem('Setup / Repair All Tabs', 'setupPriyoManSheet')
    .addItem('Re-apply Dropdowns & Column Widths', 'applyEasyDropdowns_')
    .addToUi();
}

function cleanHeaderKey_(raw) {
  return String(raw || '').replace(/\\([^)]*\\)/g, '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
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
  if (action === 'all' || action === 'offers') {
    out.offers = readObjects_(ss.getSheetByName('Offers'));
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

      // Smart Stock Deduction: supports BOTH new 1-Row-Per-Color (S/M/L/XL/XXL/FreeSize)
      // AND legacy 1-Row-Per-Size (Size + Stock) sheets!
      if (invSheet && o.items && o.items.length > 0) {
        var data = invSheet.getDataRange().getValues();
        var keys = data[0].map(cleanHeaderKey_);
        var nameCol = keys.indexOf('productname');
        var colorCol = keys.indexOf('color');
        var skuCol = keys.indexOf('sku');
        var legacySizeCol = keys.indexOf('size');
        var legacyStockCol = keys.indexOf('stock');

        var sizeMap = {
          'S': keys.indexOf('s'),
          'M': keys.indexOf('m'),
          'L': keys.indexOf('l'),
          'XL': keys.indexOf('xl'),
          'XXL': keys.indexOf('xxl'),
          'FREE SIZE': keys.indexOf('freesize')
        };
        var isMatrix = sizeMap['M'] !== -1 || sizeMap['L'] !== -1;

        o.items.forEach(function(item) {
          var itemSizeKey = String(item.size || '').trim().toUpperCase();
          var targetCol = isMatrix ? sizeMap[itemSizeKey] : -1;

          for (var r = 1; r < data.length; r++) {
            var rowName = nameCol !== -1 ? String(data[r][nameCol]).trim().toLowerCase() : '';
            var rowColor = colorCol !== -1 ? String(data[r][colorCol]).trim().toLowerCase() : '';
            var matchProductColor =
              rowName === String(item.name || '').trim().toLowerCase() &&
              rowColor === String(item.color || '').trim().toLowerCase();

            if (isMatrix && targetCol !== -1 && matchProductColor) {
              var cur = Number(data[r][targetCol]) || 0;
              var next = Math.max(0, cur - Number(item.quantity || 1));
              invSheet.getRange(r + 1, targetCol + 1).setValue(next);
              data[r][targetCol] = next;
              break;
            }

            if (!isMatrix && legacyStockCol !== -1) {
              var skuMatch = skuCol !== -1 && item.sku && String(data[r][skuCol]).trim() === String(item.sku).trim();
              var rowSize = legacySizeCol !== -1 ? String(data[r][legacySizeCol]).trim().toUpperCase() : '';
              if (skuMatch || (matchProductColor && rowSize === itemSizeKey)) {
                var curOld = Number(data[r][legacyStockCol]) || 0;
                var nextOld = Math.max(0, curOld - Number(item.quantity || 1));
                invSheet.getRange(r + 1, legacyStockCol + 1).setValue(nextOld);
                data[r][legacyStockCol] = nextOld;
                break;
              }
            }
          }
        });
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
    var rawKey = String(values[r][0] || '').trim();
    var k = rawKey.replace(/\\([^)]*\\)/g, '').trim();
    if (k) out[k] = values[r][1];
  }
  return out;
}

function createOrdersSheet_(ss) {
  var sheet = ss.insertSheet('Orders');
  sheet.appendRow([
    'Timestamp (সময়)','OrderID (অর্ডার নং)','Status (স্ট্যাটাস)','CustomerName (ক্রেতার নাম)',
    'Phone (ফোন)','Address (ঠিকানা)','City (এলাকা/জেলা)','DeliveryZone (ডেলিভারি এরিয়া)',
    'PaymentMethod (পেমেন্ট)','TrxID (ট্রানজেকশন আইডি)','Items (পণ্য তালিকা)',
    'Subtotal (মোট দাম)','PromoCode (কোড)','Discount (ছাড়)','DeliveryFee (ডেলিভারি চার্জ)',
    'TotalPayable (মোট বিল)','ProductCost (কেনা খরচ)','NetProfit (লাভ)','Note (নোট)'
  ]);
  sheet.getRange('A1:S1').setFontWeight('bold').setBackground('#141D2B').setFontColor('#FFFFFF').setWrap(true);
  sheet.setFrozenRows(1);
  return sheet;
}

function applyEasyDropdowns_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var boolRule = SpreadsheetApp.newDataValidation().requireValueInList(['TRUE','FALSE'], true).build();

  // Inventory easy dropdowns (23-column easy Color-Row layout with ColorHex in E)
  var inv = ss.getSheetByName('Inventory');
  if (inv && inv.getLastColumn() >= 21) {
    var catRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['Winter Collection','T-Shirts','Bottoms','Accessories','Panjabi','Shirts'], true)
      .setAllowInvalid(true).build();
    var subRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['Heavyweight Hoodies','Sweatshirts','Jackets & Layers','Drop Shoulder','Polo Shirts','Regular Tees','Joggers','Cargo Pants','Caps & Headwear'], true)
      .setAllowInvalid(true).build();
    var colorRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['Jet Black','Chalk White','Midnight Navy','Espresso Brown','Oxblood Maroon','Forest Green','Deep Olive','Ash Grey','Charcoal','Burnt Ember','Sandstone','Steel Blue','Sky Blue','Mint Green','Cream','Off White','Beige','Khaki','Mustard','Bottle Green','Coffee','Rust','Teal','Lavender','Pink','Red','Maroon','Purple'], true)
      .setAllowInvalid(true).build();
    var gsmRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['180 GSM','200 GSM','210 GSM','220 GSM','230 GSM','240 GSM','260 GSM','280 GSM','310 GSM','320 GSM','340 GSM','360 GSM','380 GSM','400 GSM'], true)
      .setAllowInvalid(true).build();
    var silRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['dropshoulder','hoodie','sweatshirt','polo','jacket','jogger','cap','tote'], true).build();
    var badgeRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['New Drop','Bestseller','Limited Run','Hot Sale','Flash Sale','Restocked'], true)
      .setAllowInvalid(true).build();

    inv.getRange('B2:B500').setDataValidation(catRule);
    inv.getRange('C2:C500').setDataValidation(subRule);
    inv.getRange('D2:D500').setDataValidation(colorRule);
    inv.getRange('Q2:Q500').setDataValidation(gsmRule);
    inv.getRange('R2:R500').setDataValidation(silRule);
    inv.getRange('S2:S500').setDataValidation(boolRule);
    inv.getRange('T2:T500').setDataValidation(badgeRule);
    inv.getRange('U2:U500').setDataValidation(boolRule);
    inv.getRange('A1:W1').setWrap(true);
    inv.setRowHeight(1, 44);
  }

  // Offers dropdowns
  var offers = ss.getSheetByName('Offers');
  if (offers) {
    var offerBadgeRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['FLASH SALE','LIMITED OFFER','BUNDLE DEAL','EID SPECIAL','FREE DELIVERY','HOT DEAL'], true)
      .setAllowInvalid(true).build();
    var offerCatRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['All','Winter Collection','T-Shirts','Bottoms','Accessories'], true)
      .setAllowInvalid(true).build();
    var themeRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['orange','navy','crimson','emerald'], true).build();
    offers.getRange('A2:A100').setDataValidation(boolRule);
    offers.getRange('C2:C100').setDataValidation(offerBadgeRule);
    offers.getRange('H2:H100').setDataValidation(offerCatRule);
    offers.getRange('J2:J100').setDataValidation(themeRule);
    offers.getRange('A1:J1').setWrap(true);
    offers.setRowHeight(1, 44);
  }

  // PromoCodes dropdowns
  var promos = ss.getSheetByName('PromoCodes');
  if (promos) {
    var typeRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['percent','fixed','freeship'], true).build();
    var pCatRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['All','Winter Collection','T-Shirts','Bottoms','Accessories'], true)
      .setAllowInvalid(true).build();
    promos.getRange('B2:B100').setDataValidation(typeRule);
    promos.getRange('G2:G100').setDataValidation(pCatRule);
    promos.getRange('K2:L100').setDataValidation(boolRule);
    promos.getRange('A1:L1').setWrap(true);
    promos.setRowHeight(1, 44);
  }
}

function setupPriyoManSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  // 1. SUPER EASY Inventory Tab (1 Row = 1 Color! 3 Colors = Only 3 Rows!)
  var inv = ss.getSheetByName('Inventory') || ss.insertSheet('Inventory');
  if (inv.getLastRow() === 0) {
    inv.appendRow([
      'ProductName (প্রোডাক্টের নাম)',
      'Category (ক্যাটাগরি - অটো বাটন হবে)',
      'Subcategory (সাব-ক্যাটাগরি)',
      'Color (রঙের নাম)',
      'ColorHex (কালার কোড #000000)',
      'S (স্টক)',
      'M (স্টক)',
      'L (স্টক)',
      'XL (স্টক)',
      'XXL (স্টক)',
      'FreeSize (স্টক)',
      'BuyCost (কেনা দাম - হিসাবের জন্য)',
      'SellPrice (বিক্রি দাম)',
      'ComparePrice (আগের দাম - কাটা দাগ)',
      'ImageURL (ছবির লিংক)',
      'Fabric (কাপড়ের নাম)',
      'GSM (কাপড়ের পুরুত্ব)',
      'Silhouette (ছবি না থাকলে ডিজাইন)',
      'Featured (আগে দেখাবে?)',
      'Badge (ছবির ওপরের ট্যাগ)',
      'Active (ওয়েবসাইটে দেখাবে?)',
      'Description (প্রোডাক্টের বিবরণ)',
      'SKU (খালি রাখলে অটো হবে)'
    ]);
    // Example: 3 colors of ONE Drop Shoulder Tee in just 3 easy rows!
    inv.appendRow([
      'Core Drop Shoulder Tee','T-Shirts','Drop Shoulder','Jet Black','#1A1C20',
      '',5,10,4,0,'',340,690,850,'','100% Combed Single Jersey','220 GSM',
      'dropshoulder','TRUE','New Drop','TRUE','Boxy drop shoulder tee with thick ribbed collar.',''
    ]);
    inv.appendRow([
      'Core Drop Shoulder Tee','T-Shirts','Drop Shoulder','Chalk White','#F1F3F5',
      '',8,12,6,2,'',340,690,850,'','100% Combed Single Jersey','220 GSM',
      'dropshoulder','TRUE','New Drop','TRUE','Boxy drop shoulder tee with thick ribbed collar.',''
    ]);
    inv.appendRow([
      'Core Drop Shoulder Tee','T-Shirts','Drop Shoulder','Midnight Navy','#192334',
      '',4,9,0,3,'',340,690,850,'','100% Combed Single Jersey','220 GSM',
      'dropshoulder','TRUE','New Drop','TRUE','Boxy drop shoulder tee with thick ribbed collar.',''
    ]);
    inv.appendRow([
      'Signature Fleece Hoodie','Winter Collection','Heavyweight Hoodies','Espresso Brown','#4A2E25',
      '',4,9,2,0,'',980,1650,1950,'','100% Cotton Brushed Fleece','380 GSM',
      'hoodie','TRUE','Bestseller','TRUE','Heavyweight brushed fleece hoodie for winter.',''
    ]);
    inv.getRange('A1:W1').setFontWeight('bold').setBackground('#141D2B').setFontColor('#FFFFFF').setWrap(true);
    inv.setFrozenRows(1);
    inv.setFrozenColumns(1);
  }

  // 2. Offers Tab (Animated Flash Sale & Photocard Offers — Turn ON/OFF anytime!)
  var offers = ss.getSheetByName('Offers') || ss.insertSheet('Offers');
  if (offers.getLastRow() === 0) {
    offers.appendRow([
      'Active (দেখাবে? হ্যাঁ/না)',
      'Title (অফারের নাম)',
      'Badge (ছোট ট্যাগ)',
      'DiscountText (ছাড়ের লেখা)',
      'Subtitle (বিস্তারিত লেখা)',
      'ImageURL (অফার ছবির লিংক)',
      'ButtonText (বাটনের লেখা)',
      'TargetCategory (কোন ক্যাটাগরি খুলবে)',
      'EndDate (শেষ তারিখ YYYY-MM-DD)',
      'AccentColor (রঙের থিম)'
    ]);
    offers.appendRow([
      'FALSE','Winter Hoodie Flash Sale','FLASH SALE','UP TO 18% OFF',
      'Heavyweight 380 GSM fleece hoodies — limited sizes available.','',
      'Shop Hoodies','Winter Collection','2026-12-31','orange'
    ]);
    offers.appendRow([
      'FALSE','Drop Shoulder Combo Deal','BUNDLE DEAL','SAVE ৳200',
      'Pick any 2+ combed cotton drop shoulder tees today.','',
      'Explore T-Shirts','T-Shirts','','navy'
    ]);
    offers.getRange('A1:J1').setFontWeight('bold').setBackground('#141D2B').setFontColor('#FFFFFF').setWrap(true);
    offers.setFrozenRows(1);
  }

  // 3. Banners Tab (Hero slider links)
  var banners = ss.getSheetByName('Banners') || ss.insertSheet('Banners');
  if (banners.getLastRow() === 0) {
    banners.appendRow([
      'SlideNo (স্লাইড নং)',
      'ImageURL (ডেস্কটপ ব্যানার লিংক)',
      'MobileImageURL (মোবাইল ব্যানার লিংক)',
      'Kicker (ছোট লেখা)',
      'Title (বড় শিরোনাম)',
      'Subtitle (বিস্তারিত লেখা)',
      'ButtonText (বাটনের লেখা)',
      'TargetCategory (কোন ক্যাটাগরি খুলবে)',
      'Active (দেখাবে?)'
    ]);
    banners.appendRow([
      1,'','','Winter Collection · Made from Bangladesh','Wear Your Confidence.',
      'Heavyweight 380 GSM brushed fleece hoodies tailored for modern style.',
      'Shop Winter Collection','Winter Collection','TRUE'
    ]);
    banners.appendRow([
      2,'','','Fast Delivery Across Bangladesh','Inside Bhairab ৳30, Outside ৳130.',
      'Free nationwide delivery on orders over ৳2,500.',
      'Shop All Products','All','TRUE'
    ]);
    banners.getRange('A1:I1').setFontWeight('bold').setBackground('#141D2B').setFontColor('#FFFFFF').setWrap(true);
    banners.setFrozenRows(1);
  }

  // 4. Strong PromoCodes / Discount Tab (ShowOnSite = FALSE keeps codes secret!)
  var promos = ss.getSheetByName('PromoCodes') || ss.insertSheet('PromoCodes');
  if (promos.getLastRow() === 0) {
    promos.appendRow([
      'Code (ডিসকাউন্ট কোড)',
      'Type (ধরন: percent/fixed/freeship)',
      'Value (ছাড়ের মান)',
      'MaxDiscount (সর্বোচ্চ ছাড় টাকা)',
      'MinOrder (সর্বনিম্ন অর্ডার টাকা)',
      'MinQty (সর্বনিম্ন পিস সংখ্যা)',
      'TargetCategory (কোন ক্যাটাগরিতে)',
      'StartDate (শুরু তারিখ)',
      'EndDate (শেষ তারিখ)',
      'Label (অফারের বিবরণ)',
      'ShowOnSite (কার্টে দেখাবে?)',
      'Active (চালু আছে?)'
    ]);
    promos.appendRow(['PRIYO10','percent',10,500,0,1,'All','','','10% off (up to ৳500)','FALSE','TRUE']);
    promos.appendRow(['WINTER200','fixed',200,0,1500,1,'Winter Collection','','','৳200 off Winter orders over ৳1,500','FALSE','TRUE']);
    promos.appendRow(['FREESHIP','freeship',0,0,1200,2,'All','','','Free delivery (2+ items over ৳1,200)','FALSE','TRUE']);
    promos.getRange('A1:L1').setFontWeight('bold').setBackground('#141D2B').setFontColor('#FFFFFF').setWrap(true);
    promos.setFrozenRows(1);
  }

  // 5. Orders Tab
  if (!ss.getSheetByName('Orders')) {
    createOrdersSheet_(ss);
  }

  // 6. Expenses Tab
  var exp = ss.getSheetByName('Expenses') || ss.insertSheet('Expenses');
  if (exp.getLastRow() === 0) {
    exp.appendRow(['Date (তারিখ)','Category (খাত)','Description (বিবরণ)','Amount (টাকা)']);
    exp.appendRow([new Date(),'Facebook Ads','Winter Hoodie Boost (Example)',500]);
    exp.appendRow([new Date(),'Packaging','Poly bags & tags (Example)',350]);
    exp.getRange('A1:D1').setFontWeight('bold').setBackground('#141D2B').setFontColor('#FFFFFF').setWrap(true);
    exp.setFrozenRows(1);
  }

  // 7. Settings Tab
  var settings = ss.getSheetByName('Settings') || ss.insertSheet('Settings');
  if (settings.getLastRow() === 0) {
    settings.appendRow(['Key (সেটিং নাম)','Value (মান)']);
    settings.appendRow(['brandName','PriyoMan']);
    settings.appendRow(['tagline','Wear Your Confidence']);
    settings.appendRow(['whatsapp','8801604340801']);
    settings.appendRow(['phoneDisplay','+880 1604-340801']);
    settings.appendRow(['email','priyomanfashionbrand21@gmail.com']);
    settings.appendRow(['address','Rahim Mansion, Ground Floor, Ideal School Road, Bhairab Bazar, Bangladesh']);
    settings.appendRow(['insideBhairabFee',30]);
    settings.appendRow(['outsideBhairabFee',130]);
    settings.appendRow(['freeShipThreshold',2500]);
    settings.appendRow(['showDiscountBox','TRUE']);
    settings.appendRow(['bkashNumber','01604340801']);
    settings.appendRow(['nagadNumber','01604340801']);
    settings.appendRow(['announcement','Winter Hoodie Drop · Inside Bhairab ৳30 · Outside ৳130 · Free delivery over ৳2,500']);
    settings.appendRow(['tickerItems','PriyoMan Winter Drop | Live Google Sheet Stock | Made from Bangladesh | Cash on Delivery Nationwide | Inside Bhairab ৳30 · Outside ৳130 | Bhairab Bazar Display Center']);
    settings.appendRow(['aboutTitle','Crafted for everyday confidence, straight from Bangladesh.']);
    settings.appendRow(['aboutText','PriyoMan brings together durable heavyweight fleece, enzyme-washed cotton tees, and tailored modern essentials designed for lasting comfort and style.']);
    settings.appendRow(['facebookUrl','']);
    settings.appendRow(['instagramUrl','']);
    settings.appendRow(['tiktokUrl','https://www.tiktok.com/@priyoman.brand']);
    settings.appendRow(['youtubeUrl','']);
    settings.appendRow(['footerText','Wear Your Confidence · Quality everyday essentials crafted in Bangladesh.']);
    settings.appendRow(['copyrightText','© 2026 PriyoMan. All rights reserved.']);
    settings.getRange('A1:B1').setFontWeight('bold').setBackground('#141D2B').setFontColor('#FFFFFF');
    settings.setFrozenRows(1);
  }

  // 8. Automatic Business Hisab Dashboard Tab
  var dash = ss.getSheetByName('Dashboard') || ss.insertSheet('Dashboard', 0);
  dash.clear();
  dash.getRange('A1:C1').merge().setValue('PRIYOMAN — BUSINESS HISAB & PROFIT DASHBOARD (অটো হিসাব)')
    .setFontWeight('bold').setFontSize(13).setBackground('#141D2B').setFontColor('#FFFFFF');
  dash.getRange('A3:B3').setValues([['Metric (হিসাব)', 'Amount / Count (মোট)']])
    .setFontWeight('bold').setBackground('#F98636').setFontColor('#0E1520');

  dash.getRange('A4:B13').setValues([
    ['Total Orders Received (মোট অর্ডার)', '=COUNTA(Orders!B2:B)'],
    ['Pending Orders (পেন্ডিং অর্ডার)', '=COUNTIF(Orders!C2:C,"Pending")'],
    ['Total Sales Revenue (মোট বিক্রি)', '=SUM(Orders!L2:L)-SUM(Orders!N2:N)'],
    ['Total Product Cost (মোট কেনা খরচ)', '=SUM(Orders!Q2:Q)'],
    ['Gross Profit (মোট লাভ)', '=SUM(Orders!R2:R)'],
    ['Total Business Expenses (ব্যবসার খরচ)', '=SUM(Expenses!D2:D)'],
    ['NET PROFIT (খরচ বাদে আসল লাভ)', '=B8-B9'],
    ['Total Stock Units Left (মোট স্টক পিস)', '=SUM(Inventory!F2:K500)'],
    ['Stock Value (স্টকের কেনা মূল্য)', '=SUMPRODUCT((Inventory!F2:F500+Inventory!G2:G500+Inventory!H2:H500+Inventory!I2:I500+Inventory!J2:J500+Inventory!K2:K500), Inventory!L2:L500)'],
    ['Active Flash Offers (চালু অফার)', '=COUNTIF(Offers!A2:A100,"TRUE")']
  ]);
  dash.getRange('B6:B10').setNumberFormat('#,##0');
  dash.getRange('B12').setNumberFormat('#,##0');
  dash.getRange('A10:B10').setFontWeight('bold').setBackground('#FFF4EC');
  dash.setColumnWidth(1, 310);
  dash.setColumnWidth(2, 160);

  applyEasyDropdowns_();
}
`;
