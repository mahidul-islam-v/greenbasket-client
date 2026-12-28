
import { describe, expect, it, vi } from 'vitest';
import { cancelConfirmation } from './components/ConfirmDialog';
import { safeAccountReturn } from './lib/auth-client';
import { getProductDraft, inventoryRequest, managerLoginDestination, productPatch, productPayload, stockState, validateProductDraft, type InventoryProduct, type ProductDraft } from './lib/inventory';

const draft: ProductDraft = {
  name: '  Fresh pears  ', description: 'Sweet and crisp.', category: 'fruits',
  unit: '1 kg', price: '120.50', stock: '5', isActive: false, isFeatured: true,
  hasDiscount: true, discountPrice: '99.75', discountStartsAt: '2026-06-01T09:12',
  discountEndsAt: '2026-06-05T09:12',
};

const legacyProduct: InventoryProduct = {
  id: 'legacy-pear', storeId: 'store-a', storeName: 'Test Orchard',
  name: 'Fresh pears', description: '', category: 'retired-category', unit: '1 kg',
  imageUrl: 'https://example.test/pears.jpg', price: 0, stock: 5, discount: null, inventoryVersion: null,
  isActive: true, isFeatured: false,
};
const categories = [{ slug: 'fruits', name: 'Fruits' }];

