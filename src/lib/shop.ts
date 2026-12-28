import { useEffect, useState } from 'react';
import { apiFetch } from './auth-client';
import { isProduct, previewProducts, productPrice, type Product } from './catalogue';

export const shopPageSize = 12;
export const shopSorts = {
  'name-asc': 'Name A–Z',
  'name-desc': 'Name Z–A',
  'price-asc': 'Price low to high',
  'price-desc': 'Price high to low',
};
type ShopSort = keyof typeof shopSorts;
type Availability = '' | 'in' | 'out';
export type ShopFilters = {
  category: string;
  store: string;
  minPrice: string;
  maxPrice: string;
  availability: Availability;
};
export type ShopQuery = ShopFilters & { q: string; sort: ShopSort; page: number };
export type ShopFacets = { categories: string[]; stores: string[] };
export type ShopPage = { items: Product[]; page: number; pageSize: number; total: number; totalPages: number; filters: ShopFacets; preview?: true };
export type DetailedProduct = Product & { storeId: string | null; description: string; savings: number };

export const emptyFilters: ShopFilters = { category: '', store: '', minPrice: '', maxPrice: '', availability: '' };
const noFacets: ShopFacets = { categories: [], stores: [] };
const safeText = (input: string, limit: number) => input.length <= limit && !/[\u0000-\u001f\u007f]/.test(input) ? input.trim() : '';

export function validShopAmount(value: string) {
  return !value || (/^\d{1,10}(?:\.\d{1,2})?$/.test(value) && Number(value) <= 1_000_000_000);
}

export function readShopQuery(params: URLSearchParams): ShopQuery {
  const read = (key: string) => params.getAll(key).length === 1 ? params.get(key) ?? '' : '';
  const category = read('category');
  const availability = read('availability');
  const sort = read('sort');
  const page = read('page');
  let minPrice = read('minPrice');
  let maxPrice = read('maxPrice');
  if (!validShopAmount(minPrice)) minPrice = '';
  if (!validShopAmount(maxPrice)) maxPrice = '';
  if (minPrice && maxPrice && Number(minPrice) > Number(maxPrice)) [minPrice, maxPrice] = ['', ''];
  return {
    q: safeText(read('q'), 120),
    category: category.length <= 64 && /^[a-z\d]+(?:-[a-z\d]+)*$/.test(category) ? category : '',
    store: safeText(read('store'), 120), minPrice, maxPrice,
    availability: availability === 'in' || availability === 'out' ? availability : '',
    sort: Object.hasOwn(shopSorts, sort) ? sort as ShopSort : 'name-asc',
    page: /^[1-9]\d{0,14}$/.test(page) && Number.isSafeInteger(Number(page) * shopPageSize) ? Number(page) : 1,
  };
}

export function shopParams({ q, category, store, minPrice, maxPrice, availability, sort, page }: ShopQuery) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ q, category, store, minPrice, maxPrice, availability })) {
    if (value) params.set(key, value);
  }
  if (sort !== 'name-asc') params.set('sort', sort);
  if (page > 1) params.set('page', String(page));
  return params;
}

type PreviewProduct = Product & { description: string };
const [avocado, strawberries, broccoli, sourdough, milk, salmon, oats, oranges] = previewProducts;
const previewShop: PreviewProduct[] = [
  { ...avocado, description: 'Creamy Hass avocados for toast, salads and dips.' },
  { ...strawberries, description: 'Sweet strawberries for snacking or spooning over breakfast.' },
  { ...broccoli, description: 'A crisp head of broccoli ready to roast, steam or stir-fry.' },
  { ...sourdough, description: 'A country loaf with a crackly crust and a gently tangy center.' },
  { ...milk, description: 'Whole milk for coffee, cereal and cooking.' },
  { ...salmon, description: 'Two salmon fillets, ready to pan-sear or roast.' },
  { ...oats, description: 'Classic rolled oats for porridge, granola and baking.' },
  { ...oranges, description: 'Sweet oranges for snacking, juicing and salads.' },
  { ...broccoli, id: 'broccoli-pair', name: 'Broccoli Pair', unit: '2 heads', price: 285, stock: 9, description: 'Two heads of broccoli, portioned for a family meal.' },
  { ...strawberries, id: 'strawberries-family', name: 'Strawberry Family Pack', unit: '500 g', price: 550, salePrice: null, stock: 0, description: 'A larger pack of sweet strawberries for sharing.' },
  { ...milk, id: 'milk-two', name: 'Whole Milk Twin Pack', unit: '2 × 1 L', price: 240, stock: 7, description: 'Two one-liter bottles of whole milk.' },
  { ...oats, id: 'oats-family', name: 'Rolled Oats Family Pack', unit: '1 kg', price: 399, stock: 12, description: 'A family-size bag of rolled oats for the breakfast shelf.' },
  { ...sourdough, id: 'sourdough-half', name: 'Half Sourdough Loaf', unit: '½ loaf', price: 165, salePrice: null, stock: 3, description: 'Half of the classic country sourdough loaf.' },
];

