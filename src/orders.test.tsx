import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { DeliveryForm, PaymentChoices, validateDelivery } from './components/DeliveryForm';
import { OrderSummary } from './components/OrderSummary';
import type { CheckoutQuote } from './lib/cart';
import { checkCheckoutSubmission, clearFinishedOrder, hostedPaymentUrl, pendingOrderKey, savePendingOrder,
  readDemoMode, simulatePayment, startPayment, submitOrder, supersedesReleasedCheckout,
  type Order, type OrderInput, type Payment } from './lib/orders';
import { orderResultContent } from './pages/OrderResult';

const delivery = { name: 'Alice Market', phone: '01712345678', address: '7 Orchard Lane',
  city: 'Dhaka', postcode: '1207' };
const order: Order = {
  id: '0'.repeat(24), orderNumber: 'GB-001', currency: 'BDT', storeId: 'east', storeName: 'Farm Shop',
  lines: [{ name: 'Peaches', productId: 'peach', imageUrl: null, quantity: 2, unit: '1 kg', lineTotalPoisha: 20006 }],
  subtotalPoisha: 20006, savingsPoisha: 3996, deliveryPoisha: 6000, totalPoisha: 26006,
  paymentMethod: 'sslcommerz', paymentStatus: 'unpaid', fulfillmentStatus: 'awaiting-payment', delivery,
};

describe('order result and payment controls', () => {
  it('uses only the three requested COD fields and collects extra address details only online', () => {
    const form = (payment: 'cod' | 'sslcommerz') => renderToStaticMarkup(
      <DeliveryForm values={delivery} errors={{}} disabled={false} payment={payment} change={vi.fn()} />,
    );
    expect(form('cod').match(/<input\b/g)).toHaveLength(3);
    expect(form('sslcommerz').match(/<input\b/g)).toHaveLength(5);
    expect(form('sslcommerz')).not.toContain('name="email"');
    expect(validateDelivery(delivery).delivery).toEqual({ name: delivery.name, phone: delivery.phone, address: delivery.address });
    expect(validateDelivery(delivery, 'sslcommerz')).toEqual({ delivery, errors: {} });
    expect(validateDelivery({ ...delivery, postcode: 'one' }, 'sslcommerz').errors.postcode).toMatch(/4-digit/);
  });

  it.each([
    ['paid', 'Payment confirmed'], ['pending', 'Payment pending'], ['failed', 'Payment failed'],
    ['cancelled', 'Payment cancelled'], ['expired', 'Payment session expired'], ['review', 'Payment under review'],
  ] as const)('uses verified %s status for the result title', (status, title) => {
    const payment: Payment = { id: 'a'.repeat(24), orderId: order.id, status,
      canContinue: false, canRetry: false, needsReview: false };
    expect(orderResultContent(order, payment).title).toBe(title);
  });

  it('shows COD placement separately from an online payment or an unpaid checkout', () => {
    expect(orderResultContent({ ...order, paymentMethod: 'cod', fulfillmentStatus: 'pending' }).title).toBe('Order placed');
    expect(orderResultContent(order).title).toBe('Payment pending');
    const summary = renderToStaticMarkup(<OrderSummary summary={order} showLines />);
    for (const value of ['৳240.02', '৳39.96', '৳60</dd>', '৳260.06', 'Peaches']) {
      expect(summary).toContain(value);
    }
  });

  it('accepts only canonical sandbox EasyCheckOut links with one opaque token', () => {
    const origin = 'https://sandbox.sslcommerz.com';
    const token = 'Ab3'.repeat(13);
    const path = '/EasyCheckOut/' + token;
    const parse = (value: string) => hostedPaymentUrl(value);
    expect(parse(origin + path)).toBe(origin + path);
    for (const invalid of [
      'https://securepay.sslcommerz.com' + path, 'https://sandbox.sslcommerz.com.example.test' + path,
      'https://user@sandbox.sslcommerz.com' + path, 'http://sandbox.sslcommerz.com' + path,
      origin + ':8443' + path, origin + path + '/extra', origin + path + '?next=elsewhere',
      origin + path + '#fragment', origin + '/other/..' + path, origin + path.slice(0, -1),
      origin + path + 'X', origin + '/EasyCheckOut/%2F' + token,
    ]) expect(parse(invalid)).toBeUndefined();
  });

  it('permits only a hosted SSLCommerz payment URL from the API', () => {
    expect(hostedPaymentUrl('https://securepay.sslcommerz.com/gwprocess/v4/gw.php')).toBeTruthy();
    for (const address of ['//securepay.sslcommerz.com', 'https://securepay.sslcommerz.com.evil.test/gwprocess/',
      'https://user@securepay.sslcommerz.com/gwprocess/', 'http://securepay.sslcommerz.com/gwprocess/']) {
      expect(hostedPaymentUrl(address)).toBeUndefined();
    }
  });
});

