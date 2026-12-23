import { OrderSubmission } from '../types/store';
import { getActiveAppsScriptUrl } from './sheets';
import { formatOrderDateTime } from './receipt';

const RECENT_ORDERS_KEY = 'priyoman_recent_orders_v1';

export interface TrackedOrder {
  orderId: string;
  status: string;
  paymentStatus: string;
  orderDate: string;
  orderTime: string;
  customerName: string;
  phone: string;
  address: string;
  city: string;
  deliveryZone: string;
  paymentMethod: string;
  trxId?: string;
  itemsText: string;
  subtotal: number;
  promoCode?: string;
  discount: number;
  deliveryFee: number;
  total: number;
  note?: string;
  source: 'sheet' | 'local';
}

export function saveRecentOrder(order: OrderSubmission): void {
  try {
    const raw = localStorage.getItem(RECENT_ORDERS_KEY);
    const list: OrderSubmission[] = raw ? JSON.parse(raw) : [];
    const filtered = Array.isArray(list) ? list.filter((o) => o.orderId !== order.orderId) : [];
    const next = [order, ...filtered].slice(0, 20);
    localStorage.setItem(RECENT_ORDERS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export function getRecentOrders(): OrderSubmission[] {
  try {
    const raw = localStorage.getItem(RECENT_ORDERS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function digitsOnly(val: string): string {
  return String(val || '').replace(/\D/g, '');
}

function orderToTracked(o: OrderSubmission): TrackedOrder {
  const dt =
    o.orderDate && o.orderTime
      ? { orderDate: o.orderDate, orderTime: o.orderTime }
      : formatOrderDateTime(o.createdAt);

  const itemsText = (o.items || [])
    .map((i) => `${i.name}${i.sku ? ` [${i.sku}]` : ''} (${i.size}, ${i.color}) x${i.quantity}`)
    .join(' | ');

  return {
    orderId: o.orderId,
    status: 'Pending',
    paymentStatus: o.trxId ? 'Pending Verify' : 'Unpaid',
    orderDate: dt.orderDate,
    orderTime: dt.orderTime,
    customerName: o.customerName,
    phone: o.phone,
    address: o.address,
    city: o.city,
    deliveryZone: o.deliveryZone,
    paymentMethod: o.paymentMethod,
    trxId: o.trxId,
    itemsText,
    subtotal: o.subtotal,
    promoCode: o.promoCode,
    discount: o.discount,
    deliveryFee: o.deliveryFee,
    total: o.total,
    note: o.note,
    source: 'local',
  };
}

function matchLocalOrders(query: string): TrackedOrder[] {
  const q = query.trim().toLowerCase();
  const qDigits = digitsOnly(query);
  if (!q) return [];

  return getRecentOrders()
    .filter((o) => {
      const idMatch = o.orderId.toLowerCase() === q || (q.length >= 4 && o.orderId.toLowerCase().includes(q));
      const pDigits = digitsOnly(o.phone);
      const phoneMatch =
        qDigits.length >= 6 &&
        (pDigits === qDigits || pDigits.endsWith(qDigits) || qDigits.endsWith(pDigits.slice(-10)));
      return idMatch || phoneMatch;
    })
    .map(orderToTracked);
}

export async function trackOrdersLive(query: string): Promise<{
  orders: TrackedOrder[];
  source: 'sheet' | 'local' | 'empty';
  error?: string;
}> {
  const trimmed = query.trim();
  const qDigits = digitsOnly(trimmed);
  if (trimmed.length < 4 && qDigits.length < 6) {
    return {
      orders: [],
      source: 'empty',
      error: 'Please enter a valid Order ID (e.g. PM-123456) or Mobile Number (min 6 digits).',
    };
  }

  const url = getActiveAppsScriptUrl();
  if (url && (typeof navigator === 'undefined' || navigator.onLine)) {
    try {
      const sep = url.includes('?') ? '&' : '?';
      const endpoint = `${url}${sep}action=trackOrder&q=${encodeURIComponent(trimmed)}`;
      const res = await fetch(endpoint, { method: 'GET' });
      if (res.ok) {
        const data = await res.json();
        if (data && data.ok === true && Array.isArray(data.orders)) {
          const liveOrders: TrackedOrder[] = data.orders.map((row: Record<string, unknown>) => ({
            orderId: String(row.orderId || ''),
            status: String(row.status || 'Pending'),
            paymentStatus: String(row.paymentStatus || 'Unpaid'),
            orderDate: String(row.orderDate || ''),
            orderTime: String(row.orderTime || ''),
            customerName: String(row.customerName || ''),
            phone: String(row.phone || ''),
            address: String(row.address || ''),
            city: String(row.city || ''),
            deliveryZone: String(row.deliveryZone || ''),
            paymentMethod: String(row.paymentMethod || 'COD'),
            trxId: row.trxId ? String(row.trxId) : undefined,
            itemsText: String(row.itemsText || ''),
            subtotal: Number(row.subtotal || 0),
            promoCode: row.promoCode ? String(row.promoCode) : undefined,
            discount: Number(row.discount || 0),
            deliveryFee: Number(row.deliveryFee || 0),
            total: Number(row.total || 0),
            note: row.note ? String(row.note) : undefined,
            source: 'sheet',
          }));

          if (liveOrders.length > 0) {
            return { orders: liveOrders, source: 'sheet' };
          }
          // If live sheet answered cleanly with 0 matches, check local cache as fallback
          // only in case the order was just submitted offline/a second ago.
          const localHits = matchLocalOrders(trimmed);
          if (localHits.length > 0) {
            return { orders: localHits, source: 'local' };
          }
          return { orders: [], source: 'sheet' };
        }
      }
    } catch {
      // Network error or script not yet updated — gracefully check local orders
    }
  }

  const localFallback = matchLocalOrders(trimmed);
  if (localFallback.length > 0) {
    return { orders: localFallback, source: 'local' };
  }

  return { orders: [], source: 'empty' };
}
