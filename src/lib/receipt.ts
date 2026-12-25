import { jsPDF } from 'jspdf';
import { OrderSubmission } from '../types/store';
import { STORE_CONFIG } from '../config';
import { PRIYOMAN_LOGO_DATA_URL } from './brandLogo';

export interface ReceiptBrandInfo {
  name?: string;
  tagline?: string;
  phone?: string;
  email?: string;
  address?: string;
}

export type MemoPageSize = 'a4' | 'a5' | 'letter' | 'thermal80' | 'thermal58';

export interface MemoPageSizeOption {
  id: MemoPageSize;
  label: string;
  shortLabel: string;
  hint: string;
}

export const MEMO_PAGE_SIZES: MemoPageSizeOption[] = [
  { id: 'a4', label: 'A4', shortLabel: 'A4', hint: '210 × 297 mm' },
  { id: 'a5', label: 'A5', shortLabel: 'A5', hint: '148 × 210 mm' },
  { id: 'letter', label: 'Letter', shortLabel: 'Letter', hint: '216 × 279 mm' },
  { id: 'thermal80', label: '80mm POS', shortLabel: '80mm', hint: 'Thermal roll' },
  { id: 'thermal58', label: '58mm POS', shortLabel: '58mm', hint: 'Thermal roll' },
];

/**
 * Formats an order timestamp into separate human-readable Date and 12-hour Time strings
 * in Bangladesh Standard Time (Asia/Dhaka) so Sheets, WhatsApp, and PDF always match.
 */
export function formatOrderDateTime(input?: string | Date): {
  orderDate: string;
  orderTime: string;
} {
  const date = input ? new Date(input) : new Date();
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;

  try {
    const orderDate = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Dhaka',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(safeDate);

    const orderTime = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Dhaka',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(safeDate);

    return { orderDate, orderTime };
  } catch {
    const day = String(safeDate.getDate()).padStart(2, '0');
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const orderDate = `${day} ${months[safeDate.getMonth()]} ${safeDate.getFullYear()}`;
    let hours = safeDate.getHours();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12 || 12;
    const mins = String(safeDate.getMinutes()).padStart(2, '0');
    return { orderDate, orderTime: `${String(hours).padStart(2, '0')}:${mins} ${ampm}` };
  }
}

function pdfMoney(amount: number): string {
  return `Tk ${Math.round(amount).toLocaleString('en-US')}`;
}

