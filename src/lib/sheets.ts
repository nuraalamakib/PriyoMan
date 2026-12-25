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

/**
 * Like pickField, but preserves explicitly empty strings ("") when the row key
 * exists in the Sheet Settings tab — so clearing a cell hides ONLY that field.
 */
function pickString(norm: Record<string, unknown>, ...keys: string[]): string | undefined {
  for (const k of keys) {
    const ck = canonicalKey(k);
    if (ck in norm) {
      const v = norm[ck];
      return v === undefined || v === null ? '' : String(v).trim();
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
    // Include subcategory so e.g. "T-Shirt" (Regular Polo) and "T-Shirt" (Half Sleeve)
    // remain separate products with clean, non-duplicated colors & size buttons!
    const key = `${row.productName.toLowerCase()}__${row.category.toLowerCase()}__${row.subcategory.toLowerCase()}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(row);
  }

  const products: Product[] = [];
  for (const [, list] of groups.entries()) {
    const first = list[0];
    const colorMap = new Map<string, Map<string, ProductVariant>>();
    const colorMeta = new Map<string, { displayName: string; hex: string; imageUrl?: string }>();
    const uniqueSizes = new Set<string>();

    let minPrice = first.sellPrice;
    let maxPrice = first.sellPrice;
    let compareAtPrice = first.comparePrice;

    for (const r of list) {
      uniqueSizes.add(r.size);
      if (r.sellPrice < minPrice) minPrice = r.sellPrice;
      if (r.sellPrice > maxPrice) maxPrice = r.sellPrice;
      if (r.comparePrice && (!compareAtPrice || r.comparePrice > compareAtPrice)) {
        compareAtPrice = r.comparePrice;
      }

      const cKey = r.color.toLowerCase();
      if (!colorMap.has(cKey)) {
        colorMap.set(cKey, new Map<string, ProductVariant>());
        colorMeta.set(cKey, { displayName: r.color, hex: r.colorHex, imageUrl: r.imageUrl });
      } else if (!colorMeta.get(cKey)?.imageUrl && r.imageUrl) {
        colorMeta.set(cKey, { displayName: colorMeta.get(cKey)!.displayName, hex: r.colorHex, imageUrl: r.imageUrl });
      }

      // Deduplicate by size within each color so duplicate size buttons never appear
      const sKey = r.size.trim().toUpperCase();
      const sizeBucket = colorMap.get(cKey)!;
      const existing = sizeBucket.get(sKey);
      if (existing) {
        sizeBucket.set(sKey, {
          ...existing,
          stock: existing.stock + r.stock,
          imageUrl: existing.imageUrl || r.imageUrl,
        });
      } else {
        sizeBucket.set(sKey, {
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
    }

    const colors: ProductColorOption[] = Array.from(colorMap.entries()).map(([cKey, sizeBucket]) => {
      const sorted = Array.from(sizeBucket.values()).sort((a, b) => {
        const ia = SIZE_ORDER.indexOf(a.size.toUpperCase());
        const ib = SIZE_ORDER.indexOf(b.size.toUpperCase());
        if (ia !== -1 && ib !== -1) return ia - ib;
        return a.size.localeCompare(b.size);
      });
      const meta = colorMeta.get(cKey)!;
      return {
        color: meta.displayName,
        colorHex: meta.hex,
        imageUrl: meta.imageUrl,
        totalStock: sorted.reduce((sum, v) => sum + v.stock, 0),
        sizes: sorted,
      };
    });

    const dedupedVariants = colors.flatMap((c) => c.sizes);
    const totalStock = colors.reduce((sum, c) => sum + c.totalStock, 0);

    products.push({
      id: slugifyId(`${first.productName}-${first.category}-${first.subcategory}`),
      name: first.productName,
      category: first.category,
      subcategory: first.subcategory,
      minPrice,
      maxPrice,
      compareAtPrice,
      totalStock,
      sizes: sortSizes(Array.from(uniqueSizes)),
      colors,
      variants: dedupedVariants,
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
    targetSku: String(pickField(n, 'targetSku', 'productCode', 'sku') ?? '').trim() || undefined,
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
        brandName: pickField(rawSettings, 'brandName') ? String(pickField(rawSettings, 'brandName')) : undefined,
        tagline: pickString(rawSettings, 'tagline'),
        tickerItems: pickString(rawSettings, 'tickerItems', 'marqueeText', 'ticker'),
        aboutTitle: pickString(rawSettings, 'aboutTitle'),
        aboutText: pickString(rawSettings, 'aboutText', 'aboutDescription'),
        whatsapp: pickString(rawSettings, 'whatsapp'),
        phoneDisplay: pickString(rawSettings, 'phoneDisplay'),
        email: pickString(rawSettings, 'email'),
        address: pickString(rawSettings, 'address'),
        insideBhairabFee:
          Number(pickField(rawSettings, 'insideBhairabFee', 'insideDhakaFee')) || undefined,
        outsideBhairabFee:
          Number(pickField(rawSettings, 'outsideBhairabFee', 'outsideDhakaFee')) || undefined,
        freeShipThreshold: Number(pickField(rawSettings, 'freeShipThreshold')) || undefined,
        showDiscountBox:
          pickField(rawSettings, 'showDiscountBox') !== undefined
            ? toBool(pickField(rawSettings, 'showDiscountBox'), true)
            : true,
        announcement: pickString(rawSettings, 'announcement'),
        bkashNumber: pickString(rawSettings, 'bkashNumber'),
        nagadNumber: pickString(rawSettings, 'nagadNumber'),
        facebookUrl: pickString(rawSettings, 'facebookUrl', 'facebook'),
        instagramUrl: pickString(rawSettings, 'instagramUrl', 'instagram'),
        tiktokUrl: pickString(rawSettings, 'tiktokUrl', 'tiktok'),
        youtubeUrl: pickString(rawSettings, 'youtubeUrl', 'youtube'),
        footerText: pickString(rawSettings, 'footerText'),
        copyrightText: pickString(rawSettings, 'copyrightText', 'copyright'),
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
  const isAllCat = !targetCat || targetCat === 'all';
  const skuTokens = (promo.targetSku || '')
    .split(/[,|]+/)
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
  const hasSkuFilter = skuTokens.length > 0;

  const eligibleItems = items.filter((i) => {
    const catOk = isAllCat || i.category.trim().toLowerCase() === targetCat;
    const itemSku = (i.sku || '').trim().toLowerCase();
    const skuOk = !hasSkuFilter || skuTokens.some((tok) => itemSku === tok || itemSku.startsWith(tok) || itemSku.includes(tok));
    return catOk && skuOk;
  });

  const eligibleSubtotal =
    isAllCat && !hasSkuFilter
      ? subtotal
      : eligibleItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const eligibleQty = eligibleItems.reduce((sum, i) => sum + i.quantity, 0);

  if (hasSkuFilter && eligibleItems.length === 0) {
    return {
      valid: false,
      reason: `Valid only for selected product (${promo.targetSku}).`,
      eligibleSubtotal: 0,
      eligibleQty: 0,
    };
  }

  if (!isAllCat && eligibleItems.length === 0) {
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

export function buildWhatsAppOrderText(order: OrderSubmission, brandName?: string): string {
  const storeName = brandName || STORE_CONFIG.brandName;
  const dt = (() => {
    if (order.orderDate && order.orderTime) {
      return { orderDate: order.orderDate, orderTime: order.orderTime };
    }
    const d = order.createdAt ? new Date(order.createdAt) : new Date();
    const safe = Number.isNaN(d.getTime()) ? new Date() : d;
    try {
      return {
        orderDate: new Intl.DateTimeFormat('en-GB', {
          timeZone: 'Asia/Dhaka',
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        }).format(safe),
        orderTime: new Intl.DateTimeFormat('en-US', {
          timeZone: 'Asia/Dhaka',
          hour: '2-digit',
          minute: '2-digit',
          hour12: true,
        }).format(safe),
      };
    } catch {
      return { orderDate: order.orderDate || '', orderTime: order.orderTime || '' };
    }
  })();

  const lines = [
    `*NEW ORDER — ${storeName}*`,
    `Order ID: *${order.orderId}*`,
    dt.orderDate ? `Date: ${dt.orderDate}` : null,
    dt.orderTime ? `Time: ${dt.orderTime}` : null,
    `──────────────────`,
    `*Customer Details*`,
    `Name: ${order.customerName}`,
    `Phone: ${order.phone}`,
    `Delivery Area: ${order.deliveryZone === 'inside_bhairab' ? 'Inside Bhairab' : 'Outside Bhairab'}`,
    `Address: ${order.address}, ${order.city}`,
    `Payment: ${order.paymentMethod}${order.trxId ? ` (TrxID: ${order.trxId})` : ''}`,
    `──────────────────`,
    `*Order Items*`,
    ...order.items.map(
      (item, i) =>
        `${i + 1}. ${item.name}${item.sku ? ` [${item.sku}]` : ''}\n   Size: ${item.size} | Color: ${item.color} | Qty: ${item.quantity} — ৳${item.price * item.quantity}`
    ),
    `──────────────────`,
    `Subtotal: ৳${order.subtotal}`,
    order.discount > 0
      ? `Discount${order.promoCode ? ` (${order.promoCode})` : ''}: -৳${order.discount}`
      : null,
    `Delivery Charge: ${order.deliveryFee === 0 ? 'Free' : `৳${order.deliveryFee}`}`,
    `*Total Payable: ৳${order.total}*`,
    order.note ? `\nNote: ${order.note}` : null,
    ``,
    `Thank you for ordering from ${storeName}!`,
  ].filter((line): line is string => line !== null);

  return lines.join('\n');
}

export function buildWhatsAppOrderUrl(
  order: OrderSubmission,
  overrideDigits?: string,
  brandName?: string
): string {
  const digits = (overrideDigits || STORE_CONFIG.whatsappDigits).replace(/\D/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(buildWhatsAppOrderText(order, brandName))}`;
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
    'TargetSKU (নির্দিষ্ট প্রোডাক্ট কোড)',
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
      c.targetSku ?? '',
    ]
      .map(csvEsc)
      .join(',')
  );
  return [header, ...rows].join('\n');
}

