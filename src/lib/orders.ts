import { useEffect, useState } from 'react';
import { apiFetch } from './auth-client';
import { CartError, requestQuote, type CartLine, type CheckoutQuote } from './cart';

export type Delivery = { name: string; phone: string; address: string; city?: string; postcode?: string };
export type PaymentChoice = 'cod' | 'sslcommerz';
export type OrderInput = Pick<CheckoutQuote, 'storeId' | 'cartVersion' | 'quoteId' | 'onlinePaymentAvailable'> & {
  paymentMethod: PaymentChoice;
  delivery: Delivery;
};
export type FulfillmentStatus = 'awaiting-payment' | 'pending' | 'confirmed' | 'processing' | 'ready-for-delivery' |
  'out-for-delivery' | 'sent' | 'delivered' | 'payment-review' | 'cancelled';
export type StatusEvent = { status: FulfillmentStatus; at: string };
export type Order = Pick<CheckoutQuote, 'storeId' | 'storeName' | 'currency' | 'subtotalPoisha' |
  'savingsPoisha' | 'deliveryPoisha' | 'totalPoisha'> & {
  id: string; orderNumber: string; paymentMethod: PaymentChoice; delivery: Delivery;
  paymentStatus: 'unpaid' | 'paid' | 'failed' | 'cancelled' | 'review';
  fulfillmentStatus: FulfillmentStatus;
  canCancel?: boolean;
  simulatedPayment?: true;
  paymentHoldReleased?: true;
  statusHistory?: StatusEvent[];
  lines: Pick<CartLine, 'productId' | 'name' | 'imageUrl' | 'quantity' | 'unit' | 'lineTotalPoisha'>[];
  paymentId?: string;
};
export type Payment = {
  id: string; orderId: string; status: 'pending' | 'paid' | 'failed' | 'cancelled' | 'expired' | 'review';
  canContinue: boolean; canRetry: boolean; needsReview: boolean;
  simulatedPayment?: true;
};
export type DemoOutcome = 'success' | 'failure' | 'cancel';

const idPattern = /^[a-f\d]{24}$/;
const keyPattern = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;
const safeError = 'We couldn’t check your order right now. Try again.';

export async function readDemoMode(signal: AbortSignal) {
  try {
    const response = await apiFetch('/api/v1/demo', signal, { cache: 'no-store' });
    return response.ok && (await response.json())?.enabled === true;
  } catch {
    return false;
  }
}

export function useDemoMode() {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    void readDemoMode(controller.signal).then((value) => {
      if (!controller.signal.aborted) setEnabled(value);
    });
    return () => controller.abort();
  }, []);
  return enabled;
}

export function validOrderRouteId(id: string) {
  return idPattern.test(id) || keyPattern.test(id);
}

export function orderPath(id: string) {
  return '/orders/' + id;
}

export class OrderError extends CartError {
  constructor(status: number, code: string, message: string, readonly orderId?: string) {
    super(status, code, message);
  }
}

export async function orderRequest<T>(path: string, customerId: string, signal: AbortSignal, data?: object, key?: string): Promise<T> {
  const headers = new Headers({ 'X-GreenBasket-Customer': customerId });
  if (data) headers.set('Content-Type', 'application/json');
  if (key) headers.set('Idempotency-Key', key);
  const response = await apiFetch('/api/v1' + path, signal, { method: data ? 'POST' : 'GET', headers,
    body: data ? JSON.stringify(data) : undefined });
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    throw new OrderError(response.status, typeof result?.code === 'string' ? result.code : '',
      typeof result?.message === 'string' ? result.message : safeError,
      typeof result?.orderId === 'string' && idPattern.test(result.orderId) ? result.orderId : undefined);
  }
  if (!result || typeof result !== 'object' || Array.isArray(result)) throw new OrderError(503, '', safeError);
  return result as T;
}

function checkOrder(order: Order | undefined, id?: string) {
  if (!order || typeof order.id !== 'string' || !idPattern.test(order.id) || (id && idPattern.test(id) && order.id !== id) ||
      typeof order.orderNumber !== 'string' || !order.orderNumber || typeof order.storeId !== 'string' || !order.storeId ||
      (order.paymentMethod !== 'cod' && order.paymentMethod !== 'sslcommerz') || typeof order.paymentStatus !== 'string' ||
      typeof order.fulfillmentStatus !== 'string' || order.currency !== 'BDT' ||
      !order.delivery || typeof order.delivery.name !== 'string' || typeof order.delivery.address !== 'string' ||
      !Array.isArray(order.lines) || order.lines.length === 0 || !Number.isSafeInteger(order.totalPoisha)) {
    throw new OrderError(503, '', safeError);
  }
  return order;
}

export async function submitOrder(customerId: string, input: OrderInput, key: string, signal: AbortSignal) {
  const { order } = await orderRequest<{ order: Order }>('/orders', customerId, signal, input, key);
  const confirmed = checkOrder(order);
  if (confirmed.storeId !== input.storeId || confirmed.paymentMethod !== input.paymentMethod) throw new OrderError(503, '', safeError);
  return confirmed;
}

export async function readOrder(customerId: string, id: string, signal: AbortSignal) {
  if (!validOrderRouteId(id)) throw new OrderError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  const { order } = await orderRequest<{ order: Order }>(orderPath(id), customerId, signal);
  return checkOrder(order, id);
}