function buildFilename(storeName: string, orderId: string, pageSize: MemoPageSize): string {
  const cleanBrand = storeName.replace(/[^a-zA-Z0-9]+/g, '') || 'Receipt';
  const sizeTag = pageSize === 'a4' ? '' : `-${pageSize.toUpperCase()}`;
  return `${cleanBrand}-Receipt-${orderId}${sizeTag}.pdf`;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Draws a compact single-column POS thermal receipt (80mm or 58mm) with auto-fit height
 * so thermal printers never waste paper or clip lines.
 */
function buildThermalReceiptPDF(
  order: OrderSubmission,
  brand: {
    storeName: string;
    tagline: string;
    storePhone: string;
    storeEmail: string;
    storeAddress: string;
  },
  orderDate: string,
  orderTime: string,
  rollWidth: 80 | 58
): jsPDF {
  const is58 = rollWidth === 58;
  const pad = is58 ? 3.5 : 5;
  const contentW = rollWidth - pad * 2;
  const logoSize = is58 ? 11 : 13;
  const bodyFont = is58 ? 7 : 7.8;
  const smallFont = is58 ? 6.2 : 6.9;
  const lineH = is58 ? 3.1 : 3.5;

  // Measure height on a scratch doc so final PDF height matches content tightly
  const measure = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [rollWidth, 260] });
  let estY = 4 + logoSize + 15; // header band
  estY += 16; // Order ID, date, time, payment
  measure.setFontSize(bodyFont);
  const addrLines = measure.splitTextToSize(`Addr: ${order.address}, ${order.city}`, contentW);
  estY += 4 + lineH * 3 + addrLines.length * lineH + (order.trxId ? lineH + 1 : 0) + 4;
  estY += 6; // items header
  order.items.forEach((item) => {
    measure.setFontSize(bodyFont);
    const titleLines = measure.splitTextToSize(item.name, contentW - (is58 ? 14 : 18));
    estY += titleLines.length * lineH + lineH + 2.5;
  });
  estY += 6 + (order.discount > 0 ? lineH + 1 : 0) + lineH * 3 + 4;
  if (order.note) {
    measure.setFontSize(smallFont);
    const noteLines = measure.splitTextToSize(`Note: ${order.note}`, contentW);
    estY += noteLines.length * (lineH - 0.3) + 4;
  }
  measure.setFontSize(smallFont);
  const footerAddrLines = measure.splitTextToSize(brand.storeAddress, contentW);
  estY += 11 + footerAddrLines.length * (lineH - 0.3) + 8;

  const pageHeight = Math.max(105, Math.ceil(estY));
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [rollWidth, pageHeight] });

  // Navy header strip with embedded PriyoMan logo
  const headerH = logoSize + 14;
  doc.setFillColor(20, 29, 43);
  doc.rect(0, 0, rollWidth, headerH, 'F');
  doc.setFillColor(249, 134, 54);
  doc.rect(0, headerH, rollWidth, 1.4, 'F');

  const logoX = (rollWidth - logoSize) / 2;
  try {
    doc.addImage(PRIYOMAN_LOGO_DATA_URL, 'PNG', logoX, 3.2, logoSize, logoSize);
    doc.setDrawColor(71, 85, 105);
    doc.setLineWidth(0.25);
    doc.roundedRect(logoX, 3.2, logoSize, logoSize, 1.2, 1.2, 'S');
  } catch {
    // Keep rendering receipt even if image decode ever fails
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(is58 ? 10 : 11.5);
  doc.text(brand.storeName, rollWidth / 2, logoSize + 7.2, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(smallFont);
  doc.setTextColor(203, 213, 225);
  doc.text(brand.tagline, rollWidth / 2, logoSize + 10.6, { align: 'center' });

  let y = headerH + 5;
  doc.setTextColor(20, 29, 43);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(is58 ? 8 : 9);
  doc.text('ORDER RECEIPT', rollWidth / 2, y, { align: 'center' });
  y += lineH + 0.6;

  doc.setFontSize(bodyFont);
  doc.text(`ID: ${order.orderId}`, rollWidth / 2, y, { align: 'center' });
  y += lineH;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(smallFont);
  doc.setTextColor(70, 84, 104);
  doc.text(`${orderDate}  |  ${orderTime}`, rollWidth / 2, y, { align: 'center' });
  y += lineH;
  const payText = order.paymentMethod === 'COD' ? 'Cash on Delivery' : order.paymentMethod;
  doc.text(`Payment: ${payText}`, rollWidth / 2, y, { align: 'center' });
  y += 2.2;

  // Dashed divider
  const drawDashed = (posY: number) => {
    doc.setDrawColor(148, 163, 184);
    doc.setLineWidth(0.25);
    doc.setLineDashPattern([1, 1], 0);
    doc.line(pad, posY, rollWidth - pad, posY);
    doc.setLineDashPattern([], 0);
  };

  drawDashed(y);
  y += lineH + 0.8;

  // Customer info
  doc.setTextColor(20, 29, 43);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(bodyFont);
  doc.text(`Name: ${order.customerName}`, pad, y);
  y += lineH;
  doc.setFont('helvetica', 'normal');
  doc.text(`Phone: ${order.phone}`, pad, y);
  y += lineH;
  doc.text(
    `Zone: ${order.deliveryZone === 'inside_bhairab' ? 'Inside Bhairab' : 'Outside Bhairab'}`,
    pad,
    y
  );
  y += lineH;
  doc.text(addrLines, pad, y);
  y += addrLines.length * lineH;
  if (order.trxId) {
    doc.setFont('helvetica', 'bold');
    doc.text(`TrxID: ${order.trxId}`, pad, y);
    y += lineH;
  }
  y += 1.2;

  drawDashed(y);
  y += lineH + 0.6;

  // Items header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(smallFont);
  doc.setTextColor(20, 29, 43);
  doc.text('ITEM', pad, y);
  doc.text('TOTAL', rollWidth - pad, y, { align: 'right' });
  y += 2;
  doc.setDrawColor(20, 29, 43);
  doc.setLineWidth(0.3);
  doc.line(pad, y, rollWidth - pad, y);
  y += lineH;

  // Items
  order.items.forEach((item) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(bodyFont);
    doc.setTextColor(20, 29, 43);
    const titleLines = doc.splitTextToSize(item.name, contentW - (is58 ? 14 : 18));
    doc.text(titleLines, pad, y);
    doc.text(pdfMoney(item.price * item.quantity), rollWidth - pad, y, { align: 'right' });
    y += titleLines.length * lineH;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(smallFont);
    doc.setTextColor(82, 96, 117);
    doc.text(
      `${item.quantity} x ${pdfMoney(item.price)} (${item.size}, ${item.color})`,
      pad,
      y
    );
    y += lineH + 1.1;
  });

  drawDashed(y);
  y += lineH + 0.6;

  // Totals
  const drawRow = (label: string, val: string, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(bold ? (is58 ? 8.5 : 9.5) : bodyFont);
    doc.setTextColor(bold ? 20 : 51, bold ? 29 : 65, bold ? 43 : 85);
    doc.text(label, pad, y);
    doc.text(val, rollWidth - pad, y, { align: 'right' });
    y += lineH + (bold ? 0.8 : 0.2);
  };

  drawRow('Subtotal', pdfMoney(order.subtotal));
  if (order.discount > 0) {
    drawRow(
      `Discount${order.promoCode ? ` (${order.promoCode})` : ''}`,
      `-${pdfMoney(order.discount)}`
    );
  }
  drawRow('Delivery', order.deliveryFee === 0 ? 'Free' : pdfMoney(order.deliveryFee));

  doc.setDrawColor(20, 29, 43);
  doc.setLineWidth(0.35);
  doc.line(pad, y - 1.5, rollWidth - pad, y - 1.5);
  y += 1.4;
  drawRow('TOTAL PAYABLE', pdfMoney(order.total), true);

  if (order.note) {
    y += 1;
    drawDashed(y);
    y += lineH;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(smallFont);
    doc.setTextColor(70, 84, 104);
    const noteLines = doc.splitTextToSize(`Note: ${order.note}`, contentW);
    doc.text(noteLines, pad, y);
    y += noteLines.length * (lineH - 0.3);
  }

  y += 1.8;
  drawDashed(y);
  y += lineH + 0.5;

  // Footer
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(smallFont + 0.4);
  doc.setTextColor(20, 29, 43);
  doc.text(`Thank you for shopping with ${brand.storeName}!`, rollWidth / 2, y, {
    align: 'center',
  });
  y += lineH;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(smallFont - 0.2);
  doc.setTextColor(100, 116, 139);
  doc.text(brand.storePhone, rollWidth / 2, y, { align: 'center' });
  y += lineH - 0.2;
  doc.text(footerAddrLines, rollWidth / 2, y, { align: 'center' });

  return doc;
}

