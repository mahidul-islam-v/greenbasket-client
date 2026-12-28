import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { validateDelivery } from './components/DeliveryForm';
import type { CustomerContext } from './components/ProtectedRoute';
import { Cart } from './pages/Cart';
import { Checkout } from './pages/Checkout';
import type { CartGroup } from './lib/cart';
import { guestMergeItems, parseCheckoutStore, readPendingTransfer, requestQuote, transferOwnerKey } from './lib/cart';
import { previewProducts } from './lib/catalogue';

describe('cart and checkout payloads', () => {
  it('migrates guest quantities without sending product, store, ownership or pricing details', () => {
    const product = { ...previewProducts[0], description: 'protected detail', storeId: 'private' };
    expect(guestMergeItems({ avocado: { product, count: 2 }, broccoli: 1 })).toEqual([
      { productId: 'avocado', quantity: 2 }, { productId: 'broccoli', quantity: 1 },
    ]);
  });

  it('requires exactly one valid checkout store', () => {
    expect(parseCheckoutStore(new URLSearchParams('store=store-A'))).toBe('store-A');
    for (const value of ['', 'store=', 'store=a&store=b', 'store=../other', 'store=a&user=b']) {
      expect(parseCheckoutStore(new URLSearchParams(value))).toBeUndefined();
    }
  });
});



describe('pending guest transfer privacy', () => {
  const mergeId = '94d56836-585b-4477-b5e2-f0544b64ce6a';

  it('binds a pending basket to one customer without recording an account ID', async () => {
    const owner = await transferOwnerKey(mergeId, 'first-customer');
    expect(owner).toMatch(/^[a-f\d]{64}$/);
    expect(owner).toBe(await transferOwnerKey(mergeId, 'first-customer'));
    expect(owner).not.toBe(await transferOwnerKey(mergeId, 'second-customer'));
    expect(owner).not.toBe(await transferOwnerKey('2617625d-0b1f-41bf-b83b-35781a71954c', 'first-customer'));
    const raw = JSON.stringify({ owner, items: [{ productId: 'apples', quantity: 2 }] });
    expect(raw).not.toContain('first-customer');
    expect(readPendingTransfer(mergeId, raw)).toMatchObject({ mergeId, owner, items: [{ productId: 'apples', quantity: 2 }] });
    expect(readPendingTransfer(mergeId, JSON.stringify({ owner, items: [{ productId: 'apples', quantity: -1 }] }))).toBeUndefined();
  });
});

const store: CartGroup = {
  storeId: 'east', storeName: 'Orchard & Co.', canCheckout: true, quoteId: '0'.repeat(64),
  subtotalPoisha: 7002, savingsPoisha: 2999, deliveryPoisha: 6000, totalPoisha: 13002,
  lines: [{
    productId: 'apples', name: 'Apples', imageUrl: null, unit: '1 kg', stock: 2, issue: null,
    storeId: 'east', storeName: 'Orchard & Co.', quantity: 1, inventoryVersion: 2,
    unitPricePoisha: 7002, regularPricePoisha: 10001, lineTotalPoisha: 7002, savingsPoisha: 2999,
  }],
};

function renderCustomer(path: string, groups = [store]) {
  const context: CustomerContext = {
    account: { user: { id: 'alice', name: 'Alice Market', email: 'alice@example.test', image: null, role: 'customer' },
      dashboard: 'customer', storeId: null },
    basket: {
      count: groups.length, cart: { version: 5, count: groups.length, groups }, counts: new Map(),
      customerId: 'alice', busy: false, preview: { count: 0, subtotal: 0, lines: [] }, isGuest: false,
      sessionState: 'customer', signedOut: vi.fn(), error: undefined, adjustments: undefined, noticeId: undefined,
      retry: vi.fn(), adjustBasket: vi.fn(), refreshBasket: vi.fn(), setQuantity: vi.fn(),
    },
  };
  return renderToStaticMarkup(<MemoryRouter initialEntries={[path]}>
    <Routes><Route element={<Outlet context={context} />}>
      <Route path="/cart" element={<Cart />} />
      <Route path="/checkout" element={<Checkout />} />
    </Route></Routes>
  </MemoryRouter>);
}

describe('checkout payment availability payload', () => {
  it.each([undefined, 'true', false, true])('accepts only an explicit boolean from the server (%s)', async (onlinePaymentAvailable) => {
    const response = { quote: { ...store, cartVersion: 5, currency: 'BDT', onlinePaymentAvailable } };
    const fetchQuote = vi.fn(async () => Response.json(response));
    vi.stubGlobal('fetch', fetchQuote);
    try {
      const quote = await requestQuote('alice', store.storeId!, 5, store.quoteId!);
      expect(quote.onlinePaymentAvailable).toBe(typeof onlinePaymentAvailable === 'boolean' ? onlinePaymentAvailable : undefined);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('customer cart and checkout surfaces', () => {
  it('renders independently keyed checkout actions and unavailable line controls', () => {
    const blocked: CartGroup = {
      ...store, storeId: 'west', canCheckout: false, quoteId: null,
      lines: [{ ...store.lines[0], storeId: 'west', issue: 'out-of-stock', productId: 'pears', name: 'Pears' }],
    };
    const html = renderCustomer('/cart', [store, blocked]);
    expect(html).toContain('href="/checkout?store=east"');
    expect(html).not.toContain('href="/checkout?store=west"');
    expect(html).toContain('Out of stock');
    expect(html).toContain('Remove Pears from basket');
    expect(html).toContain('৳130.02');
    expect(html).toContain('Subtotal before discounts');
    expect(html).toContain('৳100.01');
    expect(html).toContain('<span>−</span>৳29.99');
  });

  it('prefills account details and shows both payment choices for one store', () => {
    const html = renderCustomer('/checkout?store=east');
    expect(html).toContain('value="Alice Market"');
    expect(html).toContain('Delivery address');
    expect(html).not.toContain('name="email"');
    expect(html).toContain('Cash on delivery');
    expect(html).toContain('value="sslcommerz"');
    expect(html).toContain('Online payment is unavailable for this order.');
    expect(html).toMatch(/<input(?=[^>]*value="sslcommerz")(?=[^>]*disabled="")[^>]*>/);
    expect(html).toContain('Review order');
    expect(renderCustomer('/checkout?store=other')).toContain('This store has no items in your basket.');
  });

  it('trims a valid delivery form and reports individual invalid fields', () => {
    const values = { name: ' Alice ', phone: '+880 1700-000000', address: ' 52 Market Lane ' };
    expect(validateDelivery(values)).toMatchObject({ delivery: { name: 'Alice', address: '52 Market Lane' }, errors: {} });
    expect(validateDelivery({ ...values, phone: 'shop', address: '' }).errors).toEqual({
      phone: 'Enter a phone number with 7 to 15 digits.', address: 'Enter a valid delivery address.',
    });
  });
});