export const APPS_SCRIPT_CODE = `/**
 * PriyoMan — Rock-Solid Google Sheets ERP & Storefront Backend (Apps Script v4)
 * ---------------------------------------------------------------------------
 * Fast, permanent, crash-safe backend with 45s smart caching, empty-cell safety,
 * newest-first Orders (Row 2), PaymentStatus + color badges, OrderSearch tab,
 * full Bangla/English Guide tab, Product-Code (TargetSKU) discounts, and FREE
 * automatic Gmail/Telegram order alerts.
 *
 * Tabs auto-created/upgraded by setupPriyoManSheet():
 *   1. Dashboard   -> Automatic Sales, Cost, Expenses, Net Profit, Paid & Stock Value
 *   2. OrderSearch -> Live search Orders by ID, Name, Phone, Address, TrxID, Status, Items
 *   3. Orders      -> New orders ALWAYS inserted at Row 2 (top!) + PaymentStatus badges
 *   4. Inventory   -> 1 row per Color (S, M, L, XL, XXL, FreeSize) + auto stock deduction
 *   5. Offers      -> Animated Flash Sale / Offer photocards + countdown timer
 *   6. Banners     -> Desktop & Mobile Hero Banner slider links & headlines
 *   7. PromoCodes  -> Discount engine (TargetCategory + TargetSKU product-code support!)
 *   8. Expenses    -> Daily business costs (Ads, Rent, Packaging, Courier)
 *   9. Settings    -> Every website text, contact, social link, delivery fee & free alerts
 *  10. Guide       -> Complete Bangla/English instructions + PC & Mobile Image Sizes / Safe Area
 *
 * PERMANENT DEPLOYMENT (DOES NOT EXPIRE):
 * 1. Open your Google Sheet -> Extensions -> Apps Script.
 * 2. Replace old code with this entire script -> Save (Ctrl+S).
 * 3. Select "setupPriyoManSheet" in the top bar -> Run (allow permission once).
 * 4. Deploy -> Manage deployments -> Edit (or New deployment) -> Web app:
 *      Execute as: Me
 *      Who has access: Anyone
 *      Version: New version
 * 5. Copy the Web App URL -> paste into website "Sheet Setup" OR src/config.ts.
 */

var CACHE_KEY_ALL_ = 'pm_all_v4';
var CACHE_TTL_SEC_ = 45;

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('PriyoMan Business')
    .addItem('Setup / Repair All Tabs (v4)', 'setupPriyoManSheet')
    .addItem('Re-apply Dropdowns & Colors', 'applyEasyDropdowns_')
    .addItem('Clear Website Cache (Fast Refresh)', 'clearWebsiteCache')
    .addItem('Test Free Order Alert (Gmail / Telegram)', 'testOrderAlert')
    .addToUi();
}

function onEdit(e) {
  try {
    var sheetName = e && e.range && e.range.getSheet ? e.range.getSheet().getName() : '';
    if (sheetName !== 'Orders' && sheetName !== 'OrderSearch' && sheetName !== 'Dashboard' && sheetName !== 'Expenses' && sheetName !== 'Guide') {
      clearWebsiteCache_();
    }
  } catch (err) {
    // ignore trigger errors
  }
}

function clearWebsiteCache() {
  clearWebsiteCache_();
  try {
    SpreadsheetApp.getActiveSpreadsheet().toast('Website cache cleared! Refresh your site to see instant changes.', 'PriyoMan', 4);
  } catch (err) {
    // ignore when run from script editor
  }
}

function clearWebsiteCache_() {
  try {
    CacheService.getScriptCache().remove(CACHE_KEY_ALL_);
  } catch (err) {
    // ignore cache errors
  }
}

function cleanHeaderKey_(raw) {
  return String(raw || '').replace(/\\([^)]*\\)/g, '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
}

function doGet(e) {
  try {
    var action = (e && e.parameter && e.parameter.action) || 'all';
    var bypassCache = e && e.parameter && String(e.parameter.fresh || '') === '1';

    if (action === 'all' && !bypassCache) {
      try {
        var cached = CacheService.getScriptCache().get(CACHE_KEY_ALL_);
        if (cached) {
          return ContentService
            .createTextOutput(cached)
            .setMimeType(ContentService.MimeType.JSON);
        }
      } catch (cacheReadErr) {
        // fallback to live read
      }
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();

    // Privacy-safe live customer order tracking endpoint (Order ID or Mobile Number)
    if (action === 'trackOrder') {
      var rawQ = String((e && e.parameter && e.parameter.q) || '').trim();
      var qLower = rawQ.toLowerCase();
      var qDigits = rawQ.replace(/\\D/g, '');
      if (qLower.length < 4 && qDigits.length < 6) {
        return ContentService
          .createTextOutput(JSON.stringify({ ok: true, orders: [] }))
          .setMimeType(ContentService.MimeType.JSON);
      }
      var ordersSh = ss.getSheetByName('Orders');
      var matches = [];
      if (ordersSh && ordersSh.getLastRow() >= 2) {
        var oValues = ordersSh.getDataRange().getValues();
        for (var r = 1; r < oValues.length && matches.length < 10; r++) {
          var row = oValues[r];
          var oId = String(row[1] || '').trim();
          var oPhone = String(row[4] || '').replace(/^'/, '').trim();
          var oPhoneDigits = oPhone.replace(/\\D/g, '');
          var idHit = qLower.length >= 4 && oId.toLowerCase() === qLower;
          var phoneHit = qDigits.length >= 6 && oPhoneDigits.length >= 6 && (
            oPhoneDigits === qDigits ||
            oPhoneDigits.slice(-10) === qDigits.slice(-10) ||
            oPhoneDigits.indexOf(qDigits) === oPhoneDigits.length - qDigits.length
          );
          if (!idHit && !phoneHit) continue;
          var ts = row[0];
          var oDateCell = String(row[20] || '').replace(/^'/, '').trim();
          var oTimeCell = String(row[21] || '').replace(/^'/, '').trim();
          if (!oDateCell && ts instanceof Date && !isNaN(ts.getTime())) {
            oDateCell = Utilities.formatDate(ts, 'Asia/Dhaka', 'dd MMM yyyy');
          }
          if (!oTimeCell && ts instanceof Date && !isNaN(ts.getTime())) {
            oTimeCell = Utilities.formatDate(ts, 'Asia/Dhaka', 'hh:mm a');
          }
          // Mask phone middle digits when looked up by Order ID only
          var safePhone = phoneHit
            ? oPhone
            : (oPhoneDigits.length >= 8
              ? '+' + oPhoneDigits.slice(0, 5) + '****' + oPhoneDigits.slice(-4)
              : oPhone);
          matches.push({
            orderId: oId,
            status: String(row[2] || 'Pending'),
            paymentStatus: String(row[19] || 'Unpaid'),
            orderDate: oDateCell,
            orderTime: oTimeCell,
            customerName: String(row[3] || ''),
            phone: safePhone,
            address: String(row[5] || ''),
            city: String(row[6] || ''),
            deliveryZone: String(row[7] || ''),
            paymentMethod: String(row[8] || 'COD'),
            trxId: String(row[9] || ''),
            itemsText: String(row[10] || ''),
            subtotal: Number(row[11] || 0),
            promoCode: String(row[12] || ''),
            discount: Number(row[13] || 0),
            deliveryFee: Number(row[14] || 0),
            total: Number(row[15] || 0),
            note: String(row[18] || '')
          });
        }
      }
      return ContentService
        .createTextOutput(JSON.stringify({ ok: true, orders: matches }))
        .setMimeType(ContentService.MimeType.JSON);
    }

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
      var pubSettings = readKeyValues_(ss.getSheetByName('Settings'));
      delete pubSettings.orderAlertEmailEnabled;
      delete pubSettings.adminAlertEmail;
      delete pubSettings.telegramBotToken;
      delete pubSettings.telegramChatId;
      delete pubSettings.callmebotPhone;
      delete pubSettings.callmebotApiKey;
      out.settings = pubSettings;
    }

    var jsonStr = JSON.stringify(out);
    if (action === 'all' && jsonStr.length < 95000) {
      try {
        CacheService.getScriptCache().put(CACHE_KEY_ALL_, jsonStr, CACHE_TTL_SEC_);
      } catch (cacheWriteErr) {
        // ignore cache write limit
      }
    }

    return ContentService
      .createTextOutput(jsonStr)
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(12000);
  try {
    var rawBody = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    var payload = JSON.parse(rawBody);
    if (payload.action === 'createOrder' && payload.order) {
      var ss = SpreadsheetApp.getActiveSpreadsheet();
      var ordersSheet = ss.getSheetByName('Orders') || createOrdersSheet_(ss);
      ensureOrdersPaymentCol_(ordersSheet);
      var invSheet = ss.getSheetByName('Inventory');
      var o = payload.order;

      var itemsText = (o.items || []).map(function(i) {
        return i.name + ' [' + (i.sku || '') + '] (' + i.size + ', ' + i.color + ') x' + i.quantity;
      }).join(' | ');

      var totalCost = Number(o.totalCost || 0);
      var revenue = Number(o.subtotal || 0) - Number(o.discount || 0);
      var profit = revenue - totalCost;
      var paymentStatus = (o.trxId && String(o.trxId).trim()) ? 'Pending Verify' : 'Unpaid';

      var now = new Date();
      var orderDate = (o.orderDate && String(o.orderDate).trim())
        ? String(o.orderDate).trim()
        : Utilities.formatDate(now, 'Asia/Dhaka', 'dd MMM yyyy');
      var orderTime = (o.orderTime && String(o.orderTime).trim())
        ? String(o.orderTime).trim()
        : Utilities.formatDate(now, 'Asia/Dhaka', 'hh:mm a');

      var newRow = [
        now,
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
        o.note || '',
        paymentStatus,
        "'" + orderDate,
        "'" + orderTime,
        o.customerEmail || ''
      ];

      // ALWAYS place newest order at the TOP (Row 2)!
      if (ordersSheet.getLastRow() >= 2) {
        ordersSheet.insertRowBefore(2);
        ordersSheet.getRange(2, 1, 1, newRow.length).setValues([newRow]);
        ordersSheet.getRange(2, 1, 1, newRow.length)
          .setFontWeight('normal')
          .setBackground(null)
          .setFontColor('#141D2B')
          .setWrap(true);
      } else {
        ordersSheet.appendRow(newRow);
      }

      // Smart Stock Deduction: supports BOTH 1-Row-Per-Color (S/M/L/XL/XXL/FreeSize)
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
          var itemNameLc = String(item.name || '').trim().toLowerCase();
          var itemColorLc = String(item.color || '').trim().toLowerCase();
          var itemSku = String(item.sku || '').trim().toLowerCase();

          for (var r = 1; r < data.length; r++) {
            var rowName = nameCol !== -1 ? String(data[r][nameCol]).trim().toLowerCase() : '';
            var rowColor = colorCol !== -1 ? String(data[r][colorCol]).trim().toLowerCase() : '';
            var rowSku = skuCol !== -1 ? String(data[r][skuCol]).trim().toLowerCase() : '';
            var matchProductColor = rowName === itemNameLc && rowColor === itemColorLc;
            var matchSkuPrefix = Boolean(rowSku && itemSku && (itemSku === rowSku || itemSku.indexOf(rowSku) === 0));

            if (isMatrix && targetCol !== -1 && (matchProductColor || matchSkuPrefix)) {
              var cur = Number(data[r][targetCol]) || 0;
              var next = Math.max(0, cur - Number(item.quantity || 1));
              invSheet.getRange(r + 1, targetCol + 1).setValue(next);
              data[r][targetCol] = next;
              break;
            }

            if (!isMatrix && legacyStockCol !== -1) {
              var rowSize = legacySizeCol !== -1 ? String(data[r][legacySizeCol]).trim().toUpperCase() : '';
              if ((rowSku && itemSku === rowSku) || (matchProductColor && rowSize === itemSizeKey)) {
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

      // Immediately refresh website cache so next visitor sees updated stock
      clearWebsiteCache_();

      // Build one clean PDF Order Memo/Receipt to attach for BOTH admin & customer emails
      var pdfBlob = null;
      try {
        pdfBlob = buildOrderReceiptPdfBlob_(ss, o, orderDate, orderTime, paymentStatus);
      } catch (pdfErr) {
        Logger.log('Order receipt PDF generation failed: ' + pdfErr);
      }

      // 100% FREE automatic admin order alert (Gmail HTML email + PDF memo + Telegram + optional CallMeBot WhatsApp!)
      try {
        sendOrderAlerts_(ss, o, itemsText, profit, orderDate, orderTime, pdfBlob);
      } catch (alertErr) {
        Logger.log('Order alert failed: ' + alertErr);
      }

      // 100% FREE automatic customer Gmail Order Receipt / PDF Memo (only if customer provided email)
      try {
        sendCustomerReceiptEmail_(ss, o, orderDate, orderTime, paymentStatus, pdfBlob);
      } catch (custEmailErr) {
        Logger.log('Customer receipt email failed: ' + custEmailErr);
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
    if (k) out[k] = values[r][1] === null || values[r][1] === undefined ? '' : values[r][1];
  }
  return out;
}

function ensureOrdersPaymentCol_(sheet) {
  if (!sheet) return;
  if (sheet.getLastColumn() < 20) {
    sheet.getRange(1, 20).setValue('PaymentStatus (পেমেন্ট অবস্থা)')
      .setFontWeight('bold').setBackground('#141D2B').setFontColor('#FFFFFF').setWrap(true);
  }
  if (sheet.getLastColumn() < 21 || !String(sheet.getRange(1, 21).getValue() || '').trim()) {
    sheet.getRange(1, 21).setValue('OrderDate (অর্ডার তারিখ)')
      .setFontWeight('bold').setBackground('#141D2B').setFontColor('#FFFFFF').setWrap(true);
  }
  if (sheet.getLastColumn() < 22 || !String(sheet.getRange(1, 22).getValue() || '').trim()) {
    sheet.getRange(1, 22).setValue('OrderTime (সময় - ১২ ঘণ্টা)')
      .setFontWeight('bold').setBackground('#141D2B').setFontColor('#FFFFFF').setWrap(true);
  }
  if (sheet.getLastColumn() < 23 || !String(sheet.getRange(1, 23).getValue() || '').trim()) {
    sheet.getRange(1, 23).setValue('CustomerEmail (ক্রেতার ইমেইল)')
      .setFontWeight('bold').setBackground('#141D2B').setFontColor('#FFFFFF').setWrap(true);
  }
}

function ensurePromoTargetSkuCol_(sheet) {
  if (!sheet) return;
  if (sheet.getLastColumn() < 13) {
    sheet.getRange(1, 13).setValue('TargetSKU (নির্দিষ্ট প্রোডাক্ট কোড)')
      .setFontWeight('bold').setBackground('#141D2B').setFontColor('#FFFFFF').setWrap(true);
  }
}

function createOrdersSheet_(ss) {
  var sheet = ss.insertSheet('Orders');
  sheet.appendRow([
    'Timestamp (সময়)','OrderID (অর্ডার নং)','Status (স্ট্যাটাস)','CustomerName (ক্রেতার নাম)',
    'Phone (ফোন)','Address (ঠিকানা)','City (এলাকা/জেলা)','DeliveryZone (ডেলিভারি এরিয়া)',
    'PaymentMethod (পেমেন্ট)','TrxID (ট্রানজেকশন আইডি)','Items (পণ্য তালিকা)',
    'Subtotal (মোট দাম)','PromoCode (কোড)','Discount (ছাড়)','DeliveryFee (ডেলিভারি চার্জ)',
    'TotalPayable (মোট বিল)','ProductCost (কেনা খরচ)','NetProfit (লাভ)','Note (নোট)',
    'PaymentStatus (পেমেন্ট অবস্থা)','OrderDate (অর্ডার তারিখ)','OrderTime (সময় - ১২ ঘণ্টা)','CustomerEmail (ক্রেতার ইমেইল)'
  ]);
  sheet.getRange('A1:W1').setFontWeight('bold').setBackground('#141D2B').setFontColor('#FFFFFF').setWrap(true);
  sheet.setFrozenRows(1);
  sheet.setRowHeight(1, 44);
  return sheet;
}

function createOrderSearchSheet_(ss) {
  var s = ss.getSheetByName('OrderSearch') || ss.insertSheet('OrderSearch', 1);
  s.clear();
  s.getRange('A1:G1').merge()
    .setValue('PRIYOMAN — QUICK ORDER SEARCH (অর্ডার খুঁজুন — অর্ডার নং, নাম, ফোন, TrxID, তারিখ, ঠিকানা বা পণ্য)')
    .setFontWeight('bold').setFontSize(12).setBackground('#141D2B').setFontColor('#FFFFFF');
  s.getRange('A2').setValue('Search Here (এখানে লিখুন):').setFontWeight('bold').setBackground('#F6F7F9');
  s.getRange('B2').setBackground('#FFF3E6').setBorder(true, true, true, true, false, false, '#F98636', SpreadsheetApp.BorderStyle.SOLID_MEDIUM)
    .setFontWeight('bold').setFontSize(11);
  s.getRange('C2:D2').merge().setValue('Matching Rows (পাওয়া গেছে):').setFontWeight('bold').setBackground('#F6F7F9').setHorizontalAlignment('right');
  s.getRange('E2').setFormula('=IF(OR(A5="",A5="No matching order found"),0,COUNTA(A5:A))').setFontWeight('bold').setFontSize(11).setFontColor('#E26E1F');
  s.getRange('F2:J2').merge().setValue('Tip: খালি রাখলে সর্বশেষ ৫০টি অর্ডার দেখাবে। নাম্বারের শেষের ৪ ডিজিট বা তারিখ লিখলেও খুঁজে পাবেন।').setFontColor('#5B6472').setFontSize(10);

  s.getRange('A4:W4').setFormula('=Orders!A1:W1')
    .setFontWeight('bold').setBackground('#141D2B').setFontColor('#FFFFFF').setWrap(true);
  s.setRowHeight(4, 40);

  var formula = '=IF(TRIM(B2)="", IFERROR(ARRAY_CONSTRAIN(Orders!A2:W,50,23),""), IFERROR(FILTER(Orders!A2:W, ' +
    'ISNUMBER(SEARCH(TRIM(B2), TO_TEXT(Orders!B2:B))) + ' +
    'ISNUMBER(SEARCH(TRIM(B2), TO_TEXT(Orders!C2:C))) + ' +
    'ISNUMBER(SEARCH(TRIM(B2), TO_TEXT(Orders!D2:D))) + ' +
    'ISNUMBER(SEARCH(TRIM(B2), TO_TEXT(Orders!E2:E))) + ' +
    'ISNUMBER(SEARCH(TRIM(B2), TO_TEXT(Orders!F2:F))) + ' +
    'ISNUMBER(SEARCH(TRIM(B2), TO_TEXT(Orders!G2:G))) + ' +
    'ISNUMBER(SEARCH(TRIM(B2), TO_TEXT(Orders!I2:I))) + ' +
    'ISNUMBER(SEARCH(TRIM(B2), TO_TEXT(Orders!J2:J))) + ' +
    'ISNUMBER(SEARCH(TRIM(B2), TO_TEXT(Orders!K2:K))) + ' +
    'ISNUMBER(SEARCH(TRIM(B2), TO_TEXT(Orders!T2:T))) + ' +
    'ISNUMBER(SEARCH(TRIM(B2), TO_TEXT(Orders!U2:U))) + ' +
    'ISNUMBER(SEARCH(TRIM(B2), TO_TEXT(Orders!W2:W))) > 0), "No matching order found"))';
  s.getRange('A5').setFormula(formula);
  s.setFrozenRows(4);
  s.setColumnWidth(1, 140);
  s.setColumnWidth(2, 170);
  s.setColumnWidth(3, 110);
  s.setColumnWidth(4, 150);
  s.setColumnWidth(5, 130);
  s.setColumnWidth(6, 200);
  s.setColumnWidth(11, 260);
  s.setColumnWidth(20, 130);
  s.setColumnWidth(21, 125);
  s.setColumnWidth(22, 115);
  s.setColumnWidth(23, 210);
}

function createGuideSheet_(ss) {
  var g = ss.getSheetByName('Guide') || ss.insertSheet('Guide');
  g.clear();
  g.getRange('A1:D1').merge()
    .setValue('PRIYOMAN — COMPLETE SHEET GUIDE & IMAGE SIZE / SAFE AREA (ব্যবহারের সম্পূর্ণ নিয়ম)')
    .setFontWeight('bold').setFontSize(13).setBackground('#141D2B').setFontColor('#FFFFFF');
  g.setRowHeight(1, 38);

  var rows = [
    ['Section / Tab', 'What to Put / Edit (কীভাবে ব্যবহার করবেন)', 'Recommended PC & Mobile Size', 'Important Safe Area / Tips'],
    ['Orders', 'Website orders automatically land at ROW 2 (newest ALWAYS on top). Change Status (C) & PaymentStatus (T) from dropdown — colors update automatically!', '—', 'Stock auto-deducts from Inventory matching Product + Color + Size when order arrives.'],
    ['OrderSearch', 'Type any Order ID, Customer Name, Phone, Last 4 digits, Address, City, Payment, TrxID, Status, or Item in orange cell B2.', '—', 'Leave B2 blank to see the latest 50 orders instantly.'],
    ['Inventory', '1 row = 1 Color. Put stock count inside S, M, L, XL, XXL, FreeSize columns. Put ColorHex (#000000) in E. Leave unused cells blank.', 'Product Photo: 1000 × 1000 px (1:1 Square) or 1000 × 1250 px (4:5). Format: JPG / WebP (< 250 KB).', 'Keep product centered with 10% empty margin so mobile square view & magnifying glass zoom never crop anything!'],
    ['Banners', 'Hero slider slides. Active=TRUE shows slide. MobileImageURL (C) is optional — use it for a taller phone-friendly banner!', 'PC (ImageURL): 1920 × 820 px (or 1600 × 680 px). Mobile (MobileImageURL): 1080 × 1080 px (1:1) or 1080 × 1350 px (4:5).', 'MOBILE SAFE AREA: Keep main headline, logo, and model face inside the center 1200 × 620 px on desktop banners!'],
    ['Offers', 'Animated Flash Sale / Bundle photocard section. Set Active=TRUE to show, FALSE to hide. Add EndDate (YYYY-MM-DD) for live countdown.', 'Offer Card (ImageURL): 1200 × 675 px (16:9). Format: WebP / JPG (< 250 KB).', 'Keep offer subject centered — edges slightly zoom on hover animation.'],
    ['PromoCodes', 'Secret/public discount codes. Set ShowOnSite=FALSE to keep codes hidden from customers. Column M (TargetSKU) locks a code to ONE product!', '—', 'Example: Put PM-SIGNAT in TargetSKU (Col M) so only Signature Fleece Hoodie gets the discount. Comma-separate multiple codes (e.g. PM-HOOD,PM-TEE). Leave blank for storewide/category-wide.'],
    ['Settings', 'Edit brandName, tagline, announcement, tickerItems (separate with | ), aboutTitle, aboutText, footerText, copyrightText, social URLs, delivery fees, bKash/Nagad & free Gmail/Telegram alerts.', '—', 'EMPTY CELL SAFETY: If you leave tickerItems, announcement, or any social URL blank, ONLY that item hides cleanly on the website — nothing breaks!'],
    ['Expenses', 'Record daily business expenses (Facebook Ads, Packaging, Rent, Courier) to calculate automatic Net Profit on Dashboard.', '—', 'Format: Date, Category, Description, Amount (number only).'],
    ['Speed & Cache', 'Website reads are cached for 45 seconds for blazing-fast loading. Edits clear cache automatically; you can also click PriyoMan Business -> Clear Website Cache.', '—', 'Google Drive image links work automatically, or use direct image links (ImgBB / Postimages / GitHub).'],
    ['Does Script Expire?', 'NO! A Web App deployed as "Execute as: Me" and "Who has access: Anyone" stays permanent and does NOT expire.', '—', 'Only create a "New version" (Deploy -> Manage deployments -> Edit -> New version) when you update the script code.']
  ];

  g.getRange(3, 1, rows.length, 4).setValues(rows).setWrap(true).setVerticalAlignment('top');
  g.getRange('A3:D3').setFontWeight('bold').setBackground('#F98636').setFontColor('#0E1520');
  g.getRange(4, 1, rows.length - 1, 1).setFontWeight('bold').setBackground('#F6F7F9');
  g.setColumnWidth(1, 160);
  g.setColumnWidth(2, 360);
  g.setColumnWidth(3, 270);
  g.setColumnWidth(4, 340);
  for (var r = 4; r <= 3 + rows.length - 1; r++) {
    g.setRowHeight(r, 56);
  }
}

function applyEasyDropdowns_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var boolRule = SpreadsheetApp.newDataValidation().requireValueInList(['TRUE','FALSE'], true).build();

  // Orders dropdowns + color-coded status & payment badges
  var orders = ss.getSheetByName('Orders');
  if (orders) {
    ensureOrdersPaymentCol_(orders);
    var statusRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['Pending','Confirmed','Shipped','Delivered','Cancelled','Returned'], true)
      .setAllowInvalid(true).build();
    var payRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['Unpaid','Pending Verify','Partial','Paid','Refunded'], true)
      .setAllowInvalid(true).build();
    orders.getRange('C2:C2000').setDataValidation(statusRule);
    orders.getRange('T2:T2000').setDataValidation(payRule);
    orders.getRange('A1:W1').setWrap(true);
    orders.setRowHeight(1, 44);
    orders.setColumnWidth(1, 138);
    orders.setColumnWidth(2, 130);
    orders.setColumnWidth(3, 112);
    orders.setColumnWidth(4, 145);
    orders.setColumnWidth(5, 128);
    orders.setColumnWidth(6, 210);
    orders.setColumnWidth(11, 270);
    orders.setColumnWidth(20, 130);
    orders.setColumnWidth(21, 125);
    orders.setColumnWidth(22, 115);
    orders.setColumnWidth(23, 210);

    var rules = [];
    var statusRange = orders.getRange('C2:C2000');
    var payRange = orders.getRange('T2:T2000');
    function eqRule_(range, text, bg, fg) {
      return SpreadsheetApp.newConditionalFormatRule()
        .whenTextEqualTo(text).setBackground(bg).setFontColor(fg).setBold(true).setRanges([range]).build();
    }
    rules.push(eqRule_(statusRange, 'Pending', '#FEF3C7', '#92400E'));
    rules.push(eqRule_(statusRange, 'Confirmed', '#DBEAFE', '#1E40AF'));
    rules.push(eqRule_(statusRange, 'Shipped', '#E0E7FF', '#3730A3'));
    rules.push(eqRule_(statusRange, 'Delivered', '#D1FAE5', '#065F46'));
    rules.push(eqRule_(statusRange, 'Cancelled', '#FEE2E2', '#991B1B'));
    rules.push(eqRule_(statusRange, 'Returned', '#FEE2E2', '#991B1B'));
    rules.push(eqRule_(payRange, 'Paid', '#D1FAE5', '#065F46'));
    rules.push(eqRule_(payRange, 'Pending Verify', '#FEF3C7', '#92400E'));
    rules.push(eqRule_(payRange, 'Partial', '#DBEAFE', '#1E40AF'));
    rules.push(eqRule_(payRange, 'Unpaid', '#FFE4E6', '#9F1239'));
    rules.push(eqRule_(payRange, 'Refunded', '#E5E7EB', '#374151'));
    orders.setConditionalFormatRules(rules);
  }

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

  // PromoCodes dropdowns (TargetSKU sits cleanly at Column M so K:L stay intact!)
  var promos = ss.getSheetByName('PromoCodes');
  if (promos) {
    ensurePromoTargetSkuCol_(promos);
    var typeRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['percent','fixed','freeship'], true).build();
    var pCatRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['All','Winter Collection','T-Shirts','Bottoms','Accessories'], true)
      .setAllowInvalid(true).build();
    promos.getRange('B2:B100').setDataValidation(typeRule);
    promos.getRange('G2:G100').setDataValidation(pCatRule);
    promos.getRange('K2:L100').setDataValidation(boolRule);
    promos.getRange('A1:M1').setWrap(true);
    promos.setRowHeight(1, 44);
    promos.setColumnWidth(13, 190);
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

  // 3. Banners Tab (Hero slider links — Desktop & Mobile Safe Area ready)
  var banners = ss.getSheetByName('Banners') || ss.insertSheet('Banners');
  if (banners.getLastRow() === 0) {
    banners.appendRow([
      'SlideNo (স্লাইড নং)',
      'ImageURL (ডেস্কটপ ব্যানার 1920x820)',
      'MobileImageURL (মোবাইল ব্যানার 1080x1080)',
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

  // 4. Strong PromoCodes / Discount Tab (TargetSKU in Col M locks code to specific product!)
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
      'Active (চালু আছে?)',
      'TargetSKU (নির্দিষ্ট প্রোডাক্ট কোড)'
    ]);
    promos.appendRow(['PRIYO10','percent',10,500,0,1,'All','','','10% off (up to ৳500)','FALSE','TRUE','']);
    promos.appendRow(['WINTER200','fixed',200,0,1500,1,'Winter Collection','','','৳200 off Winter orders over ৳1,500','FALSE','TRUE','']);
    promos.appendRow(['FREESHIP','freeship',0,0,1200,2,'All','','','Free delivery (2+ items over ৳1,200)','FALSE','TRUE','']);
    promos.getRange('A1:M1').setFontWeight('bold').setBackground('#141D2B').setFontColor('#FFFFFF').setWrap(true);
    promos.setFrozenRows(1);
  } else {
    ensurePromoTargetSkuCol_(promos);
  }

  // 5. Orders Tab (newest orders at Row 2 + PaymentStatus column T)
  var ordersSheet = ss.getSheetByName('Orders') || createOrdersSheet_(ss);
  ensureOrdersPaymentCol_(ordersSheet);

  // 6. Expenses Tab
  var exp = ss.getSheetByName('Expenses') || ss.insertSheet('Expenses');
  if (exp.getLastRow() === 0) {
    exp.appendRow(['Date (তারিখ)','Category (খাত)','Description (বিবরণ)','Amount (টাকা)']);
    exp.appendRow([new Date(),'Facebook Ads','Winter Hoodie Boost (Example)',500]);
    exp.appendRow([new Date(),'Packaging','Poly bags & tags (Example)',350]);
    exp.getRange('A1:D1').setFontWeight('bold').setBackground('#141D2B').setFontColor('#FFFFFF').setWrap(true);
    exp.setFrozenRows(1);
  }

  // 7. Settings Tab (all website texts editable; blank cell hides only that field!)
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
    settings.setColumnWidth(1, 210);
    settings.setColumnWidth(2, 460);
  }
  ensureSettingRow_(settings, 'orderAlertEmailEnabled', 'TRUE');
  ensureSettingRow_(settings, 'adminAlertEmail', 'priyomanfashionbrand21@gmail.com');
  ensureSettingRow_(settings, 'telegramBotToken', '');
  ensureSettingRow_(settings, 'telegramChatId', '');
  ensureSettingRow_(settings, 'callmebotPhone', '');
  ensureSettingRow_(settings, 'callmebotApiKey', '');

  // 8. Automatic Business Hisab Dashboard Tab
  var dash = ss.getSheetByName('Dashboard') || ss.insertSheet('Dashboard', 0);
  dash.clear();
  dash.getRange('A1:C1').merge().setValue('PRIYOMAN — BUSINESS HISAB & PROFIT DASHBOARD (অটো হিসাব)')
    .setFontWeight('bold').setFontSize(13).setBackground('#141D2B').setFontColor('#FFFFFF');
  dash.getRange('A3:B3').setValues([['Metric (হিসাব)', 'Amount / Count (মোট)']])
    .setFontWeight('bold').setBackground('#F98636').setFontColor('#0E1520');

  dash.getRange('A4:B16').setValues([
    ['Total Orders Received (মোট অর্ডার)', '=COUNTA(Orders!B2:B)'],
    ['Pending Orders (পেন্ডিং অর্ডার)', '=COUNTIF(Orders!C2:C,"Pending")'],
    ['Total Sales Revenue (মোট বিক্রি)', '=SUM(Orders!L2:L)-SUM(Orders!N2:N)'],
    ['Total Product Cost (মোট কেনা খরচ)', '=SUM(Orders!Q2:Q)'],
    ['Gross Profit (মোট লাভ)', '=SUM(Orders!R2:R)'],
    ['Total Business Expenses (ব্যবসার খরচ)', '=SUM(Expenses!D2:D)'],
    ['NET PROFIT (খরচ বাদে আসল লাভ)', '=B8-B9'],
    ['Total Stock Units Left (মোট স্টক পিস)', '=SUM(Inventory!F2:K500)'],
    ['Stock Value (স্টকের কেনা মূল্য)', '=SUMPRODUCT((Inventory!F2:F500+Inventory!G2:G500+Inventory!H2:H500+Inventory!I2:I500+Inventory!J2:J500+Inventory!K2:K500), Inventory!L2:L500)'],
    ['Active Flash Offers (চালু অফার)', '=COUNTIF(Offers!A2:A100,"TRUE")'],
    ['Confirmed Orders (কনফার্ম অর্ডার)', '=COUNTIF(Orders!C2:C,"Confirmed")'],
    ['Paid Orders (পেইড অর্ডার)', '=COUNTIF(Orders!T2:T,"Paid")'],
    ['Unpaid / Due Orders (বাকি অর্ডার)', '=COUNTIF(Orders!T2:T,"Unpaid")+COUNTIF(Orders!T2:T,"Pending Verify")']
  ]);
  dash.getRange('B6:B10').setNumberFormat('#,##0');
  dash.getRange('B12').setNumberFormat('#,##0');
  dash.getRange('A10:B10').setFontWeight('bold').setBackground('#FFF4EC');
  dash.getRange('A15:B15').setFontWeight('bold').setBackground('#ECFDF5');
  dash.setColumnWidth(1, 320);
  dash.setColumnWidth(2, 160);

  // 9. Quick OrderSearch Tab
  createOrderSearchSheet_(ss);

  // 10. Complete Guide & Image Safe-Area Tab
  createGuideSheet_(ss);

  applyEasyDropdowns_();
  clearWebsiteCache_();
}

function ensureSettingRow_(sheet, key, defaultValue) {
  var values = sheet.getDataRange().getValues();
  for (var r = 1; r < values.length; r++) {
    var existing = String(values[r][0] || '').replace(/\\([^)]*\\)/g, '').trim();
    if (existing.toLowerCase() === String(key).toLowerCase()) return;
  }
  sheet.appendRow([key, defaultValue]);
}

function escapeHtml_(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

var PRIYOMAN_LOGO_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAKAAAACgCAMAAAC8EZcfAAAA4VBMVEUaIzQXIC0UHjElJSwkKTcSGy0pMkIoMD0MGzEMFykyO0jc4OLo6uvb3eC8wcSWm6JOVWD9/f3R1dZ4e4VUW2aIjZWLkZdESVdjaXSSlp6ytLk5QVBZYGp8goqcoajN0tSjp6zIzs86QUxbQTa2c1BHNzRpUEOChY/Fekv9llLtkFKSXT14Uzz/oFjKflBxTDj7jkz+kE3mik5oSDoyKiy2c0o7MTOXY0WGWEGnakfHycxDMi01LjKKWT3XhFHZhUuQYT65vMBwdH3Lf0s5MCpMUl5WPjjmi1HJgU+vsbaRXUJ+gI30AAAFwElEQVR42u1cC1vaSBTNDBnIuPEBarXF1q5K62R9JCJafGHrtnb9/z9o596ZJGiRhEgyieZ8QgkgnrnPcyekllVZENME3jDoK/l7jaIXUno0TBNIwpvxWLqFpnhXZou9GVOnRkqLVNRwFaVdY55IEwTPvaduHjVqzIaqhmRVeVdnSSWjU6/3jaylytwrApqklMrvg/IzrFGjRo3soDO/UCUkL8I2TXEyb0rkbRxwzCgtC93mRLSalsPZ5BUVSo8u/OVOxuLS8orFTZtPEmxPQWfVcoqhMYWgO41he3FtXkbMeIKKNtsJWGdTfz83o0YWTCLYXjYaiEkuBrybZMPCqpC9MQVriv3mJBsWVm04Z4w58sdx4B98zBwKj7gOULdltpXa2lstdWRFPY+EAfqem20r9JkDFgao2yylGrHjFF9NzmQTS4hT/EPmUjM77xl+IybolkXaPMKYi9td9vLPmz9YXMVX0vq40FAkcaPeSkvQLpIhi128UnYXb+RIMLvNYwu6LeNkJhKMYnCplB62rMiCH80PJ5PgRL14oZzfSozUzKdyGjCKQbdpMASJ+lKpI+8JgYdUPQGHXFtwM40BcyrQrNvZ3u7Im4S6H0dHyVWTKcyWEmemzyb58c3kmc5kghC7k0APdhYMakH+PoHeR9togWHdiIrbdl24D2+u6/79aW0O9F6U3PyDprfZ7C7sLMToyluLcZ6jtkvz0WwrzFM5uxM5t3NK5cgOgMf5kUuNTjT1yjwgu3u9eDPQ/tLIf2cwocHzr9HQCzqd7AvvH8WKWM7B4dEum3v+zuQVEkqVbQor4cfCD8RJX7146glfDM6SjJhnGNj8szbgGnQK0jgJAj8IxDmQIufC933hfcuRQBLYSrhpgJ2MS0qBhJCOtUgPuAa+GJpUMRc6Q3bAT+TSCxQl9Oo+shUnp+b48VVtwHWsxWQggF/gXcnMYH1tzQNzbYS0dIYs4qDt9IUy4DUYsHEjqfp+cGRQ50dNWGlRpCR/RnBahN8iWxmOxZwjmQS2ofl9Z1Dq+LU2IJQ+1nsUjhkwh+JDQ5mKm1b0zPMxKQbgUwbhKF3sXZkyH7UjmfouzBCsKv6lPHB2x8PRFMPFcEMDvMF2FT9xC3QbI8xncfPkK065aocn2cjXtQF/wOY9se4EeFiMgBK71iWmbzBDwnH8AvsEO9AGPJYGZP962ETEHkuqMfmZNJKpP/Hsx+kJxp/YxwwZCqw33pmxJmfztUimghX4UPu0Jwk6v4Rie5uDg1OX/VimWlD1xjOE3CkDjubUhGcPAxLL1K9YYuiRonQPlGQ4YgkUx4YcTMZ21LbxGedYV70D6VNyqjXhvsF5JJapWGIa90rF/MbXQBNKgl7PHMFIpv6HDnYeFCXQBTbp6Qwpg0xtL0CaOpKSH1FiKFN9//6UGdvsGJOpwMHZwx4S3F8RPTVhOBZ44vApmqFMxSMtUwPUBcQeoTnFXXaZ+uJruSbK1EAcwQG7Vekids3paB7LVDTgN1UCRR/KD8pUCEeDOj/aTe06EIHhIDfAuXigS8yZsRITy9RlzBCpCzACvUsypgmTZGqO9qXNUKZiEXH6MLgF/uED/M3GjcB6M3r5n8n8Ph7W6B9K5/9WJRBlKoQj5ks/t0k4zaXjOygEL/CtmCFQVfoMpqYT1VAGmXrI3KLW4VsdlKnyE+lQjR57eBbn/FAZ8IwZvSzVtjhdhy8RIYv+CNyq9iyvhgI23x6KbsJ/pJykKGW0conTePAOH1TSUt7bF38McsbhXA5b4RoY/XLfL99Z6/GiN5OEMdBuSF6DZBGd6UX2MhfYZTiRMhX2c187rFGjPKhkYFaSdI0aNQpB9oEy4T114UmPTBde1QauUUYkxmVpLp3NvoSSIfF/+KiRDblecfUIhV5nkwVl51d5vFID57ysV2q1MiBX09YtKyNoqqemPF2jRqVCo1Jk0y+g8st6dfgfoni50WEAAUUAAAAASUVORK5CYII=';

function getBrandLogoBlob_() {
  try {
    return Utilities.newBlob(
      Utilities.base64Decode(PRIYOMAN_LOGO_BASE64),
      'image/png',
      'priyoman-logo.png'
    );
  } catch (err) {
    return null;
  }
}

function sendOrderAlerts_(ss, o, itemsText, profit, orderDate, orderTime, pdfBlob) {
  var cfg = readKeyValues_(ss.getSheetByName('Settings'));
  var brand = String(cfg.brandName || 'PriyoMan');
  var cleanPhone = String(o.phone || '').replace(/\\D/g, '');
  var nowAlert = new Date();
  var alertDate = orderDate || o.orderDate || Utilities.formatDate(nowAlert, 'Asia/Dhaka', 'dd MMM yyyy');
  var alertTime = orderTime || o.orderTime || Utilities.formatDate(nowAlert, 'Asia/Dhaka', 'hh:mm a');
  var customerEmail = String(o.customerEmail || '').trim();
  var waReplyMsg =
    'Assalamu Alaikum ' + (o.customerName || 'Customer') + '\\n' +
    'Thank you for ordering from ' + brand + '!\\n' +
    'Order ID: ' + (o.orderId || '-') + '\\n' +
    'Date: ' + alertDate + ' | Time: ' + alertTime + '\\n' +
    'Items: ' + itemsText + '\\n' +
    'Total: Tk ' + Number(o.total || 0) + ' (' + (o.paymentMethod || 'COD') + ')\\n' +
    'Address: ' + (o.address || '-') + ', ' + (o.city || '-');
  var waCustomer = cleanPhone ? 'https://wa.me/' + cleanPhone + '?text=' + encodeURIComponent(waReplyMsg) : '';
  var sheetUrl = ss.getUrl();

  // 1) FREE Gmail HTML Alert + PDF Memo (reads admin email from Settings: adminAlertEmail or email)
  var emailFlag = String(cfg.orderAlertEmailEnabled || 'TRUE').trim().toUpperCase();
  var adminEmail = String(cfg.adminAlertEmail || cfg.email || '').trim();
  if (emailFlag !== 'FALSE' && adminEmail) {
    var subject = 'New Order ' + (o.orderId || '') + ' — ৳' + Number(o.total || 0) + ' (' + (o.customerName || 'Customer') + ')';
    var itemsRows = (o.items || []).map(function(i) {
      return '<tr>' +
        '<td style="padding:6px 8px;border-bottom:1px solid #eef1f5;">' + escapeHtml_(i.name) + ' (' + escapeHtml_(i.size) + ', ' + escapeHtml_(i.color) + ')</td>' +
        '<td style="padding:6px 8px;border-bottom:1px solid #eef1f5;text-align:center;">' + Number(i.quantity || 1) + '</td>' +
        '<td style="padding:6px 8px;border-bottom:1px solid #eef1f5;text-align:right;">৳' + (Number(i.price || 0) * Number(i.quantity || 1)) + '</td>' +
      '</tr>';
    }).join('');

    var logoBlob = getBrandLogoBlob_();
    var htmlBody =
      '<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;border:1px solid #e5e9f0;border-radius:12px;overflow:hidden;">' +
        '<div style="background:#141D2B;color:#ffffff;padding:16px 20px;">' +
          '<table style="border-collapse:collapse;"><tr>' +
            (logoBlob ? '<td style="padding-right:12px;vertical-align:middle;"><img src="cid:brandLogo" alt="' + escapeHtml_(brand) + '" width="42" height="42" style="display:block;border-radius:8px;border:1px solid #334155;" /></td>' : '') +
            '<td style="vertical-align:middle;">' +
              '<h2 style="margin:0;font-size:18px;">' + escapeHtml_(brand) + ' — New Order Alert!</h2>' +
              '<p style="margin:4px 0 0;color:#F98636;font-size:13px;font-weight:bold;">Order ID: ' + escapeHtml_(o.orderId || '-') + ' · ' + escapeHtml_(alertDate) + ' (' + escapeHtml_(alertTime) + ')</p>' +
            '</td>' +
          '</tr></table>' +
        '</div>' +
        '<div style="padding:18px 20px;color:#141D2B;font-size:13px;line-height:1.5;">' +
          '<p style="margin:0 0 8px;"><strong>Customer:</strong> ' + escapeHtml_(o.customerName || '-') + '</p>' +
          '<p style="margin:0 0 8px;"><strong>Phone:</strong> <a href="tel:' + escapeHtml_(o.phone || '') + '">' + escapeHtml_(o.phone || '-') + '</a></p>' +
          (customerEmail ? '<p style="margin:0 0 8px;"><strong>Gmail:</strong> ' + escapeHtml_(customerEmail) + ' <span style="color:#059669;font-size:11px;font-weight:bold;">(Auto PDF memo sent)</span></p>' : '') +
          '<p style="margin:0 0 8px;"><strong>Location:</strong> ' + escapeHtml_(o.city || '-') + ' (' + escapeHtml_(o.deliveryZone || '-') + ')</p>' +
          '<p style="margin:0 0 8px;"><strong>Address:</strong> ' + escapeHtml_(o.address || '-') + '</p>' +
          '<p style="margin:0 0 8px;"><strong>Payment:</strong> ' + escapeHtml_(o.paymentMethod || 'COD') + (o.trxId ? ' | TrxID: ' + escapeHtml_(o.trxId) : '') + '</p>' +
          (o.note ? '<p style="margin:0 0 8px;"><strong>Note:</strong> ' + escapeHtml_(o.note) + '</p>' : '') +
          '<table style="width:100%;border-collapse:collapse;margin:14px 0;font-size:12px;">' +
            '<thead><tr style="background:#f6f7f9;"><th style="padding:7px 8px;text-align:left;">Item</th><th style="padding:7px 8px;text-align:center;">Qty</th><th style="padding:7px 8px;text-align:right;">Price</th></tr></thead>' +
            '<tbody>' + itemsRows + '</tbody>' +
          '</table>' +
          '<div style="background:#fff7f0;border:1px solid #f5cfb0;border-radius:8px;padding:10px 12px;font-size:13px;">' +
            '<div>Subtotal: ৳' + Number(o.subtotal || 0) + ' | Discount: -৳' + Number(o.discount || 0) + ' | Delivery: ৳' + Number(o.deliveryFee || 0) + '</div>' +
            '<div style="margin-top:4px;font-size:16px;font-weight:bold;color:#141D2B;">Total Payable: ৳' + Number(o.total || 0) + '</div>' +
            '<div style="margin-top:2px;font-size:12px;color:#059669;font-weight:bold;">Estimated Profit: ৳' + Number(profit || 0) + '</div>' +
          '</div>' +
          (pdfBlob ? '<p style="margin:12px 0 0;font-size:12px;color:#475569;"><strong>PDF Receipt:</strong> Attached below as <code>' + escapeHtml_(pdfBlob.getName()) + '</code></p>' : '') +
          '<div style="margin-top:16px;">' +
            (waCustomer ? '<a href="' + waCustomer + '" style="display:inline-block;background:#16a34a;color:#fff;padding:9px 14px;border-radius:6px;text-decoration:none;font-weight:bold;margin-right:8px;">Send Memo on WhatsApp</a>' : '') +
            '<a href="' + sheetUrl + '" style="display:inline-block;background:#141D2B;color:#fff;padding:9px 14px;border-radius:6px;text-decoration:none;font-weight:bold;">Open Google Sheet</a>' +
          '</div>' +
        '</div>' +
      '</div>';

    var plainBody = brand + ' New Order: ' + (o.orderId || '') + '\\n' +
      'Date: ' + alertDate + ' | Time (12h): ' + alertTime + '\\n' +
      'Customer: ' + (o.customerName || '') + '\\n' +
      'Phone: ' + (o.phone || '') + '\\n' +
      (customerEmail ? 'Gmail: ' + customerEmail + '\\n' : '') +
      'Address: ' + (o.address || '') + ', ' + (o.city || '') + '\\n' +
      'Payment: ' + (o.paymentMethod || 'COD') + (o.trxId ? ' (' + o.trxId + ')' : '') + '\\n' +
      'Items: ' + itemsText + '\\n' +
      'Total: ৳' + Number(o.total || 0) + ' | Profit: ৳' + Number(profit || 0) + '\\n' +
      (waCustomer ? 'WhatsApp: ' + waCustomer + '\\n' : '') +
      'Sheet: ' + sheetUrl;

    var adminMailOptions = {
      to: adminEmail,
      subject: subject,
      body: plainBody,
      htmlBody: htmlBody,
      name: brand
    };
    if (customerEmail && /^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test(customerEmail)) {
      adminMailOptions.replyTo = customerEmail;
    }
    if (pdfBlob) adminMailOptions.attachments = [pdfBlob];
    if (logoBlob) adminMailOptions.inlineImages = { brandLogo: logoBlob };
    MailApp.sendEmail(adminMailOptions);
  }

  var shortAlertText =
    '🛍️ ' + brand + ' — NEW ORDER!\\n' +
    'ID: ' + (o.orderId || '-') + '\\n' +
    'Date: ' + alertDate + ' | ' + alertTime + '\\n' +
    'Customer: ' + (o.customerName || '-') + '\\n' +
    'Phone: ' + (o.phone || '-') + '\\n' +
    (customerEmail ? 'Gmail: ' + customerEmail + '\\n' : '') +
    'Location: ' + (o.city || '-') + '\\n' +
    'Address: ' + (o.address || '-') + '\\n' +
    'Payment: ' + (o.paymentMethod || 'COD') + (o.trxId ? ' (' + o.trxId + ')' : '') + '\\n' +
    'Items: ' + itemsText + '\\n' +
    'Total: ৳' + Number(o.total || 0) + ' (Profit: ৳' + Number(profit || 0) + ')' +
    (waCustomer ? '\\nWhatsApp: https://wa.me/' + cleanPhone : '');

  // 2) Optional FREE Telegram Instant Phone Push Alert (100% free & unlimited!)
  var tgToken = String(cfg.telegramBotToken || '').trim();
  var tgChatId = String(cfg.telegramChatId || '').trim();
  if (tgToken && tgChatId) {
    UrlFetchApp.fetch('https://api.telegram.org/bot' + encodeURIComponent(tgToken) + '/sendMessage', {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({
        chat_id: tgChatId,
        text: shortAlertText,
        disable_web_page_preview: true
      }),
      muteHttpExceptions: true
    });
  }

  // 3) Optional FREE WhatsApp Alert to Owner via CallMeBot (leave blank to disable)
  var cbPhone = String(cfg.callmebotPhone || '').replace(/\\D/g, '');
  var cbKey = String(cfg.callmebotApiKey || '').trim();
  if (cbPhone && cbKey) {
    var cbUrl = 'https://api.callmebot.com/whatsapp.php?phone=' + encodeURIComponent(cbPhone) +
      '&text=' + encodeURIComponent(shortAlertText) +
      '&apikey=' + encodeURIComponent(cbKey);
    UrlFetchApp.fetch(cbUrl, { muteHttpExceptions: true });
  }
}

function buildOrderReceiptPdfBlob_(ss, o, orderDate, orderTime, paymentStatus) {
  var cfg = readKeyValues_(ss.getSheetByName('Settings'));
  var brand = String(cfg.brandName || 'PriyoMan');
  var tagline = String(cfg.tagline || 'Wear Your Confidence');
  var shopEmail = String(cfg.email || cfg.adminAlertEmail || '').trim();
  var shopPhone = String(cfg.phoneDisplay || '+880 1604-340801');
  var shopAddress = String(cfg.address || 'Rahim Mansion, Ground Floor, Ideal School Road, Bhairab Bazar, Bangladesh');
  var zoneLabel = String(o.deliveryZone || '') === 'inside_bhairab' ? 'Inside Bhairab' : 'Outside Bhairab';
  var safeOrderId = String(o.orderId || 'ORDER').replace(/[^a-zA-Z0-9_-]/g, '');

  var itemsRows = (o.items || []).map(function(i, idx) {
    var qty = Number(i.quantity || 1);
    var price = Number(i.price || 0);
    var lineTotal = price * qty;
    var rowBg = idx % 2 === 1 ? '#f8fafc' : '#ffffff';
    return '<tr style="background:' + rowBg + ';">' +
      '<td style="padding:10px 10px;border-bottom:1px solid #e2e8f0;font-size:12px;">' +
        '<strong>' + escapeHtml_(i.name) + '</strong>' +
        (i.sku ? '<div style="font-size:10px;color:#64748b;">Code: ' + escapeHtml_(i.sku) + '</div>' : '') +
        '<div style="font-size:10px;color:#475569;">Size: ' + escapeHtml_(i.size || '-') + ' | Color: ' + escapeHtml_(i.color || '-') + '</div>' +
      '</td>' +
      '<td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;text-align:center;font-size:12px;">' + qty + '</td>' +
      '<td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;text-align:right;font-size:12px;">Tk ' + price + '</td>' +
      '<td style="padding:10px 10px;border-bottom:1px solid #e2e8f0;text-align:right;font-size:12px;font-weight:bold;">Tk ' + lineTotal + '</td>' +
    '</tr>';
  }).join('');

  var discountRow = Number(o.discount || 0) > 0
    ? '<tr><td style="padding:4px 0;color:#047857;font-size:12px;">Discount' + (o.promoCode ? ' (' + escapeHtml_(o.promoCode) + ')' : '') + '</td><td style="padding:4px 0;text-align:right;color:#047857;font-size:12px;font-weight:bold;">-Tk ' + Number(o.discount || 0) + '</td></tr>'
    : '';

  var pageSizeCfg = String(cfg.memoPageSize || 'auto').trim().toLowerCase();
  var pageCss = 'size: auto; margin: 10mm;';
  if (pageSizeCfg === 'a4') pageCss = 'size: A4; margin: 12mm;';
  else if (pageSizeCfg === 'a5') pageCss = 'size: A5; margin: 8mm;';
  else if (pageSizeCfg === 'letter') pageCss = 'size: letter; margin: 12mm;';
  else if (pageSizeCfg === '80mm' || pageSizeCfg === 'thermal80') pageCss = 'size: 80mm auto; margin: 4mm;';
  else if (pageSizeCfg === '58mm' || pageSizeCfg === 'thermal58') pageCss = 'size: 58mm auto; margin: 3mm;';

  var pdfHtml =
    '<!DOCTYPE html><html><head><meta charset="UTF-8" />' +
    '<style>' +
      '@page { ' + pageCss + ' }' +
      'body { font-family: Arial, Helvetica, sans-serif; color: #141D2B; margin: 0; padding: 0; font-size: 12px; line-height: 1.5; }' +
    '</style></head><body>' +
      '<div style="border:1px solid #d7dee8;border-radius:10px;overflow:hidden;">' +
        '<div style="background:#141D2B;color:#ffffff;padding:20px 24px;">' +
          '<table style="width:100%;border-collapse:collapse;"><tr>' +
            '<td style="vertical-align:middle;width:58px;padding-right:12px;">' +
              '<img src="data:image/png;base64,' + PRIYOMAN_LOGO_BASE64 + '" alt="' + escapeHtml_(brand) + '" width="50" height="50" style="display:block;border-radius:8px;border:1px solid #334155;" />' +
            '</td>' +
            '<td style="vertical-align:middle;">' +
              '<div style="font-size:24px;font-weight:bold;letter-spacing:0.3px;">' + escapeHtml_(brand) + '</div>' +
              '<div style="font-size:11px;color:#cbd5e1;margin-top:2px;">' + escapeHtml_(tagline) + ' | Official Order Receipt / Memo</div>' +
            '</td>' +
            '<td style="vertical-align:middle;text-align:right;">' +
              '<div style="display:inline-block;background:#F98636;color:#0E1520;font-size:12px;font-weight:bold;padding:5px 12px;border-radius:6px;">Order ID: ' + escapeHtml_(o.orderId || '-') + '</div>' +
              '<div style="font-size:11px;color:#e2e8f0;margin-top:6px;">Date: ' + escapeHtml_(orderDate || '-') + '</div>' +
              '<div style="font-size:11px;color:#e2e8f0;">Time (12h): ' + escapeHtml_(orderTime || '-') + '</div>' +
            '</td>' +
          '</tr></table>' +
        '</div>' +

        '<div style="padding:20px 24px;">' +
          '<table style="width:100%;border-collapse:collapse;margin-bottom:18px;border:1px solid #e2e8f0;background:#f8fafc;"><tr>' +
            '<td style="width:55%;padding:12px 14px;vertical-align:top;border-right:1px solid #e2e8f0;">' +
              '<div style="font-size:10px;font-weight:bold;color:#64748b;text-transform:uppercase;margin-bottom:4px;">Customer Details</div>' +
              '<div style="font-size:14px;font-weight:bold;color:#141D2B;">' + escapeHtml_(o.customerName || '-') + '</div>' +
              '<div style="font-size:12px;color:#334155;margin-top:2px;">Phone: ' + escapeHtml_(o.phone || '-') + '</div>' +
              (o.customerEmail ? '<div style="font-size:11px;color:#334155;">Email: ' + escapeHtml_(o.customerEmail) + '</div>' : '') +
              '<div style="font-size:12px;color:#334155;margin-top:2px;">Address: ' + escapeHtml_(o.address || '-') + ', ' + escapeHtml_(o.city || '-') + '</div>' +
              (o.note ? '<div style="font-size:11px;color:#64748b;margin-top:4px;">Note: ' + escapeHtml_(o.note) + '</div>' : '') +
            '</td>' +
            '<td style="width:45%;padding:12px 14px;vertical-align:top;">' +
              '<div style="font-size:10px;font-weight:bold;color:#64748b;text-transform:uppercase;margin-bottom:4px;">Order &amp; Payment</div>' +
              '<div style="font-size:12px;color:#334155;"><strong>Delivery Zone:</strong> ' + escapeHtml_(zoneLabel) + '</div>' +
              '<div style="font-size:12px;color:#334155;margin-top:2px;"><strong>Payment Method:</strong> ' + escapeHtml_(o.paymentMethod || 'COD') + '</div>' +
              (o.trxId ? '<div style="font-size:12px;color:#334155;margin-top:2px;"><strong>TrxID:</strong> ' + escapeHtml_(o.trxId) + '</div>' : '') +
              '<div style="font-size:12px;color:#334155;margin-top:2px;"><strong>Payment Status:</strong> ' + escapeHtml_(paymentStatus || 'Unpaid') + '</div>' +
            '</td>' +
          '</tr></table>' +

          '<table style="width:100%;border-collapse:collapse;border:1px solid #e2e8f0;margin-bottom:18px;">' +
            '<thead><tr style="background:#141D2B;color:#ffffff;">' +
              '<th style="padding:9px 10px;text-align:left;font-size:11px;">Product Details</th>' +
              '<th style="padding:9px 8px;text-align:center;font-size:11px;width:55px;">Qty</th>' +
              '<th style="padding:9px 8px;text-align:right;font-size:11px;width:85px;">Unit Price</th>' +
              '<th style="padding:9px 10px;text-align:right;font-size:11px;width:95px;">Line Total</th>' +
            '</tr></thead>' +
            '<tbody>' + itemsRows + '</tbody>' +
          '</table>' +

          '<table style="width:100%;border-collapse:collapse;margin-bottom:16px;"><tr>' +
            '<td style="width:52%;vertical-align:bottom;padding-right:16px;">' +
              '<div style="background:#fef2f2;border:1px solid #fecaca;border-radius:6px;padding:10px 12px;font-size:11px;color:#991b1b;">' +
                '<strong>Return Policy:</strong> To return any product, the delivery charge must be paid by the customer.' +
              '</div>' +
            '</td>' +
            '<td style="width:48%;vertical-align:top;">' +
              '<div style="background:#fff7f0;border:1px solid #f5cfb0;border-radius:8px;padding:12px 14px;">' +
                '<table style="width:100%;border-collapse:collapse;">' +
                  '<tr><td style="padding:4px 0;font-size:12px;color:#334155;">Subtotal</td><td style="padding:4px 0;text-align:right;font-size:12px;font-weight:bold;">Tk ' + Number(o.subtotal || 0) + '</td></tr>' +
                  discountRow +
                  '<tr><td style="padding:4px 0;font-size:12px;color:#334155;">Delivery (' + escapeHtml_(zoneLabel) + ')</td><td style="padding:4px 0;text-align:right;font-size:12px;font-weight:bold;">' + (Number(o.deliveryFee || 0) === 0 ? 'Free' : 'Tk ' + Number(o.deliveryFee || 0)) + '</td></tr>' +
                  '<tr><td style="padding:8px 0 0;border-top:1px solid #f5cfb0;font-size:15px;font-weight:bold;color:#141D2B;">Total Payable</td><td style="padding:8px 0 0;border-top:1px solid #f5cfb0;text-align:right;font-size:16px;font-weight:bold;color:#141D2B;">Tk ' + Number(o.total || 0) + '</td></tr>' +
                '</table>' +
              '</div>' +
            '</td>' +
          '</tr></table>' +

          '<div style="margin-top:14px;padding-top:12px;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;text-align:center;">' +
            '<strong style="color:#141D2B;">' + escapeHtml_(brand) + ' Support Team</strong>' +
            (shopEmail ? ' | ' + escapeHtml_(shopEmail) : '') +
            ' | ' + escapeHtml_(shopPhone) + '<br/>' +
            escapeHtml_(shopAddress) + '<br/>' +
            '<span style="color:#94a3b8;">Thank you for shopping with ' + escapeHtml_(brand) + '!</span>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</body></html>';

  var fileName = brand.replace(/[^a-zA-Z0-9]/g, '') + '-Receipt-' + safeOrderId + '.pdf';
  return Utilities.newBlob(pdfHtml, 'text/html', fileName.replace(/\\.pdf$/, '.html'))
    .getAs('application/pdf')
    .setName(fileName);
}

function sendCustomerReceiptEmail_(ss, o, orderDate, orderTime, paymentStatus, pdfBlob) {
  var toEmail = String(o.customerEmail || '').trim();
  if (!toEmail || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$/.test(toEmail)) return;

  var cfg = readKeyValues_(ss.getSheetByName('Settings'));
  var brand = String(cfg.brandName || 'PriyoMan');
  var tagline = String(cfg.tagline || 'Wear Your Confidence');
  var adminEmail = String(cfg.adminAlertEmail || cfg.email || '').trim();
  var shopPhone = String(cfg.phoneDisplay || '+880 1604-340801');
  var shopWaDigits = String(cfg.whatsapp || '8801604340801').replace(/\\D/g, '');
  var shopAddress = String(cfg.address || 'Rahim Mansion, Ground Floor, Ideal School Road, Bhairab Bazar, Bangladesh');
  var zoneLabel = String(o.deliveryZone || '') === 'inside_bhairab' ? 'Inside Bhairab' : 'Outside Bhairab';

  var subject = brand + ' Order Receipt — ' + (o.orderId || '');
  var itemsRows = (o.items || []).map(function(i) {
    var lineTotal = Number(i.price || 0) * Number(i.quantity || 1);
    return '<tr>' +
      '<td style="padding:8px;border-bottom:1px solid #eef1f5;">' + escapeHtml_(i.name) +
        '<div style="font-size:11px;color:#64748b;">Size: ' + escapeHtml_(i.size) + ' · Color: ' + escapeHtml_(i.color) + '</div>' +
      '</td>' +
      '<td style="padding:8px;border-bottom:1px solid #eef1f5;text-align:center;">' + Number(i.quantity || 1) + '</td>' +
      '<td style="padding:8px;border-bottom:1px solid #eef1f5;text-align:right;font-weight:bold;">৳' + lineTotal + '</td>' +
    '</tr>';
  }).join('');

  var discountRow = Number(o.discount || 0) > 0
    ? '<div style="color:#047857;margin-top:3px;">Discount' + (o.promoCode ? ' (' + escapeHtml_(o.promoCode) + ')' : '') + ': <strong>-৳' + Number(o.discount || 0) + '</strong></div>'
    : '';

  var logoBlob = getBrandLogoBlob_();
  var htmlBody =
    '<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;border:1px solid #e5e9f0;border-radius:12px;overflow:hidden;background:#ffffff;">' +
      '<div style="background:#141D2B;color:#ffffff;padding:20px 22px;">' +
        '<table style="border-collapse:collapse;"><tr>' +
          (logoBlob ? '<td style="padding-right:12px;vertical-align:middle;"><img src="cid:brandLogo" alt="' + escapeHtml_(brand) + '" width="46" height="46" style="display:block;border-radius:8px;border:1px solid #334155;" /></td>' : '') +
          '<td style="vertical-align:middle;">' +
            '<div style="font-size:20px;font-weight:bold;">' + escapeHtml_(brand) + '</div>' +
            '<div style="font-size:12px;color:#cbd5e1;margin-top:2px;">' + escapeHtml_(tagline) + ' · Official Order Memo</div>' +
            '<div style="margin-top:8px;display:inline-block;background:#F98636;color:#0E1520;font-size:12px;font-weight:bold;padding:4px 10px;border-radius:6px;">Order ID: ' + escapeHtml_(o.orderId || '-') + '</div>' +
          '</td>' +
        '</tr></table>' +
      '</div>' +
      '<div style="padding:20px 22px;color:#141D2B;font-size:13px;line-height:1.55;">' +
        '<p style="margin:0 0 12px;">Assalamu Alaikum <strong>' + escapeHtml_(o.customerName || 'Customer') + '</strong>,<br/>Thank you for ordering from ' + escapeHtml_(brand) + '! ' + (pdfBlob ? 'Your official PDF receipt/memo is attached with this email.' : 'Here is your order memo:') + '</p>' +
        '<table style="width:100%;border-collapse:collapse;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;margin-bottom:14px;font-size:12px;">' +
          '<tr>' +
            '<td style="padding:9px 12px;border-right:1px solid #e2e8f0;width:50%;"><strong>Order Date:</strong><br/>' + escapeHtml_(orderDate || '-') + '</td>' +
            '<td style="padding:9px 12px;width:50%;"><strong>Time (12h):</strong><br/>' + escapeHtml_(orderTime || '-') + '</td>' +
          '</tr>' +
        '</table>' +
        '<div style="background:#f6f7f9;border-radius:8px;padding:12px;font-size:12px;color:#334155;margin-bottom:14px;">' +
          '<div><strong style="color:#141D2B;">Phone:</strong> ' + escapeHtml_(o.phone || '-') + '</div>' +
          '<div><strong style="color:#141D2B;">Address:</strong> ' + escapeHtml_(o.address || '-') + ', ' + escapeHtml_(o.city || '-') + '</div>' +
          '<div><strong style="color:#141D2B;">Delivery Zone:</strong> ' + escapeHtml_(zoneLabel) + '</div>' +
          '<div><strong style="color:#141D2B;">Payment:</strong> ' + escapeHtml_(o.paymentMethod || 'COD') + (o.trxId ? ' (TrxID: ' + escapeHtml_(o.trxId) + ')' : '') + ' · ' + escapeHtml_(paymentStatus || 'Unpaid') + '</div>' +
          (o.note ? '<div><strong style="color:#141D2B;">Note:</strong> ' + escapeHtml_(o.note) + '</div>' : '') +
        '</div>' +
        '<table style="width:100%;border-collapse:collapse;margin-bottom:14px;font-size:12px;">' +
          '<thead><tr style="background:#141D2B;color:#ffffff;"><th style="padding:8px;text-align:left;">Item</th><th style="padding:8px;text-align:center;">Qty</th><th style="padding:8px;text-align:right;">Total</th></tr></thead>' +
          '<tbody>' + itemsRows + '</tbody>' +
        '</table>' +
        '<div style="background:#fff7f0;border:1px solid #f5cfb0;border-radius:8px;padding:12px;font-size:13px;">' +
          '<div>Subtotal: <strong>৳' + Number(o.subtotal || 0) + '</strong></div>' +
          discountRow +
          '<div style="margin-top:3px;">Delivery (' + escapeHtml_(zoneLabel) + '): <strong>' + (Number(o.deliveryFee || 0) === 0 ? 'Free' : '৳' + Number(o.deliveryFee || 0)) + '</strong></div>' +
          '<div style="margin-top:8px;padding-top:8px;border-top:1px solid #f5cfb0;font-size:17px;font-weight:bold;color:#141D2B;">Total Payable: ৳' + Number(o.total || 0) + '</div>' +
        '</div>' +
        '<div style="margin-top:14px;font-size:11px;color:#b91c1c;background:#fef2f2;border:1px solid #fecaca;padding:8px 10px;border-radius:6px;">' +
          'কোন কারণে প্রোডাক্ট রিটার্ন করতে চাইলে ডেলিভারি চার্জ দিয়ে রিটার্ন করতে হবে।' +
        '</div>' +
        '<div style="margin-top:16px;">' +
          '<a href="https://wa.me/' + shopWaDigits + '?text=' + encodeURIComponent('Hi ' + brand + ', I have a question about order ' + (o.orderId || '')) + '" style="display:inline-block;background:#16a34a;color:#ffffff;padding:9px 14px;border-radius:6px;text-decoration:none;font-weight:bold;font-size:12px;">Contact on WhatsApp</a>' +
        '</div>' +
        '<div style="margin-top:18px;padding-top:12px;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;">' +
          '<strong>Support Team - ' + escapeHtml_(brand) + '</strong>' + (adminEmail ? ' · ' + escapeHtml_(adminEmail) : '') + ' · ' + escapeHtml_(shopPhone) + '<br/>' + escapeHtml_(shopAddress) +
        '</div>' +
      '</div>' +
    '</div>';

  var itemsPlain = (o.items || []).map(function(i) {
    return '- ' + i.name + ' (' + i.size + ', ' + i.color + ') x' + i.quantity + ' = Tk ' + (Number(i.price || 0) * Number(i.quantity || 1));
  }).join('\\n');

  var plainBody = brand + ' — Official Order Memo\\n' +
    'Order ID: ' + (o.orderId || '-') + '\\n' +
    'Order Date: ' + (orderDate || '-') + '\\n' +
    'Order Time (12h): ' + (orderTime || '-') + '\\n\\n' +
    'Customer: ' + (o.customerName || '-') + '\\n' +
    'Phone: ' + (o.phone || '-') + '\\n' +
    'Address: ' + (o.address || '-') + ', ' + (o.city || '-') + '\\n' +
    'Payment: ' + (o.paymentMethod || 'COD') + (o.trxId ? ' (TrxID: ' + o.trxId + ')' : '') + ' | ' + (paymentStatus || 'Unpaid') + '\\n\\n' +
    'Items:\\n' + itemsPlain + '\\n\\n' +
    'Subtotal: Tk ' + Number(o.subtotal || 0) + '\\n' +
    (Number(o.discount || 0) > 0 ? 'Discount: -Tk ' + Number(o.discount || 0) + '\\n' : '') +
    'Delivery (' + zoneLabel + '): Tk ' + Number(o.deliveryFee || 0) + '\\n' +
    'Total Payable: Tk ' + Number(o.total || 0) + '\\n\\n' +
    (pdfBlob ? 'Your PDF receipt/memo is attached to this email.\\n\\n' : '') +
    'Need help? WhatsApp: https://wa.me/' + shopWaDigits + '\\n' +
    'Support Team - ' + brand + (adminEmail ? ' (' + adminEmail + ')' : '') + '\\n' +
    shopAddress;

  var mailOptions = {
    to: toEmail,
    subject: subject,
    body: plainBody,
    htmlBody: htmlBody,
    name: 'Support Team - ' + brand
  };
  if (adminEmail) mailOptions.replyTo = adminEmail;
  if (pdfBlob) mailOptions.attachments = [pdfBlob];
  if (logoBlob) mailOptions.inlineImages = { brandLogo: logoBlob };
  MailApp.sendEmail(mailOptions);
}

function testOrderAlert() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var now = new Date();
  var d = Utilities.formatDate(now, 'Asia/Dhaka', 'dd MMM yyyy');
  var t = Utilities.formatDate(now, 'Asia/Dhaka', 'hh:mm a');
  var sample = {
    orderId: 'PM-TEST01',
    customerName: 'Test Customer',
    phone: '+8801604340801',
    customerEmail: '',
    address: 'Rahim Mansion, Bhairab Bazar',
    city: 'Bhairab, Kishoreganj, Dhaka',
    deliveryZone: 'inside_bhairab',
    paymentMethod: 'COD',
    items: [{ name: 'Signature Fleece Hoodie', size: 'L', color: 'Black', quantity: 1, price: 1650 }],
    subtotal: 1650,
    discount: 0,
    deliveryFee: 30,
    total: 1680,
    note: 'This is a test alert from PriyoMan!'
  };
  var pdfBlob = null;
  try {
    pdfBlob = buildOrderReceiptPdfBlob_(ss, sample, d, t, 'Unpaid');
  } catch (err) {
    Logger.log('Test PDF failed: ' + err);
  }
  sendOrderAlerts_(ss, sample, 'Signature Fleece Hoodie (L, Black) x1', 670, d, t, pdfBlob);
}
`;