/**
 * Generates a crisp, mobile-ready PDF order receipt using jsPDF with the PriyoMan logo.
 * Supports A4, A5, Letter, 80mm thermal, and 58mm thermal page sizes.
 * Uses ASCII-safe "Tk" currency labels because standard PDF Helvetica lacks the ৳ glyph.
 */
export function generateOrderReceiptPDF(
  order: OrderSubmission,
  brand?: ReceiptBrandInfo,
  pageSize: MemoPageSize = 'a4'
): { blob: Blob; file: File; filename: string } {
  const storeName = brand?.name || STORE_CONFIG.brandName;
  const tagline = brand?.tagline || 'Wear Your Confidence';
  const storePhone = brand?.phone || STORE_CONFIG.phoneDisplay;
  const storeEmail = brand?.email || STORE_CONFIG.email;
  const storeAddress = brand?.address || STORE_CONFIG.address;

  const fallbackDt = formatOrderDateTime(order.createdAt);
  const orderDate = order.orderDate || fallbackDt.orderDate;
  const orderTime = order.orderTime || fallbackDt.orderTime;

  const filename = buildFilename(storeName, order.orderId, pageSize);

  if (pageSize === 'thermal80' || pageSize === 'thermal58') {
    const doc = buildThermalReceiptPDF(
      order,
      { storeName, tagline, storePhone, storeEmail, storeAddress },
      orderDate,
      orderTime,
      pageSize === 'thermal58' ? 58 : 80
    );
    const blob = doc.output('blob');
    const file = new File([blob], filename, { type: 'application/pdf' });
    return { blob, file, filename };
  }

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: pageSize });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = pageSize === 'a5' ? 9 : 14;
  const contentWidth = pageWidth - margin * 2;
  // Scale typography and boxes proportionally so A4, A5, and Letter all look balanced
  const s = Math.min(1.06, Math.max(0.68, contentWidth / 182));

  const headerH = 38 * s;

  // Brand Header Banner (Navy #141D2B + Orange #F98636 stripe)
  doc.setFillColor(20, 29, 43);
  doc.rect(0, 0, pageWidth, headerH, 'F');
  doc.setFillColor(249, 134, 54);
  doc.rect(0, headerH, pageWidth, 2.2 * s, 'F');

  // Embedded PriyoMan Logo
  const logoSize = 21 * s;
  const logoX = margin;
  const logoY = (headerH - logoSize) / 2;
  let textStartX = margin;
  try {
    doc.addImage(PRIYOMAN_LOGO_DATA_URL, 'PNG', logoX, logoY, logoSize, logoSize);
    doc.setDrawColor(71, 85, 105);
    doc.setLineWidth(0.35);
    doc.roundedRect(logoX, logoY, logoSize, logoSize, 2 * s, 2 * s, 'S');
    textStartX = margin + logoSize + 4.5 * s;
  } catch {
    textStartX = margin;
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(21 * s);
  doc.text(storeName, textStartX, 16.5 * s);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2 * s);
  doc.setTextColor(203, 213, 225);
  doc.text(tagline, textStartX, 23 * s);
  doc.setFontSize(7.8 * s);
  doc.text(`${storePhone}  |  ${storeEmail}`, textStartX, 29.5 * s);

  // Right-aligned Receipt Badge
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5 * s);
  doc.setTextColor(249, 134, 54);
  doc.text('ORDER RECEIPT', pageWidth - margin, 16.5 * s, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2 * s);
  doc.setTextColor(255, 255, 255);
  doc.text(`ID: ${order.orderId}`, pageWidth - margin, 23 * s, { align: 'right' });

  doc.setFontSize(8.1 * s);
  doc.setTextColor(203, 213, 225);
  doc.text(`Date: ${orderDate}`, pageWidth - margin, 28.5 * s, { align: 'right' });
  doc.text(`Time: ${orderTime}`, pageWidth - margin, 33.3 * s, { align: 'right' });

  let y = headerH + 11 * s;

  // Order Info Strip (4 neat columns: Order ID, Date, Time 12-hour, Payment)
  doc.setFillColor(246, 247, 249);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentWidth, 20 * s, 2.5 * s, 2.5 * s, 'FD');

  const colW = contentWidth / 4;
  const metaItems = [
    { label: 'ORDER ID', value: order.orderId },
    { label: 'ORDER DATE', value: orderDate },
    { label: 'ORDER TIME (12H)', value: orderTime },
    {
      label: 'PAYMENT',
      value: order.paymentMethod === 'COD' ? 'Cash on Delivery' : `${order.paymentMethod}`,
    },
  ];
  metaItems.forEach((m, idx) => {
    const x = margin + colW * idx + 4 * s;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.1 * s);
    doc.setTextColor(107, 119, 140);
    doc.text(m.label, x, y + 6.5 * s);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.1 * s);
    doc.setTextColor(20, 29, 43);
    doc.text(String(m.value), x, y + 13.5 * s);
  });

  y += 28 * s;

  // Customer & Delivery Details Card
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8 * s);
  doc.setTextColor(226, 110, 31);
  doc.text('CUSTOMER & DELIVERY DETAILS', margin, y);
  y += 3.5 * s;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5 * s);
  const addrLines = doc.splitTextToSize(`${order.address}, ${order.city}`, contentWidth - 40 * s);
  const boxH = Math.max(28 * s, 22 * s + addrLines.length * 4.5 * s);

  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentWidth, boxH, 2.5 * s, 2.5 * s, 'FD');

  const leftLabelX = margin + 4 * s;
  const leftValX = margin + 32 * s;
  let cy = y + 7 * s;

  const drawDetailRow = (label: string, value: string | string[]) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5 * s);
    doc.setTextColor(82, 96, 117);
    doc.text(label, leftLabelX, cy);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(20, 29, 43);
    doc.text(value, leftValX, cy);
    cy += Array.isArray(value) ? value.length * 4.6 * s + 1.2 * s : 5.4 * s;
  };

  drawDetailRow('Name:', order.customerName);
  drawDetailRow('Phone:', order.phone);
  drawDetailRow(
    'Delivery Area:',
    order.deliveryZone === 'inside_bhairab' ? 'Inside Bhairab' : 'Outside Bhairab'
  );
  drawDetailRow('Address:', addrLines);

  if (order.trxId) {
    cy += 0.5 * s;
    drawDetailRow('Payment TrxID:', `${order.trxId} (Pending Verification)`);
  }

  y += Math.max(boxH, cy - y + 3 * s) + 8 * s;

  // Items Table Header
  const qtyColX = pageWidth - margin - 52 * s;
  const priceColX = pageWidth - margin - 28 * s;
  const totalColX = pageWidth - margin - 3 * s;

  doc.setFillColor(20, 29, 43);
  doc.roundedRect(margin, y, contentWidth, 9 * s, 1.5 * s, 1.5 * s, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.1 * s);
  doc.setTextColor(255, 255, 255);
  doc.text('#', margin + 3 * s, y + 6 * s);
  doc.text('PRODUCT / VARIANT', margin + 10 * s, y + 6 * s);
  doc.text('QTY', qtyColX, y + 6 * s, { align: 'right' });
  doc.text('PRICE', priceColX, y + 6 * s, { align: 'right' });
  doc.text('TOTAL', totalColX, y + 6 * s, { align: 'right' });
  y += 11 * s;

  // Items Rows
  order.items.forEach((item, idx) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.9 * s);
    const titleLines = doc.splitTextToSize(item.name, contentWidth - 72 * s);
    const rowH = Math.max(12 * s, titleLines.length * 4.4 * s + 6.5 * s);

    if (y + rowH > pageHeight - 62 * s) {
      doc.addPage();
      y = 18 * s;
    }

    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y - 1 * s, contentWidth, rowH, 'F');
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.4 * s);
    doc.setTextColor(100, 116, 139);
    doc.text(String(idx + 1), margin + 3 * s, y + 4.5 * s);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.9 * s);
    doc.setTextColor(20, 29, 43);
    doc.text(titleLines, margin + 10 * s, y + 4.5 * s);

    const metaY = y + 4.5 * s + titleLines.length * 4.1 * s;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5 * s);
    doc.setTextColor(100, 116, 139);
    const variantText = [`Size: ${item.size}`, `Color: ${item.color}`, item.sku ? `SKU: ${item.sku}` : '']
      .filter(Boolean)
      .join('  |  ');
    doc.text(variantText, margin + 10 * s, metaY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.7 * s);
    doc.setTextColor(20, 29, 43);
    doc.text(String(item.quantity), qtyColX, y + 4.5 * s, { align: 'right' });
    doc.text(pdfMoney(item.price), priceColX, y + 4.5 * s, { align: 'right' });
    doc.setFont('helvetica', 'bold');
    doc.text(pdfMoney(item.price * item.quantity), totalColX, y + 4.5 * s, {
      align: 'right',
    });

    doc.setDrawColor(232, 237, 243);
    doc.line(margin, y + rowH - 1 * s, pageWidth - margin, y + rowH - 1 * s);
    y += rowH;
  });

  y += 6 * s;

  // Totals Summary Box (right-aligned)
  const totalsW = 78 * s;
  const totalsX = pageWidth - margin - totalsW;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  const totalsH = (order.discount > 0 ? 37 : 31) * s;
  doc.roundedRect(totalsX, y, totalsW, totalsH, 2.5 * s, 2.5 * s, 'FD');

  let ty = y + 7 * s;
  const drawTotalRow = (label: string, val: string, bold = false, color: [number, number, number] = [20, 29, 43]) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize((bold ? 10.3 : 8.7) * s);
    doc.setTextColor(...color);
    doc.text(label, totalsX + 4 * s, ty);
    doc.text(val, totalsX + totalsW - 4 * s, ty, { align: 'right' });
    ty += (bold ? 7 : 6) * s;
  };

  drawTotalRow('Subtotal', pdfMoney(order.subtotal), false, [70, 84, 104]);
  if (order.discount > 0) {
    drawTotalRow(
      `Discount${order.promoCode ? ` (${order.promoCode})` : ''}`,
      `-${pdfMoney(order.discount)}`,
      false,
      [5, 150, 105]
    );
  }
  drawTotalRow(
    'Delivery Charge',
    order.deliveryFee === 0 ? 'Free' : pdfMoney(order.deliveryFee),
    false,
    [70, 84, 104]
  );

  doc.setDrawColor(203, 213, 225);
  doc.line(totalsX + 4 * s, ty - 3.2 * s, totalsX + totalsW - 4 * s, ty - 3.2 * s);
  ty += 2 * s;
  drawTotalRow('TOTAL PAYABLE', pdfMoney(order.total), true, [20, 29, 43]);

  // Optional Order Note on the left of totals box
  if (order.note) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2 * s);
    doc.setTextColor(226, 110, 31);
    doc.text('ORDER NOTE:', margin, y + 6 * s);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.3 * s);
    doc.setTextColor(70, 84, 104);
    const noteLines = doc.splitTextToSize(order.note, contentWidth - totalsW - 8 * s);
    doc.text(noteLines, margin, y + 11.5 * s);
  }

  // Footer
  const footerY = pageHeight - 24 * s;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, footerY, pageWidth - margin, footerY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5 * s);
  doc.setTextColor(20, 29, 43);
  doc.text(`Thank you for shopping with ${storeName}!`, pageWidth / 2, footerY + 7 * s, {
    align: 'center',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8 * s);
  doc.setTextColor(100, 116, 139);
  doc.text(`${storeAddress}  |  WhatsApp / Call: ${storePhone}`, pageWidth / 2, footerY + 12.5 * s, {
    align: 'center',
  });
  doc.text(
    'Please keep this receipt for delivery verification or exchange inquiries.',
    pageWidth / 2,
    footerY + 17 * s,
    { align: 'center' }
  );

  const blob = doc.output('blob');
  const file = new File([blob], filename, { type: 'application/pdf' });
  return { blob, file, filename };
}

