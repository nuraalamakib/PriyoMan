import { useState } from 'react';
import {
  X,
  Copy,
  Check,
  Download,
  RefreshCw,
  Database,
  Code2,
  FileSpreadsheet,
  Image as ImageIcon,
} from 'lucide-react';
import {
  APPS_SCRIPT_CODE,
  generateBannersCSV,
  generateInventoryCSV,
  generateOffersCSV,
  generatePromosCSV,
  getActiveAppsScriptUrl,
  saveAppsScriptUrl,
} from '../lib/sheets';

interface SheetSetupModalProps {
  open: boolean;
  onClose: () => void;
  dataSource: 'default' | 'sheet' | 'cache';
  productCount: number;
  variantCount: number;
  bannerCount: number;
  offerCount: number;
  promoCount: number;
  onSyncUrl: (url: string) => Promise<void>;
  onResetDefault: () => void;
}

function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function SheetSetupModal({
  open,
  onClose,
  dataSource,
  productCount,
  variantCount,
  bannerCount,
  offerCount,
  promoCount,
  onSyncUrl,
  onResetDefault,
}: SheetSetupModalProps) {
  const [tab, setTab] = useState<'connect' | 'script' | 'templates' | 'images'>('connect');
  const [urlInput, setUrlInput] = useState(() => getActiveAppsScriptUrl());
  const [syncing, setSyncing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleConnect = async () => {
    setFeedback(null);
    const trimmed = urlInput.trim();
    if (!trimmed || !trimmed.startsWith('https://')) {
      setFeedback({
        type: 'err',
        text: 'Please paste a valid Google Apps Script Web App URL starting with https://script.google.com/...',
      });
      return;
    }
    setSyncing(true);
    try {
      saveAppsScriptUrl(trimmed);
      await onSyncUrl(trimmed);
      setFeedback({
        type: 'ok',
        text: 'Connected! Banners, Inventory variants, Categories, Promo Codes, and Settings are now live.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to reach that URL. Check deployment permissions.',
      });
    } finally {
      setSyncing(false);
    }
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_CODE);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setFeedback({ type: 'err', text: 'Clipboard blocked — use Download Code.gs instead.' });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1520]/70 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Google Sheets Business Setup"
      onClick={onClose}
    >
      <div
        className="pm-modal-in flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E5E9F0] px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#141D2B]">
              Google Sheets Business Setup
            </h2>
            <p className="text-xs text-[#526075]">
              Full store, banners, size/color stock &amp; profit accounting in one free Google Sheet
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close setup modal"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#526075] hover:bg-[#F1F4F8] hover:text-[#141D2B]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex gap-1 overflow-x-auto border-b border-[#E5E9F0] bg-[#F8FAFC] px-6 pt-3 no-scrollbar">
          {[
            { id: 'connect', label: '1. Connect Sheet', icon: Database },
            { id: 'script', label: '2. Apps Script', icon: Code2 },
            { id: 'templates', label: '3. CSV Templates', icon: FileSpreadsheet },
            { id: 'images', label: '4. Image Size Guide', icon: ImageIcon },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={`inline-flex items-center gap-1.5 border-b-2 px-3 pb-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[#F98636] text-[#141D2B]'
                    : 'border-transparent text-[#526075] hover:text-[#141D2B]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {tab === 'connect' && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#E5E9F0] bg-[#F8FAFC] p-4 text-center sm:grid-cols-4">
                <div>
                  <div className="font-display text-2xl font-bold text-[#141D2B] tabular-nums">{productCount}</div>
                  <div className="text-[11px] text-[#526075]">Products</div>
                </div>
                <div>
                  <div className="font-display text-2xl font-bold text-[#141D2B] tabular-nums">{variantCount}</div>
                  <div className="text-[11px] text-[#526075]">Size/Color SKUs</div>
                </div>
                <div>
                  <div className="font-display text-2xl font-bold text-[#141D2B] tabular-nums">{bannerCount}</div>
                  <div className="text-[11px] text-[#526075]">Hero Banners</div>
                </div>
                <div>
                  <div className="font-display text-2xl font-bold text-[#141D2B] tabular-nums">{offerCount}</div>
                  <div className="text-[11px] text-[#526075]">Live Offers</div>
                </div>
              </div>
              <div className="text-[11px] text-[#6B778C]">
                Active sheet discount rules: <strong className="text-[#141D2B] tabular-nums">{promoCount}</strong>
              </div>

              <div className="text-xs text-[#526075]">
                Active data source:{' '}
                <strong className="text-[#141D2B]">
                  {dataSource === 'sheet'
                    ? 'Live Google Sheet (Connected)'
                    : dataSource === 'cache'
                      ? 'Cached Google Sheet'
                      : 'Built-in PriyoMan Starter Catalog'}
                </strong>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#141D2B]">
                  Google Apps Script Web App URL
                </label>
                <input
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                  className="h-10 w-full rounded-lg border border-[#D5DCE6] px-3 font-mono text-xs focus:border-[#141D2B] focus:outline-none"
                />
                <p className="mt-1.5 text-[11px] text-[#526075]">
                  Paste the URL here to test instantly. Before uploading to GitHub, paste the exact same URL inside{' '}
                  <code className="font-mono text-[#141D2B]">src/config.ts</code> →{' '}
                  <code className="font-mono text-[#141D2B]">APPS_SCRIPT_URL</code> so every visitor loads your Sheet automatically.
                </p>
              </div>

              {feedback && (
                <div
                  className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
                    feedback.type === 'ok'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-red-200 bg-red-50 text-red-800'
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={syncing}
                  onClick={handleConnect}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#F98636] px-5 text-xs font-semibold text-[#0E1520] transition-colors hover:bg-[#E26E1F] hover:text-white disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                  {syncing ? 'Syncing...' : 'Connect & Sync Now'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    saveAppsScriptUrl('');
                    setUrlInput('');
                    onResetDefault();
                    setFeedback({ type: 'ok', text: 'Switched back to built-in PriyoMan starter catalog.' });
                  }}
                  className="inline-flex h-10 items-center rounded-lg border border-[#D5DCE6] px-4 text-xs font-semibold text-[#141D2B] hover:bg-[#F6F7F9]"
                >
                  Use Starter Catalog
                </button>
              </div>
            </div>
          )}

          {tab === 'script' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#E5E9F0] bg-[#F8FAFC] p-4">
                <h3 className="font-display text-sm font-bold text-[#141D2B]">
                  8 Automatic Easy Tabs Created For You (Bangla Guide + Dropdowns)
                </h3>
                <div className="mt-2 grid grid-cols-1 gap-1.5 text-xs text-[#465468] sm:grid-cols-2">
                  <div><strong className="text-[#141D2B]">Dashboard:</strong> Auto Sales, Cost, Expense &amp; Net Profit</div>
                  <div><strong className="text-[#141D2B]">Inventory:</strong> 1 row per Color (S/M/L/XL/XXL/FreeSize)</div>
                  <div><strong className="text-[#141D2B]">Offers:</strong> Animated Flash Sale &amp; Photocard deals</div>
                  <div><strong className="text-[#141D2B]">Banners:</strong> Hero slider image links &amp; headlines</div>
                  <div><strong className="text-[#141D2B]">Orders:</strong> Auto-saves orders &amp; deducts exact size!</div>
                  <div><strong className="text-[#141D2B]">Expenses &amp; Settings:</strong> Costs, fees, showDiscountBox</div>
                </div>
              </div>

              <ol className="list-decimal space-y-1.5 pl-5 text-xs leading-relaxed text-[#465468]">
                <li>Create a new <strong className="text-[#141D2B]">Google Sheet</strong>.</li>
                <li>Go to <strong className="text-[#141D2B]">Extensions → Apps Script</strong>.</li>
                <li>Replace all default text with the script below and press <strong className="text-[#141D2B]">Save</strong>.</li>
                <li>Select <code className="font-mono text-[#141D2B]">setupPriyoManSheet</code> and click <strong className="text-[#141D2B]">Run</strong> (approve permission once).</li>
                <li>Click <strong className="text-[#141D2B]">Deploy → New deployment → Web app</strong> → <em>Execute as: Me</em>, <em>Who has access: Anyone</em>. Paste the URL in Tab 1!</li>
              </ol>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleCopyScript}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#141D2B] px-4 text-xs font-semibold text-white hover:bg-[#233047]"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-[#F98636]" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copied Code.gs' : 'Copy Apps Script'}
                </button>
                <button
                  type="button"
                  onClick={() => triggerDownload('Code.gs', APPS_SCRIPT_CODE, 'text/plain;charset=utf-8')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D5DCE6] px-4 text-xs font-semibold text-[#141D2B] hover:bg-[#F6F7F9]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download Code.gs
                </button>
              </div>

              <pre className="max-h-56 overflow-auto rounded-xl bg-[#0E1520] p-4 font-mono text-[11px] leading-relaxed text-[#E2E8F0]">
                {APPS_SCRIPT_CODE}
              </pre>
            </div>
          )}

          {tab === 'templates' && (
            <div className="space-y-5 text-xs leading-relaxed text-[#465468]">
              <div>
                <h3 className="font-display text-sm font-bold text-[#141D2B]">
                  নতুন সহজ নিয়ম: ৩টি কালার = মাত্র ৩টি লাইন!
                </h3>
                <p className="mt-1">
                  একটি Drop Shoulder T-Shirt এর ৩টি কালার থাকলে শুধু <strong>৩টি লাইনে</strong> একই{' '}
                  <code className="font-mono text-[#141D2B]">ProductName</code> লিখে{' '}
                  <code className="font-mono text-[#141D2B]">Color</code> বদলান এবং{' '}
                  <code className="font-mono text-[#141D2B]">S, M, L, XL, XXL</code> ঘরে শুধু স্টক সংখ্যা লিখুন। ওয়েবসাইট অটোমেটিক একটি কার্ডে সব কালার ও সাইজ দেখাবে!
                </p>
              </div>

              <div className="rounded-xl border border-[#E5E9F0] bg-[#F8FAFC] p-4 space-y-1.5">
                <h4 className="font-display text-sm font-bold text-[#141D2B]">
                  কোন কলামের কী কাজ? (সংক্ষিপ্ত গাইড)
                </h4>
                <p><strong className="text-[#141D2B]">Silhouette:</strong> আসল ছবি (ImageURL) না দিলে যে পোশাকের স্যাম্পল ডিজাইন দেখাবে (যেমন: dropshoulder, hoodie)।</p>
                <p><strong className="text-[#141D2B]">Featured:</strong> <code className="font-mono">TRUE</code> দিলে প্রোডাক্টটি শপ পেজের একদম শুরুতে দেখাবে।</p>
                <p><strong className="text-[#141D2B]">Badge:</strong> ছবির ওপর ছোট ট্যাগ দেখাবে (যেমন: New Drop, Bestseller, Flash Sale)। খালি রাখলে কিছু দেখাবে না।</p>
                <p><strong className="text-[#141D2B]">Offers ট্যাব:</strong> যেকোনো Flash Sale বা অ্যানিমেটেড অফার ফটোকার্ড যোগ করুন। <code className="font-mono">Active = FALSE</code> করলে পুরো সেকশন লুকিয়ে যাবে!</p>
                <p><strong className="text-[#141D2B]">ShowOnSite &amp; showDiscountBox:</strong> ডিসকাউন্ট কোড সব সময় দেখাতে না চাইলে <code className="font-mono">ShowOnSite = FALSE</code> রাখুন; পুরো বক্স লুকাতে Settings ট্যাবে <code className="font-mono">showDiscountBox = FALSE</code> দিন।</p>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    triggerDownload('PriyoMan_Inventory_Easy_Template.csv', generateInventoryCSV(), 'text/csv;charset=utf-8')
                  }
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#141D2B] px-4 text-xs font-semibold text-white hover:bg-[#233047]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Easy Inventory CSV
                </button>
                <button
                  type="button"
                  onClick={() =>
                    triggerDownload('PriyoMan_Offers_Template.csv', generateOffersCSV(), 'text/csv;charset=utf-8')
                  }
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#F98636] px-4 text-xs font-semibold text-[#0E1520] hover:bg-[#FBA15E]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Offers / Flash Sale CSV
                </button>
                <button
                  type="button"
                  onClick={() =>
                    triggerDownload('PriyoMan_Banners_Template.csv', generateBannersCSV(), 'text/csv;charset=utf-8')
                  }
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D5DCE6] px-4 text-xs font-semibold text-[#141D2B] hover:bg-[#F6F7F9]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Banners CSV
                </button>
                <button
                  type="button"
                  onClick={() =>
                    triggerDownload('PriyoMan_Discounts_Template.csv', generatePromosCSV(), 'text/csv;charset=utf-8')
                  }
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D5DCE6] px-4 text-xs font-semibold text-[#141D2B] hover:bg-[#F6F7F9]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Discounts CSV
                </button>
              </div>
            </div>
          )}

          {tab === 'images' && (
            <div className="space-y-4 text-xs leading-relaxed text-[#465468]">
              <div className="overflow-x-auto rounded-xl border border-[#E5E9F0]">
                <table className="w-full text-left">
                  <thead className="bg-[#141D2B] text-white">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Where</th>
                      <th className="px-4 py-2.5 font-semibold">Best Size (px)</th>
                      <th className="px-4 py-2.5 font-semibold">Ratio / Max KB</th>
                      <th className="px-4 py-2.5 font-semibold">Sheet Tab / Column</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF1F5] bg-white">
                    <tr>
                      <td className="px-4 py-2.5 font-semibold text-[#141D2B]">Desktop Hero Banner</td>
                      <td className="px-4 py-2.5 font-mono tabular-nums">1600 × 700 px</td>
                      <td className="px-4 py-2.5">~2.3:1 · WebP/JPG (&lt;250 KB)</td>
                      <td className="px-4 py-2.5 font-mono">Banners → ImageURL</td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5 font-semibold text-[#141D2B]">Mobile Hero Banner (optional)</td>
                      <td className="px-4 py-2.5 font-mono tabular-nums">1080 × 1080 px</td>
                      <td className="px-4 py-2.5">1:1 · WebP/JPG (&lt;150 KB)</td>
                      <td className="px-4 py-2.5 font-mono">Banners → MobileImageURL</td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5 font-semibold text-[#141D2B]">Product Photo</td>
                      <td className="px-4 py-2.5 font-mono tabular-nums">900 × 1125 px (or 1000 × 1000)</td>
                      <td className="px-4 py-2.5">4:5 or 1:1 · JPG/WebP (&lt;150 KB)</td>
                      <td className="px-4 py-2.5 font-mono">Inventory → ImageURL</td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2.5 font-semibold text-[#141D2B]">Brand Logo</td>
                      <td className="px-4 py-2.5 font-mono tabular-nums">512 × 512 px</td>
                      <td className="px-4 py-2.5">1:1 · PNG (&lt;80 KB)</td>
                      <td className="px-4 py-2.5 font-mono">public/assets/</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="rounded-xl border border-[#E5E9F0] bg-[#F8FAFC] p-4 space-y-2">
                <h4 className="font-display text-sm font-bold text-[#141D2B]">
                  Fastest Free Image Link Options
                </h4>
                <p>
                  <strong className="text-[#141D2B]">1. GitHub (Fastest CDN):</strong> Upload images inside a GitHub repo folder, copy the GitHub link — this website automatically converts it to superfast <code className="font-mono text-[#141D2B]">cdn.jsdelivr.net</code> delivery!
                </p>
                <p>
                  <strong className="text-[#141D2B]">2. Google Drive (Easiest):</strong> Upload photo → Right click → Share → <em>Anyone with the link</em> → paste into the Sheet. This website automatically converts Drive share links into direct fast image URLs.
                </p>
                <p>
                  <strong className="text-[#141D2B]">3. ImgBB / Cloudinary (Free):</strong> Upload WebP/JPG compressed under 200 KB for instant loading on 3G/4G mobile data.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