const alphabet = new Intl.Collator('en');
function previewPage(query: ShopQuery): ShopPage {
  const items = previewShop.filter((product) =>
    (!query.q || product.name.toLowerCase().includes(query.q.toLowerCase())) &&
    (!query.category || product.category === query.category) &&
    (!query.store || product.storeName === query.store) &&
    (!query.minPrice || productPrice(product) >= Number(query.minPrice)) &&
    (!query.maxPrice || productPrice(product) <= Number(query.maxPrice)) &&
    (!query.availability || (query.availability === 'in' ? product.stock > 0 : product.stock === 0)));
  items.sort((a, b) => {
    const name = alphabet.compare(a.name, b.name);
    const amount = productPrice(a) - productPrice(b);
    const comparison = { 'name-asc': name, 'name-desc': -name, 'price-asc': amount || name, 'price-desc': -amount || name };
    return comparison[query.sort] || alphabet.compare(a.id, b.id);
  });
  const offset = (query.page - 1) * shopPageSize;
  return {
    items: items.slice(offset, offset + shopPageSize), page: query.page, pageSize: shopPageSize,
    total: items.length, totalPages: Math.ceil(items.length / shopPageSize),
    filters: {
      categories: [...new Set(previewShop.map(({ category }) => category))].sort(alphabet.compare),
      stores: [...new Set(previewShop.map(({ storeName }) => storeName))].sort(alphabet.compare),
    },
    preview: true,
  };
}

class ShopError extends Error {
  constructor(readonly status: number) {
    super('Shop request could not be completed');
  }
}

async function shopResponse(path: string, signal: AbortSignal, request: typeof apiFetch, development: boolean) {
  const response = await request('/api/v1/products' + path, signal);
  const payload = await response.json().catch(() => undefined);
  if (development && response.status === 503 && payload?.code === 'CATALOGUE_PREVIEW') return { preview: true as const };
  if (!response.ok || !payload) throw new ShopError(response.status);
  return { payload };
}

function stringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry: unknown) => typeof entry === 'string' && entry.trim() !== '');
}

export async function fetchShop(queryString: string, signal: AbortSignal, request = apiFetch, development = import.meta.env.DEV): Promise<ShopPage> {
  const query = readShopQuery(new URLSearchParams(queryString));
  const result = await shopResponse(queryString ? '?' + queryString : '', signal, request, development);
  if (result.preview) return previewPage(query);
  const { items, page, pageSize, total, totalPages, filters } = result.payload;
  if (!Array.isArray(items) || items.length > shopPageSize || !items.every(isProduct) ||
      page !== query.page || pageSize !== shopPageSize || !Number.isSafeInteger(total) || total < items.length ||
      totalPages !== Math.ceil(total / shopPageSize) || !stringList(filters?.categories) || !stringList(filters?.stores)) {
    throw new ShopError(502);
  }
  return { items, page, pageSize, total, totalPages, filters };
}

function isDetailedProduct(value: unknown): value is DetailedProduct {
  if (!isProduct(value)) return false;
  const item = value as Product & Partial<DetailedProduct>;
  return (item.storeId === null || typeof item.storeId === 'string') && typeof item.description === 'string' &&
    typeof item.savings === 'number' && Number.isFinite(item.savings) && item.savings >= 0;
}

export async function fetchProduct(id: string, signal: AbortSignal, request = apiFetch, development = import.meta.env.DEV): Promise<DetailedProduct> {
  const result = await shopResponse('/' + encodeURIComponent(id), signal, request, development);
  if (result.preview) {
    const product = previewShop.find((product) => product.id === id);
    if (!product) throw new ShopError(404);
    return { ...product, storeId: null, savings: Number((product.price - productPrice(product)).toFixed(2)) };
  }
  if (!isDetailedProduct(result.payload.product)) throw new ShopError(502);
  return result.payload.product;
}

type Resource<T> = { status: 'loading' } | { status: 'ready'; data: T } | { status: 'error'; code: number };

function useShopResource<T>(load: (key: string, signal: AbortSignal) => Promise<T>, key: string) {
  const [attempt, setAttempt] = useState(0);
  const [latest, setLatest] = useState<{ key: string; attempt: number; resource: Resource<T>; previous?: T }>();
  useEffect(() => {
    const controller = new AbortController();
    load(key, controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setLatest({ key, attempt, resource: { status: 'ready', data }, previous: data });
      },
      (error: unknown) => {
        const code = error instanceof ShopError ? error.status : 0;
        if (!controller.signal.aborted) setLatest((current) => ({
          key, attempt, resource: { status: 'error', code }, previous: current?.previous,
        }));
      },
    );
    return () => controller.abort();
  }, [load, key, attempt]);

  const resource: Resource<T> = latest?.key === key && latest.attempt === attempt ? latest.resource : { status: 'loading' };
  return { resource, previous: latest?.previous, retry: () => setAttempt((current) => current + 1) };
}

export function useShop(query: ShopQuery) {
  const { resource, previous, retry } = useShopResource(fetchShop, shopParams(query).toString());
  return { resource, facets: previous?.filters ?? noFacets, retry };
}

export function useProduct(id: string) {
  return useShopResource(fetchProduct, id);
}
