import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { DeliveryForm, validateDelivery } from './components/DeliveryForm';
import { OrderSummary } from './components/OrderSummary';
import { hostedPaymentUrl, type Order, type Payment } from './lib/orders';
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

  it('permits only a hosted SSLCommerz payment URL from the API', () => {
    expect(hostedPaymentUrl('https://securepay.sslcommerz.com/gwprocess/v4/gw.php')).toBeTruthy();
    for (const address of ['//securepay.sslcommerz.com', 'https://securepay.sslcommerz.com.evil.test/gwprocess/',
      'https://user@securepay.sslcommerz.com/gwprocess/', 'http://securepay.sslcommerz.com/gwprocess/']) {
      expect(hostedPaymentUrl(address)).toBeUndefined();
    }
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
