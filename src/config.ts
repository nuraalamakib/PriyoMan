/**
 * PriyoMan Store Configuration
 * -----------------------------------------------------------
 * No coding skill required!
 * After deploying your Google Apps Script as a Web App,
 * paste your Web App URL inside APPS_SCRIPT_URL below before
 * uploading this project to GitHub Pages (or paste it directly
 * inside the website's "Sheet Setup" panel to test instantly).
 */
export const STORE_CONFIG = {
  brandName: 'PriyoMan',
  tagline: 'Wear Your Confidence',
  subtitle: 'Premium Fashion | Modern Lifestyle · Made from Bangladesh',
  logoPath: './assets/aistudio/image_db6ff084.png',

  // Paste your Google Apps Script Web App URL here:
  // Example: 'https://script.google.com/macros/s/AKfycb.../exec'
  APPS_SCRIPT_URL: 'https://script.google.com/macros/s/AKfycbwhiiP1e2ucB2TMKdF5zCVysLwzPGFDNdpuEsqh8n9aAlP0g1oLqDyLHDkOoL6Kc_ik/exec',

  // Contact & Display Center (overridable from Google Sheet "Settings" tab)
  whatsappDigits: '8801604340801',
  phoneDisplay: '+880 1604-340801',
  email: 'priyomanfashionbrand21@gmail.com',
  tiktokHandle: 'priyoman.brand',
  address: 'Rahim Mansion, Ground Floor, Ideal School Road, Bhairab Bazar, Bangladesh',
  communityNote: '5.3K+ followers · 100% recommend',

  // Currency & Delivery rules (BDT)
  currencySymbol: '৳',
  insideBhairabFee: 30,
  outsideBhairabFee: 130,
  freeDeliveryThreshold: 2500,

  // Announcement bar text (overridable from Google Sheet "Settings" tab)
  announcement: 'Winter Hoodie Drop · Inside Bhairab ৳30 · Outside ৳130 · Free delivery over ৳2,500',

  // Floating ticker strip under Hero Banner (separate items with | )
  tickerItems:
    'PriyoMan Winter Drop | Live Google Sheet Stock | Made from Bangladesh | Cash on Delivery Nationwide | Inside Bhairab ৳30 · Outside ৳130 | Bhairab Bazar Display Center',

  // About & Footer content (all overridable from Google Sheet "Settings" tab)
  aboutTitle: 'Crafted for everyday confidence, straight from Bangladesh.',
  aboutText:
    'PriyoMan brings together durable heavyweight fleece, enzyme-washed cotton tees, and tailored modern essentials designed for lasting comfort and style.',
  facebookUrl: 'https://www.facebook.com/priyomanbrand',
  instagramUrl: 'https://www.instagram.com/priyomanbrand/',
  tiktokUrl: 'https://www.tiktok.com/@priyoman.brand',
  youtubeUrl: '',
  footerText: 'Wear Your Confidence · Quality everyday essentials crafted in Bangladesh.',
  copyrightText: `© ${new Date().getFullYear()} PriyoMan. All rights reserved.`,
};

export const LOCAL_STORAGE_KEYS = {
  cart: 'priyoman_cart_v2',
  scriptUrl: 'priyoman_apps_script_url_v4',
  cache: 'priyoman_sheet_cache_v4',
  promo: 'priyoman_active_promo_v2',
};
