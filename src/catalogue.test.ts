import { describe, expect, it, vi } from 'vitest';
import {
  catalogueProducts, fetchCatalogue, previewCategories, previewProducts, previewOffers,
  productPrice, savingsPercent, shopLink, type Product,
} from './lib/catalogue';

describe('storefront catalogue', () => {
  it('covers every department and calculates discounts using the advertised prices', () => {
    expect(previewCategories.map(({ slug }) => slug)).toEqual(['vegetables', 'fruits', 'dairy', 'bakery', 'meat-and-fish', 'pantry']);
    for (const category of previewCategories) {
      expect(previewProducts.some((product) => product.category === category.slug)).toBe(true);
    }
    expect(previewOffers.length).toBeGreaterThanOrEqual(2);
    expect(previewOffers.every((product) => productPrice(product) < product.price && savingsPercent(product) > 0)).toBe(true);
  });

  it('uses a shareable shop target and finds a selected offer even if it is not featured', () => {
    const original = previewProducts[0];
    const offer: Product = { ...original, id: 'extra-offer', salePrice: 100 };
    expect(shopLink(offer.category, offer.id)).toBe(`/?category=${offer.category}&product=extra-offer#shop`);
    expect(catalogueProducts([original], [offer, original], original.category, offer.id)).toEqual([offer, original]);
    expect(catalogueProducts([original], [offer], 'bakery')).toEqual([]);
  });

  it('uses local data only after an explicit server signal in development', async () => {
    const preview = () => Promise.resolve(Response.json({ code: 'CATALOGUE_PREVIEW' }, { status: 503 }));
    const signal = new AbortController().signal;
    await expect(fetchCatalogue('featured', signal, preview, true)).resolves.toEqual(previewProducts);
    await expect(fetchCatalogue('featured', signal, preview, false)).rejects.toThrow();
    const offline = vi.fn(async () => Response.json({ error: 'Unavailable' }, { status: 503 }));
    await expect(fetchCatalogue('featured', signal, offline, true)).rejects.toThrow();
    const empty = () => Promise.resolve(Response.json({ items: [] }));
    await expect(fetchCatalogue('featured', signal, empty, true)).resolves.toEqual([]);
    const malformed = () => Promise.resolve(Response.json({ message: 'wrong shape' }));
    await expect(fetchCatalogue('featured', signal, malformed, true)).rejects.toThrow();
  });
});
