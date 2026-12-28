import { useEffect, useState } from 'react';
import { apiFetch } from './auth-client';

export type Product = {
  id: string;
  name: string;
  storeName: string;
  category: string;
  imageUrl: string;
  unit: string;
  price: number;
  salePrice: number | null;
  stock: number;
};
export type Category = { slug: string; name: string; imageUrl: string };

const unsplash = (id: string) => `https://images.unsplash.com/photo-${id}`;
const pexels = (id: number) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg`;

export const previewCategories: Category[] = [
  { slug: 'vegetables', name: 'Vegetables', imageUrl: pexels(20371247) },
  { slug: 'fruits', name: 'Fruits', imageUrl: pexels(691166) },
  { slug: 'dairy', name: 'Dairy', imageUrl: pexels(5946733) },
  { slug: 'bakery', name: 'Bakery', imageUrl: pexels(30528624) },
  { slug: 'meat-and-fish', name: 'Meat and Fish', imageUrl: pexels(5014597) },
  { slug: 'pantry', name: 'Pantry', imageUrl: pexels(4224269) },
];

export const previewProducts: Product[] = [
  { id: 'avocado', name: 'Hass Avocados', category: 'fruits', storeName: 'Orchard & Co.', unit: '2 pieces', price: 320, salePrice: null, stock: 22, imageUrl: unsplash('1519162808019-7de1683fa2ad') },
  { id: 'strawberries', name: 'Sweet Strawberries', category: 'fruits', storeName: 'Orchard & Co.', unit: '250 g', price: 290, salePrice: 230, stock: 16, imageUrl: unsplash('1770361516513-a3f08e2caa1e') },
  { id: 'broccoli', name: 'Fresh Broccoli', category: 'vegetables', storeName: 'The Green Stall', unit: '1 head', price: 150, salePrice: null, stock: 24, imageUrl: unsplash('1770351927282-41f6c54f1ac6') },
  { id: 'sourdough', name: 'Country Sourdough', category: 'bakery', storeName: 'Crumb & Crust', unit: '1 loaf', price: 320, salePrice: 260, stock: 9, imageUrl: unsplash('1767065888377-e5ffb4e39645') },
  { id: 'milk', name: 'Fresh Whole Milk', category: 'dairy', storeName: 'Meadow Dairy', unit: '1 L', price: 125, salePrice: null, stock: 18, imageUrl: pexels(5946733) },
  { id: 'salmon', name: 'Salmon Fillets', category: 'meat-and-fish', storeName: 'The Fish Counter', unit: '300 g', price: 1090, salePrice: null, stock: 6, imageUrl: pexels(5014597) },
  { id: 'oats', name: 'Rolled Oats', category: 'pantry', storeName: 'The Pantry Shelf', unit: '500 g', price: 215, salePrice: null, stock: 30, imageUrl: pexels(27490597) },
  { id: 'oranges', name: 'Sweet Oranges', category: 'fruits', storeName: 'Orchard & Co.', unit: '1 kg', price: 280, salePrice: null, stock: 27, imageUrl: pexels(7543156) },
];

export const previewOffers = previewProducts.filter((product) => product.salePrice !== null && product.stock > 0);
const preview = { featured: previewProducts, offers: previewOffers, categories: previewCategories };
type CatalogueKind = keyof typeof preview;
const endpoints: Record<CatalogueKind, string> = {
  featured: 'products/featured',
  offers: 'products/offers',
  categories: 'categories',
};

type Resource<T> = { status: 'loading' | 'error' } | { status: 'ready'; items: T[] };

function hasText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function hasImage(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function isProduct(value: unknown): value is Product {
  if (!value || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  return hasText(row.id) && hasText(row.name) && hasText(row.storeName) &&
    hasText(row.category) && hasText(row.unit) && hasImage(row.imageUrl) &&
    typeof row.price === 'number' && Number.isFinite(row.price) && row.price >= 0 &&
    typeof row.stock === 'number' && Number.isSafeInteger(row.stock) && row.stock >= 0 &&
    (row.salePrice === null || (typeof row.salePrice === 'number' && row.salePrice >= 0 && row.salePrice < row.price));
}

function isCategory(value: unknown): value is Category {
  if (!value || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  return hasText(row.slug) && hasText(row.name) && hasImage(row.imageUrl);
}

export async function fetchCatalogue<K extends CatalogueKind>(
  kind: K, signal: AbortSignal, request = apiFetch, development = import.meta.env.DEV,
): Promise<(typeof preview)[K]> {
  const response = await request(`/api/v1/${endpoints[kind]}`, signal);
  const payload = await response.json();
  if (development && response.status === 503 && payload?.code === 'CATALOGUE_PREVIEW') return preview[kind];
  const validate = kind === 'categories' ? isCategory : isProduct;
  if (!response.ok || !Array.isArray(payload?.items) || !payload.items.every(validate)) {
    throw new Error('Catalogue unavailable');
  }
  return payload.items;
}

export function useCatalogue<K extends CatalogueKind>(kind: K) {
  type Item = (typeof preview)[K][number];
  const [attempt, setAttempt] = useState(0);
  const [resource, setResource] = useState<Resource<Item>>({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    fetchCatalogue(kind, controller.signal).then(
      (items) => {
        if (!controller.signal.aborted) setResource({ status: 'ready', items });
      },
      () => {
        if (!controller.signal.aborted) setResource({ status: 'error' });
      },
    );
    return () => controller.abort();
  }, [kind, attempt]);

  return {
    resource,
    retry() {
      setResource({ status: 'loading' });
      setAttempt((current) => current + 1);
    },
  };
}

export function shopLink(category?: string) {
  const params = new URLSearchParams();
  if (category) params.set('category', category);
  return params.size ? '/shop?' + params : '/shop';
}

export const productLink = (id: string) => '/products/' + encodeURIComponent(id);

export function catalogueProducts(featured: Product[], offers: Product[], category?: string | null, selected?: string | null) {
  if (!category && !selected) return featured;
  const available = [...new Map([...offers, ...featured].map((product) => [product.id, product])).values()];
  const filtered = available.filter((product) => !category || product.category === category);
  const match = filtered.find((product) => product.id === selected);
  return match ? [match, ...filtered.filter((product) => product.id !== selected)] : filtered;
}

export function categoryName(slug: string) {
  return slug.split('-').map((word) => word === 'and' ? word : word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
}

const taka = new Intl.NumberFormat('en-BD', { maximumFractionDigits: 2 });
export const price = (amount: number) => `৳${taka.format(amount)}`;
export const productPrice = (product: Product) => product.salePrice ?? product.price;
export const savingsPercent = (product: Product) => product.salePrice === null ? 0 :
  Math.floor((product.price - product.salePrice) / product.price * 100);

export function imageAt(imageUrl: string, width: number) {
  const url = new URL(imageUrl);
  if (url.hostname === 'images.unsplash.com') {
    url.searchParams.set('auto', 'format');
    url.searchParams.set('fit', 'crop');
    url.searchParams.set('q', '82');
    url.searchParams.set('w', String(width));
  }
  if (url.hostname === 'images.pexels.com') {
    url.searchParams.set('auto', 'compress');
    url.searchParams.set('cs', 'tinysrgb');
    url.searchParams.set('w', String(width));
  }
  return url.href;
}
