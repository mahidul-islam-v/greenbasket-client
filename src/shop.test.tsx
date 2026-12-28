import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { BasketContext } from './App';
import { Pagination } from './components/Pagination';
import { ProductCard } from './components/ProductCard';
import { previewProducts } from './lib/catalogue';
import { fetchProduct, fetchShop, readShopQuery, shopParams, shopPageSize } from './lib/shop';
import { Login } from './pages/Login';
import { Shop } from './pages/Shop';

const signal = new AbortController().signal;
const query = (params: string) => readShopQuery(new URLSearchParams(params));

describe('shop URL and page controls', () => {
  it('round-trips search, filters, sort and page, including a zero price limit', () => {
    const params = 'q=sour+dough&category=bakery&store=Crumb+%26+Crust&minPrice=0&maxPrice=260.50&availability=in&sort=price-desc&page=2';
    expect(shopParams(query(params)).toString()).toBe(params);
    expect(query(params)).toMatchObject({ q: 'sour dough', store: 'Crumb & Crust', minPrice: '0', page: 2 });
    const html = renderToStaticMarkup(<MemoryRouter><Pagination query={query(params)} totalPages={3} /></MemoryRouter>);
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('aria-label="Page 2"');
    expect(html).toContain('aria-label="Next page"');
    expect(html).toContain('store=Crumb+%26+Crust');
    expect(html).toContain('sort=price-desc&amp;page=3');
  });

  it('discards malformed URL values and rejects duplicate filter keys', () => {
    expect(query('q=one&q=two&category=../bakery&minPrice=1e2&maxPrice=-5&availability=yes&sort=constructor&page=2e2'))
      .toEqual(query(''));
    expect(query('minPrice=20&maxPrice=10')).toEqual(query(''));
    expect(query('q=%00test&store=%0DMarket&page=99999999999999999999')).toEqual(query(''));
  });

  it('renders search, filter controls and a loading skeleton on the public route', () => {
    const basket: BasketContext = { counts: new Map(), adjustBasket: vi.fn(), refreshBasket: vi.fn() };
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/shop?q=Loaf&category=bakery&sort=price-asc']}>
        <Routes>
          <Route element={<Outlet context={basket} />}><Route path="/shop" element={<Shop />} /></Route>
        </Routes>
      </MemoryRouter>,
    );
    expect(html).toContain('Search products by name');
    expect(html).toContain('aria-label="Loading products"');
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).toContain('aria-labelledby="drawer-filter-title"');
    expect(html).toContain('value="bakery" selected');
    expect(html).toContain('value="price-asc" selected');
    expect(html).toContain('value="Loaf"');
  });

  it('links cards to product details and preserves the selected product for login', () => {
    const product = previewProducts[0];
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/login?next=%2Fproducts%2Favocado']}>
        <ProductCard product={product} selected={false} count={0} onAdd={vi.fn()} />
        <Login />
      </MemoryRouter>,
    );
    expect(html).toContain('href="/products/avocado"');
    expect(html).toContain('View Details');
    expect(html).toContain('Log in to view your selected product.');
    expect(html).toContain('/register?next=%2Fproducts%2Favocado');
  });
});

describe('shop transport', () => {
  it('requests the complete products endpoint and validates response metadata', async () => {
    const payload = { items: [previewProducts[0]], page: 2, pageSize: shopPageSize, total: 13, totalPages: 2,
      filters: { categories: ['fruits'], stores: ['Orchard & Co.'] } };
    const request = vi.fn(async () => Response.json(payload));
    await expect(fetchShop('page=2', signal, request, false)).resolves.toEqual(payload);
    expect(request).toHaveBeenCalledWith('/api/v1/products?page=2', signal);
    await expect(fetchShop('page=2', signal, async () => Response.json({ ...payload, pageSize: 5 }), false)).rejects.toThrow();
  });

  it('permits an explicit dev preview and honors effective price, stock, and page filters', async () => {
    const preview = async () => Response.json({ code: 'CATALOGUE_PREVIEW' }, { status: 503 });
    const [first, second, deal, unavailable] = await Promise.all([
      fetchShop('', signal, preview, true),
      fetchShop('page=2', signal, preview, true),
      fetchShop('q=Sweet+Strawberries&minPrice=229&maxPrice=231', signal, preview, true),
      fetchShop('availability=out', signal, preview, true),
    ]);
    expect(first).toMatchObject({ preview: true, total: 13, totalPages: 2 });
    expect(first.items).toHaveLength(12);
    expect(second.items).toHaveLength(1);
    expect(second.items.every((product) => !first.items.includes(product))).toBe(true);
    expect(deal.items.map(({ id }) => id)).toEqual(['strawberries']);
    expect(unavailable.items.map(({ id }) => id)).toEqual(['strawberries-family']);
    await expect(fetchShop('', signal, preview, false)).rejects.toMatchObject({ status: 503 });
    await expect(fetchShop('', signal, async () => Response.json({ error: 'offline' }, { status: 503 }), true)).rejects.toMatchObject({ status: 503 });
  });

  it('keeps detail requests authenticated and makes unauthorized and missing states distinguishable', async () => {
    const product = { ...previewProducts[1], storeId: 'orchard', description: 'Seasonal berries.', savings: 60 };
    const request = vi.fn(async () => Response.json({ product }));
    await expect(fetchProduct(product.id, signal, request, false)).resolves.toEqual(product);
    expect(request).toHaveBeenCalledWith('/api/v1/products/strawberries', signal);
    const guest = async () => Response.json({ code: 'CATALOGUE_PREVIEW' }, { status: 401 });
    const missing = async () => Response.json({ error: 'Product not found.' }, { status: 404 });
    await expect(fetchProduct(product.id, signal, guest, true)).rejects.toMatchObject({ status: 401 });
    await expect(fetchProduct(product.id, signal, missing, true)).rejects.toMatchObject({ status: 404 });
  });
});