describe('assignment payment simulation', () => {
  const demoOrder = { ...order, paymentId: 'a'.repeat(24), simulatedPayment: true } as const;
  const signal = new AbortController().signal;

  it('uses explicit demo labels for checkout and all payment outcomes', () => {
    const html = renderToStaticMarkup(<PaymentChoices value="sslcommerz" disabled={false}
      onlinePaymentAvailable demo change={vi.fn()} />);
    expect(html).toContain('Simulated payment');
    expect(html).toContain('No money will be charged');
    expect(html).not.toContain('SSLCommerz');
    expect(orderResultContent(demoOrder).title).toBe('Demo payment pending');
    for (const [status, title] of [
      ['paid', 'Demo payment succeeded'], ['failed', 'Demo payment failed'], ['cancelled', 'Demo payment cancelled'],
      ['expired', 'Demo payment expired'],
    ] as const) {
      expect(orderResultContent(demoOrder, { id: demoOrder.paymentId, orderId: demoOrder.id, status,
        canContinue: false, canRetry: true, needsReview: false, simulatedPayment: true }).title).toBe(title);
    }
  });

  it('accepts demo mode only when the backend explicitly enables it', async () => {
    const request = vi.fn().mockResolvedValueOnce(Response.json({ enabled: true }))
      .mockResolvedValueOnce(Response.json({ enabled: 'true' }))
      .mockResolvedValueOnce(Response.json({ enabled: true }, { status: 503 }))
      .mockRejectedValueOnce(new Error('Offline'));
    vi.stubGlobal('fetch', request);
    try {
      for (const enabled of [true, false, false, false]) await expect(readDemoMode(signal)).resolves.toBe(enabled);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('sends only the authenticated demo request and checks the returned payment identity', async () => {
    const payment: Payment = { id: demoOrder.paymentId, orderId: demoOrder.id, status: 'failed',
      canContinue: false, canRetry: true, needsReview: false, simulatedPayment: true };
    const request = vi.fn().mockResolvedValueOnce(Response.json({ payment }))
      .mockResolvedValueOnce(Response.json({ payment: { ...payment, orderId: 'other-order' } }));
    vi.stubGlobal('fetch', request);
    try {
      await expect(startPayment('alice', demoOrder, signal)).rejects.toMatchObject({ status: 409 });
      await expect(simulatePayment('alice', order, 'success', signal)).rejects.toMatchObject({ status: 409 });
      expect(request).not.toHaveBeenCalled();
      await expect(simulatePayment('alice', demoOrder, 'failure', signal)).resolves.toEqual(payment);
      const [path, args] = request.mock.calls[0];
      expect(path).toBe('/api/v1/payments/demo');
      expect(args.method).toBe('POST');
      expect(args.credentials).toBe('include');
      expect(new Headers(args.headers).get('X-GreenBasket-Customer')).toBe('alice');
      expect(JSON.parse(args.body)).toEqual({ orderId: demoOrder.id, outcome: 'failure' });
      await expect(simulatePayment('alice', demoOrder, 'failure', signal)).rejects.toMatchObject({ status: 503 });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('availability and pending checkout preflight', () => {
  const key = '00000000-0000-0000-0000-000000000001';
  const quote: CheckoutQuote = { ...order, lines: [], quoteId: 'a'.repeat(64), cartVersion: 5 };
  const signal = () => new AbortController().signal;

  it('offers an enabled online choice only after confirmation from the quote', () => {
    const render = (onlinePaymentAvailable?: boolean) => renderToStaticMarkup(<PaymentChoices
      value="cod" disabled={false} onlinePaymentAvailable={onlinePaymentAvailable} change={vi.fn()} />);
    const onlineInput = (html: string) => html.match(/<input[^>]*value="sslcommerz"[^>]*>/)?.[0];
    expect(onlineInput(render())).toContain('disabled');
    expect(onlineInput(render(false))).toContain('disabled');
    expect(onlineInput(render(true))).not.toContain('disabled');
  });

  it.each([[true, false], [false, true], [true, undefined]])('requires reconfirmation when the quote changes from %s to %s',
    async (previous, current) => {
      const fetchQuote = vi.fn(async () => Response.json({ quote: { ...quote, onlinePaymentAvailable: current } }));
      vi.stubGlobal('fetch', fetchQuote);
      try {
        const first = await checkCheckoutSubmission('alice', { ...quote, onlinePaymentAvailable: previous }, undefined, signal());
        expect(first.state).toBe('payment-changed');
        if (first.state !== 'payment-changed') throw new Error('Expected a refreshed quote');
        const confirmed = await checkCheckoutSubmission('alice', first.quote, undefined, signal());
        expect(confirmed.state).toBe('ready');
        expect(fetchQuote).toHaveBeenCalledTimes(2);
      } finally {
        vi.unstubAllGlobals();
      }
    });

  it.each(['<html>Gateway error</html>', '{"order":', 'null', '{}', '{"order":{"id":1}}'])(
    'treats a malformed successful order submission as ambiguous (%s)', async (body) => {
      const fetchOrder = vi.fn().mockResolvedValueOnce(new Response(body, { status: 201 }))
        .mockResolvedValueOnce(Response.json({ order }));
      vi.stubGlobal('fetch', fetchOrder);
      try {
        const { storeId, quoteId, cartVersion } = quote;
        const input: OrderInput = { storeId, quoteId, cartVersion, paymentMethod: order.paymentMethod, delivery };
        await expect(submitOrder('alice', input, key, signal())).rejects.toMatchObject({ status: 503 });
        await expect(checkCheckoutSubmission('alice', quote, key, signal())).resolves.toEqual({ state: 'recovered', order });
        expect(new Headers(fetchOrder.mock.calls[0][1].headers).get('Idempotency-Key')).toBe(key);
        expect(fetchOrder.mock.calls[1][0]).toBe('/api/v1/orders/' + key);
      } finally {
        vi.unstubAllGlobals();
      }
    });

  it('resolves a saved order before attempting to reload a stale or unavailable quote', async () => {
    const fetchOrder = vi.fn(async (path: string) => {
      if (path === '/api/v1/orders/' + key) return Response.json({ order });
      throw new Error('Cart changed and quote endpoint is unavailable');
    });
    vi.stubGlobal('fetch', fetchOrder);
    try {
      await expect(checkCheckoutSubmission('alice', quote, key, signal())).resolves.toEqual({ state: 'recovered', order });
      expect(fetchOrder).toHaveBeenCalledExactlyOnceWith('/api/v1/orders/' + key, expect.objectContaining({ method: 'GET' }));
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('refreshes the quote after an explicitly released hold or a missing order and stops on lookup failure', async () => {
    const fetchOrder = vi.fn().mockResolvedValueOnce(Response.json({ order: { ...order, paymentStatus: 'review',
      fulfillmentStatus: 'cancelled', paymentHoldReleased: true } })).mockResolvedValueOnce(Response.json({ quote }))
      .mockResolvedValueOnce(Response.json({ code: 'ORDER_NOT_FOUND' }, { status: 404 })).mockResolvedValueOnce(Response.json({ quote }))
      .mockResolvedValueOnce(Response.json({ code: 'ORDERS_UNAVAILABLE' }, { status: 503 }));
    vi.stubGlobal('fetch', fetchOrder);
    try {
      await expect(checkCheckoutSubmission('alice', quote, key, signal())).resolves.toMatchObject({ state: 'ready', releasedPrevious: true });
      await expect(checkCheckoutSubmission('alice', quote, key, signal())).resolves.toMatchObject({ state: 'ready', releasedPrevious: false });
      await expect(checkCheckoutSubmission('alice', quote, key, signal())).rejects.toMatchObject({ status: 503 });
      expect(fetchOrder).toHaveBeenCalledTimes(5);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('released checkout recovery', () => {
  const released = { ...order, paymentStatus: 'review', fulfillmentStatus: 'cancelled', paymentHoldReleased: true } as const;

  it('reports cancelled fulfillment and the disputed payment even when payment status could not load', () => {
    const result = orderResultContent(released);
    expect(result).toEqual({
      kind: 'cancelled', title: 'Order cancelled',
      message: 'The stock hold was released and delivery was cancelled. The payment remains under review.',
    });
    expect(orderResultContent(released, { id: 'a'.repeat(24), orderId: order.id, status: 'review',
      canContinue: false, canRetry: true, needsReview: true })).toEqual(result);
    expect(orderResultContent({ ...released, paymentHoldReleased: undefined })).toMatchObject({
      kind: 'review', title: 'Payment under review',
    });
  });

  it('clears only the matching customer and store checkout journal entry', () => {
    const records = new Map<string, string>();
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => records.get(key),
      setItem: (key: string, value: string) => records.set(key, value),
      removeItem: (key: string) => records.delete(key),
    });
    try {
      const releaseKey = '00000000-0000-0000-0000-000000000001';
      const newerKey = '00000000-0000-0000-0000-000000000002';
      savePendingOrder('alice', order.storeId, releaseKey, order.id);
      savePendingOrder('bob', order.storeId, releaseKey, order.id);
      savePendingOrder('alice', 'west', releaseKey, order.id);
      clearFinishedOrder('alice', order.storeId, order.id, order.id);
      expect(pendingOrderKey('alice', order.storeId)).toBeUndefined();
      expect(pendingOrderKey('bob', order.storeId)).toBe(releaseKey);
      expect(pendingOrderKey('alice', 'west')).toBe(releaseKey);
      savePendingOrder('alice', order.storeId, newerKey, 'b'.repeat(24));
      clearFinishedOrder('alice', order.storeId, order.id, releaseKey);
      expect(pendingOrderKey('alice', order.storeId)).toBe(newerKey);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('supersedes a saved checkout only for an explicitly released dispute at the same store', () => {
    expect(supersedesReleasedCheckout(released, order.storeId)).toBe(true);
    expect(supersedesReleasedCheckout(released, 'other-store')).toBe(false);
    expect(supersedesReleasedCheckout({ ...released, fulfillmentStatus: 'payment-review' }, order.storeId)).toBe(false);
    expect(supersedesReleasedCheckout({ ...released, paymentHoldReleased: undefined }, order.storeId)).toBe(false);
    expect(supersedesReleasedCheckout({ ...released, paymentMethod: 'cod' }, order.storeId)).toBe(false);
  });
});

describe('customer order cancellation result', () => {
  it('shows a cancelled COD order without implying payment is due', () => {
    expect(orderResultContent({ ...order, paymentMethod: 'cod', fulfillmentStatus: 'cancelled' })).toMatchObject({
      kind: 'cancelled', title: 'Order cancelled',
    });
  });
});

describe('fulfilled customer order results', () => {
  it('shows cash collection and fulfillment separately', () => {
    const order = { paymentMethod: 'cod', fulfillmentStatus: 'delivered', paymentStatus: 'paid' } as const;
    expect(orderResultContent(order as Order)).toMatchObject({ title: 'Order delivered', message: expect.stringContaining('Payment collected') });
  });

  it('leads with fulfillment once a verified online order is out for delivery', () => {
    const order = { paymentMethod: 'sslcommerz', fulfillmentStatus: 'out-for-delivery', paymentStatus: 'paid' } as const;
    expect(orderResultContent(order as Order)).toMatchObject({ title: 'Order out for delivery' });
  });
});
