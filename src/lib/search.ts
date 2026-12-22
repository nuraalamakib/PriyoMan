import { Product } from '../types/store';

// Convert Bangla digits (০-৯) to ASCII digits (0-9) for price, GSM, and SKU search
const BN_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

// Cross-language Bangla / Banglish -> English keyword synonyms for PriyoMan apparel
const SYNONYM_GROUPS: string[][] = [
  ['hoodie', 'hoodies', 'হুডি', 'হুডী', 'hudi', 'hoody'],
  ['sweatshirt', 'sweatshirts', 'সোয়েটশার্ট', 'সোয়েটশার্ট', 'সুইটশার্ট'],
  ['t-shirt', 'tshirt', 'tee', 'tees', 'টি-শার্ট', 'টিশার্ট', 'টি শার্ট', 'গেঞ্জি', 'genji'],
  ['polo', 'পোলো', 'পলো', 'কলার'],
  ['winter', 'শীত', 'শীতের', 'উইন্টার', 'sit', 'sheet'],
  ['summer', 'গরম', 'গরমের', 'সামার', 'gorom'],
  ['jacket', 'জ্যাকেট', 'jeket'],
  ['pant', 'pants', 'jogger', 'joggers', 'cargo', 'প্যান্ট', 'জগার', 'কার্গো', 'ট্রাউজার'],
  ['cap', 'ক্যাপ', 'টুপি', 'tupi'],
  ['shirt', 'শার্ট'],
  ['panjabi', 'পাঞ্জাবি', 'পাঞ্জাবী'],
  ['cotton', 'কটন', 'সুতি', 'suti'],
  ['fleece', 'ফ্লিস', 'ফ্লীস'],
  ['jersey', 'জার্সি'],
  ['black', 'কালো', 'kalo', 'jet'],
  ['white', 'সাদা', 'sada', 'chalk', 'cream', 'off'],
  ['blue', 'navy', 'নীল', 'নিল', 'nil', 'নেভি', 'আকাশী', 'ice'],
  ['grey', 'gray', 'ধূসর', 'ছাই', 'গ্রে', 'ash', 'charcoal'],
  ['red', 'maroon', 'লাল', 'lal', 'মেরুন', 'খয়েরি'],
  ['green', 'olive', 'teal', 'সবুজ', 'sobuj', 'অলিভ', 'টিল'],
  ['brown', 'coffee', 'বাদামী', 'বাদামি', 'ব্রাউন', 'কফি', 'badami'],
  ['plum', 'purple', 'বেগুনি', 'পার্পল', 'প্লাম'],
  ['orange', 'ember', 'কমলা', 'অরেঞ্জ'],
  ['yellow', 'mustard', 'হলুদ', 'মাস্টার্ড'],
  ['pink', 'গোলাপি', 'পিংক'],
  ['small', 'স্মল', 'ছোট'],
  ['medium', 'মিডিয়াম', 'মিডিয়াম', 'মাঝারি'],
  ['large', 'লার্জ', 'বড়', 'বড়'],
  ['free size', 'freesize', 'ফ্রি সাইজ', 'ফ্রিসাইজ'],
  ['new', 'নতুন', 'notun'],
  ['sale', 'offer', 'discount', 'অফার', 'ছাড়', 'ছাড়', 'সেল'],
];

const STOP_WORDS = new Set(['size', 'সাইজ', 'color', 'colour', 'রং', 'রঙ', 'কালার', 'price', 'দাম', 'টাকা', 'tk', 'bdt', 'for', 'এর']);

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[০-৯]/g, (d) => BN_DIGITS[d] || d)
    .replace(/['"`’‘]/g, '')
    .trim();
}

function expandToken(token: string): string[] {
  const expanded = new Set<string>([token]);
  // Handle single-letter Bangla size aliases
  if (token === 'এস') expanded.add('s');
  if (token === 'এম') expanded.add('m');
  if (token === 'এল') expanded.add('l');
  if (token === 'এক্সএল') expanded.add('xl');
  if (token === 'ডাবলএক্সএল' || token === 'xxl') expanded.add('xxl');

  for (const group of SYNONYM_GROUPS) {
    if (group.some((term) => term === token || (token.length >= 2 && term.includes(token)))) {
      for (const term of group) expanded.add(term);
    }
  }
  return Array.from(expanded);
}

export function matchesProductSearch(product: Product, rawQuery: string): boolean {
  const normalized = normalizeText(rawQuery);
  if (!normalized) return true;

  const tokens = normalized
    .split(/[\s,]+/)
    .map((t) => t.trim())
    .filter((t) => t && !STOP_WORDS.has(t));

  if (tokens.length === 0) return true;

  const sizes = Array.from(new Set(product.variants.map((v) => normalizeText(v.size))));
  const inStockSizes = Array.from(
    new Set(product.variants.filter((v) => v.stock > 0).map((v) => normalizeText(v.size)))
  );
  const colors = Array.from(new Set(product.variants.map((v) => normalizeText(v.color))));
  const skus = product.variants.map((v) => normalizeText(v.sku));

  const haystackText = normalizeText(
    [
      product.name,
      product.category,
      product.subcategory,
      product.fabric,
      product.gsm || '',
      product.badge || '',
      product.description || '',
      String(product.minPrice),
      String(product.maxPrice),
      ...colors,
      ...skus,
    ].join(' ')
  );

  // Also expand haystack with Bangla/English aliases so searching works either direction
  const tokenSet = new Set(haystackText.split(/[^a-z0-9\u0980-\u09FF-]+/i).filter(Boolean));
  const extraMatches = new Set<string>();
  for (const group of SYNONYM_GROUPS) {
    if (group.some((g) => haystackText.includes(g))) {
      for (const g of group) extraMatches.add(g);
    }
  }

  return tokens.every((tok) => {
    // Exact size matching so searching "s" or "m" doesn't falsely match every word containing "s" or "m"
    if (['s', 'm', 'l', 'xl', 'xxl', 'xs'].includes(tok)) {
      return inStockSizes.includes(tok) || sizes.includes(tok);
    }

    const candidates = expandToken(tok);
    return candidates.some((cand) => {
      if (['s', 'm', 'l', 'xl', 'xxl', 'xs'].includes(cand)) {
        return inStockSizes.includes(cand) || sizes.includes(cand);
      }
      return (
        haystackText.includes(cand) ||
        tokenSet.has(cand) ||
        extraMatches.has(cand) ||
        sizes.some((sz) => sz.includes(cand))
      );
    });
  });
}