export async function cancelOrder(customerId: string, id: string, signal: AbortSignal) {
  if (!idPattern.test(id)) throw new OrderError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  const { order } = await orderRequest<{ order: Order }>('/customer' + orderPath(id) + '/cancel', customerId, signal, {});
  return checkOrder(order, id);
}

export async function readPayment(customerId: string, order: Order, signal: AbortSignal) {
  if (!order.paymentId || !idPattern.test(order.paymentId)) throw new OrderError(503, '', safeError);
  const { payment } = await orderRequest<{ payment: Payment }>('/payments/' + order.paymentId + '/status', customerId, signal);
  if (payment?.id !== order.paymentId || payment.orderId !== order.id) throw new OrderError(503, '', safeError);
  return payment;
}

export function hostedPaymentUrl(value: unknown) {
  if (typeof value !== 'string') return;
  try {
    const url = new URL(value);
    const easyCheckout = url.origin === 'https://sandbox.sslcommerz.com' &&
      /^\/EasyCheckOut\/[A-Za-z0-9]{39}$/.test(url.pathname) && value === url.origin + url.pathname;
    if (['https://sandbox.sslcommerz.com', 'https://securepay.sslcommerz.com'].includes(url.origin) &&
        !url.username && !url.password && (url.pathname.startsWith('/gwprocess/') || easyCheckout)) return url.href;
  } catch {
    return;
  }
}

export async function startPayment(customerId: string, order: Order, signal: AbortSignal) {
  if (order.simulatedPayment === true) throw new OrderError(409, '', 'Use the payment simulator for this order.');
  const { payment, gatewayUrl } = await orderRequest<{ payment: Payment; gatewayUrl?: unknown }>(
    '/payments/sslcommerz/initiate', customerId, signal, { orderId: order.id });
  if (payment?.id !== order.paymentId || payment.orderId !== order.id) throw new OrderError(503, '', safeError);
  return { payment, url: payment.simulatedPayment === true ? undefined : hostedPaymentUrl(gatewayUrl) };
}

export async function simulatePayment(customerId: string, order: Order, outcome: DemoOutcome, signal: AbortSignal) {
  if (order.simulatedPayment !== true) throw new OrderError(409, '', 'This order is ineligible for simulated payment.');
  const { payment } = await orderRequest<{ payment: Payment }>(
    '/payments/demo', customerId, signal, { orderId: order.id, outcome });
  if (payment?.id !== order.paymentId || payment?.orderId !== order.id || payment.simulatedPayment !== true) {
    throw new OrderError(503, '', safeError);
  }
  return payment;
}

function journalKey(customerId: string, storeId: string) {
  return 'greenbasket-checkout-v1:' + encodeURIComponent(customerId) + ':' + encodeURIComponent(storeId);
}

function readJournal(customerId: string, storeId: string) {
  try {
    const value = JSON.parse(sessionStorage.getItem(journalKey(customerId, storeId)) ?? 'null');
    if (typeof value?.key === 'string' && keyPattern.test(value.key)) {
      return { key: value.key as string, orderId: typeof value.orderId === 'string' ? value.orderId as string : undefined };
    }
  } catch {
    return undefined;
  }
}

export function supersedesReleasedCheckout(order: Order, storeId: string) {
  return order.storeId === storeId && order.paymentMethod === 'sslcommerz' && order.paymentStatus === 'review' &&
    order.fulfillmentStatus === 'cancelled' && order.paymentHoldReleased === true;
}

export async function checkCheckoutSubmission(customerId: string, reviewed: CheckoutQuote, pending: string | undefined, signal: AbortSignal) {
  let releasedPrevious = false;
  if (pending) {
    try {
      const order = await readOrder(customerId, pending, signal);
      if (order.storeId !== reviewed.storeId) throw new OrderError(409, '', safeError);
      releasedPrevious = supersedesReleasedCheckout(order, reviewed.storeId);
      if (!releasedPrevious) return { state: 'recovered', order } as const;
    } catch (error) {
      if (!(error instanceof OrderError) || error.status !== 404 || error.code !== 'ORDER_NOT_FOUND') throw error;
    }
  }
  signal.throwIfAborted();
  const quote = await requestQuote(customerId, reviewed.storeId, reviewed.cartVersion, reviewed.quoteId, signal);
  const changed = (quote.onlinePaymentAvailable === true) !== (reviewed.onlinePaymentAvailable === true);
  return { state: changed ? 'payment-changed' as const : 'ready' as const, quote, releasedPrevious };
}

export function pendingOrderKey(customerId: string, storeId: string) {
  return readJournal(customerId, storeId)?.key;
}

export function savePendingOrder(customerId: string, storeId: string, key: string, orderId?: string) {
  try {
    sessionStorage.setItem(journalKey(customerId, storeId), JSON.stringify({ key, orderId }));
  } catch {
    // The active form still retains the key if browser storage is unavailable.
  }
}

export function clearFinishedOrder(customerId: string, storeId: string, orderId: string, lookupId: string) {
  const journal = readJournal(customerId, storeId);
  if (journal && (journal.orderId === orderId || journal.key === lookupId)) clearPendingOrder(customerId, storeId, journal.key);
}

export function clearPendingOrder(customerId: string, storeId: string, key: string) {
  if (pendingOrderKey(customerId, storeId) !== key) return;
  try {
    sessionStorage.removeItem(journalKey(customerId, storeId));
  } catch {
    // Recovery remains available while the browser keeps the key.
  }
}