describe('manager inventory client contract', () => {
  it('validates and sends only a stock change for a free legacy product with no description', () => {
    const edit = { ...getProductDraft(legacyProduct), stock: '9' };
    expect(validateProductDraft(edit, categories, legacyProduct)).toEqual({});
    expect(productPatch(edit, legacyProduct)).toEqual({ stock: 9, inventoryVersion: null });
    expect(productPatch(getProductDraft(legacyProduct), legacyProduct)).toEqual({});
  });

  it('sends the original version with changed stock and keeps it out of unrelated edits', async () => {
    const product = { ...legacyProduct, inventoryVersion: 17 };
    const original = getProductDraft(product);
    expect(productPatch({ ...original, stock: '8', name: 'Ripe pears' }, product))
      .toEqual({ stock: 8, name: 'Ripe pears', inventoryVersion: 17 });
    expect(productPatch({ ...original, name: 'Ripe pears' }, product)).toEqual({ name: 'Ripe pears' });
    const response = vi.fn(async () => Response.json({
      code: 'INVENTORY_CHANGED', message: 'Reload the product.',
    }, { status: 409 }));
    await expect(inventoryRequest('/products/legacy-pear', { method: 'PATCH' }, response))
      .rejects.toMatchObject({ status: 409, code: 'INVENTORY_CHANGED', message: 'Reload the product.' });
  });

  it('requires valid product details for creation and validates changes to legacy fields', () => {
    const initial = getProductDraft(legacyProduct);
    expect(validateProductDraft(initial, categories)).toMatchObject({
      description: expect.any(String), price: expect.any(String), category: expect.any(String), imageUrl: expect.any(String),
    });
    expect(validateProductDraft({ ...initial, price: '-1', stock: '1.5', description: '  ', category: 'missing' }, categories, legacyProduct))
      .toMatchObject({ price: expect.any(String), stock: expect.any(String), description: expect.any(String), category: expect.any(String) });
    const edit = { ...initial, description: ' New description ', price: '2.50', category: 'fruits' };
    expect(validateProductDraft(edit, categories, legacyProduct)).toEqual({});
    expect(productPatch(edit, legacyProduct)).toEqual({ description: 'New description', price: 2.5, category: 'fruits' });
  });

  it('keeps unchanged discounts and photos out of patches and can remove a discount', () => {
    const discount = { price: 15, startsAt: '2026-06-01T04:30:06.028Z', endsAt: '2026-06-05T04:30:06.089Z' };
    const product = { ...legacyProduct, price: 20, discount };
    const initial = getProductDraft(product);
    expect(productPatch({ ...initial, isFeatured: true }, product)).toEqual({ isFeatured: true });
    expect(productPatch({ ...initial, hasDiscount: false }, product)).toEqual({ discount: null });
    expect(productPatch({ ...initial, discountPrice: '12' }, product, 'https://example.test/new.png'))
      .toEqual({ discount: { ...discount, price: 12 }, imageUrl: 'https://example.test/new.png' });
    expect(validateProductDraft({ ...initial, price: '14' }, categories, product)).toMatchObject({ discountPrice: expect.any(String) });
  });

  it('accepts unrelated edits and rescheduling for legacy prices beyond two decimal places', () => {
    const discount = { price: .555, startsAt: '2026-06-01T04:30:06.028Z', endsAt: '2026-06-05T04:30:06.089Z' };
    const product = { ...legacyProduct, price: 1.001, discount };
    const initial = getProductDraft(product);
    const stockEdit = { ...initial, stock: '8' };
    expect(validateProductDraft(stockEdit, categories, product)).toEqual({});
    expect(productPatch(stockEdit, product)).toEqual({ stock: 8, inventoryVersion: null });
    const timelineEdit = { ...initial, discountEndsAt: '2026-06-09T10:00' };
    expect(validateProductDraft(timelineEdit, categories, product)).toEqual({});
    expect(productPatch(timelineEdit, product)).toEqual({
      discount: { ...discount, endsAt: new Date(timelineEdit.discountEndsAt).toISOString() },
    });
    expect(validateProductDraft({ ...initial, price: '1.20' }, categories, product)).toEqual({});
    expect(validateProductDraft({ ...initial, price: '1.002', discountPrice: '.554' }, categories, product))
      .toMatchObject({ price: expect.any(String), discountPrice: expect.any(String) });
    expect(validateProductDraft({ ...initial, price: '.55' }, categories, product)).toHaveProperty('discountPrice');
  });

  it('closes an idle delete dialog before returning keyboard focus to the invoker', () => {
    const order: string[] = [];
    const dialog = { close: vi.fn(() => { order.push('close'); }) };
    const invoker = { isConnected: true, focus: vi.fn(() => { order.push('focus'); }) };
    const onCancel = vi.fn(() => { order.push('cancel'); });
    cancelConfirmation(true, dialog, invoker, null, onCancel);
    expect(order).toEqual([]);
    cancelConfirmation(false, dialog, invoker, null, onCancel);
    expect(order).toEqual(['close', 'cancel', 'focus']);
  });

  it('falls back to the inventory heading if the invoking row goes away', () => {
    const invoker = { isConnected: false, focus: vi.fn() };
    const heading = { isConnected: true, focus: vi.fn() };
    cancelConfirmation(false, { close: vi.fn() }, invoker, heading, vi.fn());
    expect(invoker.focus).not.toHaveBeenCalled();
    expect(heading.focus).toHaveBeenCalledOnce();
  });
  it('maps the draft to BDT prices, whole stock and timed UTC discounts', () => {
    expect(productPayload(draft, 'https://example.test/pears.jpg')).toMatchObject({
      name: 'Fresh pears', unit: '1 kg', category: 'fruits', price: 120.5, stock: 5, isActive: false,
      discount: { price: 99.75, startsAt: new Date(draft.discountStartsAt).toISOString(), endsAt: new Date(draft.discountEndsAt).toISOString() },
    });
    expect(productPayload({ ...draft, hasDiscount: false }, 'https://example.test/pears.jpg').discount).toBeNull();
  });

  it('keeps precise existing discount times when editing other fields', () => {
    const startsAt = '2026-06-01T04:30:06.028Z';
    const endsAt = '2026-06-05T04:30:06.089Z';
    const local = { discountStartsAt: draft.discountStartsAt, discountEndsAt: draft.discountEndsAt };
    expect(productPayload(draft, 'https://example.test/pears.jpg', { local, startsAt, endsAt }).discount).toEqual({ price: 99.75, startsAt, endsAt });
  });

  it('preserves safe manager destinations when a session expires', () => {
    for (const path of ['/dashboard/my-store', '/dashboard/my-store/product-1/edit']) {
      const login = new URL(managerLoginDestination(path), 'http://localhost:5173');
      const destination = safeAccountReturn(login.searchParams.get('next'));
      expect(new URL(destination, login.origin).searchParams.get('returnTo')).toBe(path);
    }
    expect(managerLoginDestination('/dashboard/my-store/../login')).toBe('/login?next=%2Fdashboard');
    expect(managerLoginDestination('//example.test/dashboard/my-store')).toBe('/login?next=%2Fdashboard');
  });

  it('uses the same stock boundaries as the inventory endpoint', () => {
    expect([0, 1, 5, 6].map(stockState)).toEqual(['out', 'low', 'low', 'in']);
  });

  it('forwards abort signals, multipart boundaries and session cookies', async () => {
    const request = vi.fn(async () => Response.json({ imageUrl: 'https://example.test/image.png' }, { status: 201 }));
    const form = new FormData();
    const signal = new AbortController().signal;
    await expect(inventoryRequest('/uploads', { method: 'POST', body: form, signal }, request)).resolves.toEqual({ imageUrl: 'https://example.test/image.png' });
    expect(request).toHaveBeenCalledWith('/api/v1/manager/uploads', { method: 'POST', body: form, signal, credentials: 'include' });
    request.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(inventoryRequest('/products/product-1', { method: 'DELETE' }, request)).resolves.toBeUndefined();
  });

  it('exposes actionable field errors and keeps backend failure details private', async () => {
    const request = vi.fn(async () => Response.json({ message: 'Check the product details.', fields: { stock: 'Enter whole units.' } }, { status: 400 }));
    await expect(inventoryRequest('/products', {}, request)).rejects.toMatchObject({
      status: 400, message: 'Check the product details.', fields: { stock: 'Enter whole units.' },
    });
    request.mockResolvedValueOnce(Response.json({ error: 'Private internal connection issue.' }, { status: 503 }));
    await expect(inventoryRequest('/products', {}, request)).rejects.toMatchObject({
      status: 503, message: 'Inventory services are temporarily unavailable.',
    });
  });
});
