import { jsPDF } from 'jspdf';
import { OrderSubmission } from '../types/store';
import { STORE_CONFIG } from '../config';

export interface ReceiptBrandInfo {
  name?: string;
  tagline?: string;
  phone?: string;
  email?: string;
  address?: string;
}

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

/**
 * Generates a crisp, mobile-ready PDF order receipt using jsPDF.
 * Uses ASCII-safe "Tk" currency labels because standard PDF Helvetica lacks the ৳ glyph.
 */
export function generateOrderReceiptPDF(
  order: OrderSubmission,
  brand?: ReceiptBrandInfo
): { blob: Blob; file: File; filename: string } {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  const storeName = brand?.name || STORE_CONFIG.brandName;
  const tagline = brand?.tagline || 'Wear Your Confidence';
  const storePhone = brand?.phone || STORE_CONFIG.phoneDisplay;
  const storeEmail = brand?.email || STORE_CONFIG.email;
  const storeAddress = brand?.address || STORE_CONFIG.address;

  const fallbackDt = formatOrderDateTime(order.createdAt);
  const orderDate = order.orderDate || fallbackDt.orderDate;
  const orderTime = order.orderTime || fallbackDt.orderTime;

  // Brand Header Banner (Navy #141D2B + Orange #F98636 stripe)
  doc.setFillColor(20, 29, 43);
  doc.rect(0, 0, pageWidth, 38, 'F');
  doc.setFillColor(249, 134, 54);
  doc.rect(0, 38, pageWidth, 2.2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text(storeName, margin, 17);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225);
  doc.text(tagline, margin, 24);
  doc.setFontSize(8.5);
  doc.text(`${storePhone}  |  ${storeEmail}`, margin, 31);

  // Right-aligned Receipt Badge
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(249, 134, 54);
  doc.text('ORDER RECEIPT', pageWidth - margin, 17, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(255, 255, 255);
  doc.text(`ID: ${order.orderId}`, pageWidth - margin, 24, { align: 'right' });

  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  doc.text(`Date: ${orderDate}`, pageWidth - margin, 29.5, { align: 'right' });
  doc.text(`Time: ${orderTime}`, pageWidth - margin, 34.5, { align: 'right' });

  let y = 49;

  // Order Info Strip (4 neat columns: Order ID, Date, Time 12-hour, Payment)
  doc.setFillColor(246, 247, 249);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentWidth, 20, 2.5, 2.5, 'FD');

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
    const x = margin + colW * idx + 4;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(107, 119, 140);
    doc.text(m.label, x, y + 6.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(20, 29, 43);
    doc.text(String(m.value), x, y + 13.5);
  });

  y += 28;

  // Customer & Delivery Details Card
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(226, 110, 31);
  doc.text('CUSTOMER & DELIVERY DETAILS', margin, y);
  y += 3.5;

  const addrLines = doc.splitTextToSize(`${order.address}, ${order.city}`, contentWidth - 40);
  const boxH = Math.max(28, 22 + addrLines.length * 4.5);

  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentWidth, boxH, 2.5, 2.5, 'FD');

  const leftLabelX = margin + 4;
  const leftValX = margin + 32;
  let cy = y + 7;

  const drawDetailRow = (label: string, value: string | string[]) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(82, 96, 117);
    doc.text(label, leftLabelX, cy);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(20, 29, 43);
    doc.text(value, leftValX, cy);
    cy += Array.isArray(value) ? value.length * 4.6 + 1.2 : 5.4;
  };

  drawDetailRow('Name:', order.customerName);
  drawDetailRow('Phone:', order.phone);
  drawDetailRow(
    'Delivery Area:',
    order.deliveryZone === 'inside_bhairab' ? 'Inside Bhairab' : 'Outside Bhairab'
  );
  drawDetailRow('Address:', addrLines);

  if (order.trxId) {
    cy += 0.5;
    drawDetailRow('Payment TrxID:', `${order.trxId} (Pending Verification)`);
  }

  y += Math.max(boxH, cy - y + 3) + 8;

  // Items Table Header
  doc.setFillColor(20, 29, 43);
  doc.roundedRect(margin, y, contentWidth, 9, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(255, 255, 255);
  doc.text('#', margin + 3, y + 6);
  doc.text('PRODUCT / VARIANT', margin + 10, y + 6);
  doc.text('QTY', pageWidth - margin - 52, y + 6, { align: 'right' });
  doc.text('PRICE', pageWidth - margin - 28, y + 6, { align: 'right' });
  doc.text('TOTAL', pageWidth - margin - 3, y + 6, { align: 'right' });
  y += 11;

  // Items Rows
  order.items.forEach((item, idx) => {
    const titleLines = doc.splitTextToSize(item.name, contentWidth - 72);
    const rowH = Math.max(12, titleLines.length * 4.4 + 6.5);

    if (y + rowH > pageHeight - 62) {
      doc.addPage();
      y = 18;
    }

    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y - 1, contentWidth, rowH, 'F');
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(String(idx + 1), margin + 3, y + 4.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(20, 29, 43);
    doc.text(titleLines, margin + 10, y + 4.5);

    const metaY = y + 4.5 + titleLines.length * 4.1;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(100, 116, 139);
    const variantText = [`Size: ${item.size}`, `Color: ${item.color}`, item.sku ? `SKU: ${item.sku}` : '']
      .filter(Boolean)
      .join('  |  ');
    doc.text(variantText, margin + 10, metaY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(20, 29, 43);
    doc.text(String(item.quantity), pageWidth - margin - 52, y + 4.5, { align: 'right' });
    doc.text(pdfMoney(item.price), pageWidth - margin - 28, y + 4.5, { align: 'right' });
    doc.setFont('helvetica', 'bold');
    doc.text(pdfMoney(item.price * item.quantity), pageWidth - margin - 3, y + 4.5, {
      align: 'right',
    });

    doc.setDrawColor(232, 237, 243);
    doc.line(margin, y + rowH - 1, pageWidth - margin, y + rowH - 1);
    y += rowH;
  });

  y += 6;

  // Totals Summary Box (right-aligned)
  const totalsW = 78;
  const totalsX = pageWidth - margin - totalsW;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  const totalsH = order.discount > 0 ? 37 : 31;
  doc.roundedRect(totalsX, y, totalsW, totalsH, 2.5, 2.5, 'FD');

  let ty = y + 7;
  const drawTotalRow = (label: string, val: string, bold = false, color: [number, number, number] = [20, 29, 43]) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(bold ? 10.5 : 8.8);
    doc.setTextColor(...color);
    doc.text(label, totalsX + 4, ty);
    doc.text(val, totalsX + totalsW - 4, ty, { align: 'right' });
    ty += bold ? 7 : 6;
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
  doc.line(totalsX + 4, ty - 3.2, totalsX + totalsW - 4, ty - 3.2);
  ty += 2;
  drawTotalRow('TOTAL PAYABLE', pdfMoney(order.total), true, [20, 29, 43]);

  // Optional Order Note on the left of totals box
  if (order.note) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(226, 110, 31);
    doc.text('ORDER NOTE:', margin, y + 6);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.3);
    doc.setTextColor(70, 84, 104);
    const noteLines = doc.splitTextToSize(order.note, contentWidth - totalsW - 8);
    doc.text(noteLines, margin, y + 11.5);
  }

  // Footer
  const footerY = pageHeight - 24;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, footerY, pageWidth - margin, footerY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(20, 29, 43);
  doc.text(`Thank you for shopping with ${storeName}!`, pageWidth / 2, footerY + 7, {
    align: 'center',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(100, 116, 139);
  doc.text(`${storeAddress}  |  WhatsApp / Call: ${storePhone}`, pageWidth / 2, footerY + 12.5, {
    align: 'center',
  });
  doc.text(
    'Please keep this receipt for delivery verification or exchange inquiries.',
    pageWidth / 2,
    footerY + 17,
    { align: 'center' }
  );

  const filename = `${storeName.replace(/[^a-zA-Z0-9]+/g, '')}-Receipt-${order.orderId}.pdf`;
  const blob = doc.output('blob');
  const file = new File([blob], filename, { type: 'application/pdf' });
  return { blob, file, filename };
}

export function downloadOrderReceiptPDF(
  order: OrderSubmission,
  brand?: ReceiptBrandInfo
): string {
  const { blob, filename } = generateOrderReceiptPDF(order, brand);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return filename;
}

/**
 * Shares the generated PDF receipt via native mobile Web Share API (WhatsApp, Messenger, Gmail, etc.).
 * Falls back smoothly to downloading the PDF if the browser doesn't support sharing files.
 */
export async function shareOrderReceiptPDF(
  order: OrderSubmission,
  shareText: string,
  brand?: ReceiptBrandInfo
): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const { blob, file, filename } = generateOrderReceiptPDF(order, brand);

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
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return 'downloaded';
}
