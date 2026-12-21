# PriyoMan — Google Sheets Driven Online Storefront

A fast, professional, mobile-friendly, 100% free clothing shop built for **GitHub Pages / Vercel / Netlify** and powered completely by **one Google Sheet + Apps Script** (including full business profit & expense accounting!).

## What Is Automatically Created in Your Google Sheet
Run `setupPriyoManSheet` once inside `Extensions → Apps Script` (using [`google-apps-script/Code.gs`](./google-apps-script/Code.gs)):
1. **Dashboard** — Automatic Sales Revenue, Product Cost (COGS), Expenses, **Net Profit**, Total Stock Value, and Low-Stock alerts.
2. **Inventory** — Easy 1-row-per-variant format (`SKU | ProductName | Category | Subcategory | Color | ColorHex | Size | Stock | BuyCost | SellPrice | ComparePrice | ImageURL`).
3. **Banners** — Superfast hero banner slider images, mobile image, titles, subtitles, button text, and target category.
4. **Orders** — Website orders auto-saved with **Product Cost, Net Profit**, and **automatic Stock deduction** from `Inventory`!
5. **Expenses** — Daily business expenses (Ads, Rent, Packaging, Courier, Salary).
6. **PromoCodes** — Percent, fixed BDT, or free-delivery discount codes.
7. **Settings** — Brand name, WhatsApp, phone, address, bKash/Nagad numbers, delivery fees, and top announcement.

## Recommended Image Sizes
| Placement | Best Size (px) | Format / Limit | Sheet Column |
| :--- | :--- | :--- | :--- |
| Desktop Hero Banner | `1600 × 700 px` | WebP / JPG (`< 250 KB`) | `Banners → ImageURL` |
| Mobile Hero Banner (optional) | `1080 × 1080 px` | WebP / JPG (`< 150 KB`) | `Banners → MobileImageURL` |
| Product Photo | `900 × 1125 px` or `1000 × 1000 px` | WebP / JPG (`< 150 KB`) | `Inventory → ImageURL` |
| Brand Logo | `512 × 512 px` | PNG (`< 80 KB`) | `public/assets/` |

Both **Google Drive share links** and **GitHub image links** are automatically converted into fast direct CDN URLs.