export function downloadOrderReceiptPDF(
  order: OrderSubmission,
  brand?: ReceiptBrandInfo,
  pageSize: MemoPageSize = 'a4'
): string {
  const { blob, filename } = generateOrderReceiptPDF(order, brand, pageSize);
  triggerBlobDownload(blob, filename);
  return filename;
}

/**
 * Opens the browser print dialog directly for the generated PDF receipt at the selected page size.
 * Falls back smoothly to downloading the PDF if iframe printing is blocked (e.g. mobile / sandbox).
 */
export function printOrderReceiptPDF(
  order: OrderSubmission,
  brand?: ReceiptBrandInfo,
  pageSize: MemoPageSize = 'a4'
): 'printing' | 'downloaded' {
  const { blob, filename } = generateOrderReceiptPDF(order, brand, pageSize);
  const url = URL.createObjectURL(blob);

  try {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.setAttribute('aria-hidden', 'true');
    iframe.src = url;

    const cleanup = () => {
      window.setTimeout(() => {
        iframe.remove();
        URL.revokeObjectURL(url);
      }, 60_000);
    };

    iframe.onload = () => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        cleanup();
      } catch {
        iframe.remove();
        triggerBlobDownload(blob, filename);
        URL.revokeObjectURL(url);
      }
    };

    iframe.onerror = () => {
      iframe.remove();
      triggerBlobDownload(blob, filename);
      URL.revokeObjectURL(url);
    };

    document.body.appendChild(iframe);
    return 'printing';
  } catch {
    URL.revokeObjectURL(url);
    triggerBlobDownload(blob, filename);
    return 'downloaded';
  }
}

/**
 * Shares the generated PDF receipt via native mobile Web Share API (WhatsApp, Messenger, Gmail, etc.).
 * Falls back smoothly to downloading the PDF if the browser doesn't support sharing files.
 */
export async function shareOrderReceiptPDF(
  order: OrderSubmission,
  shareText: string,
  brand?: ReceiptBrandInfo,
  pageSize: MemoPageSize = 'a4'
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const { blob, file, filename } = generateOrderReceiptPDF(order, brand, pageSize);

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    const canShareFiles =
      typeof navigator.canShare === 'function' ? navigator.canShare({ files: [file] }) : false;

    if (canShareFiles) {
      try {
        await navigator.share({
          title: `${brand?.name || STORE_CONFIG.brandName} Receipt — ${order.orderId}`,
          text: shareText,
          files: [file],
        });
        return 'shared';
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return 'cancelled';
        }
      }
    }
  }

  // Fallback: trigger instant PDF download
  triggerBlobDownload(blob, filename);
  return 'downloaded';
}
