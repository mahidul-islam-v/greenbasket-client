
import { useEffect, useState } from 'react';
import { loginDestination } from './auth-client';

type TimedDiscount = { price: number; startsAt: string; endsAt: string };

export type InventoryProduct = {
  id: string;
  storeId: string;
  storeName: string;
  name: string;
  description: string;
  category: string;
  unit: string;
  imageUrl: string;
  price: number;
  stock: number;
  inventoryVersion?: number | null;
  discount: TimedDiscount | null;
  isActive: boolean;
  isFeatured: boolean;
};
export type ManagerStore = {
  store: { id: string; name: string };
  categories: { slug: string; name: string }[];
};
export type InventoryList = {
  items: InventoryProduct[];
  counts: { total: number; active: number; lowStock: number; outOfStock: number };
};
export type StockFilter = '' | 'in' | 'low' | 'out';
export const stockState = (stock: number): Exclude<StockFilter, ''> => stock === 0 ? 'out' : stock <= 5 ? 'low' : 'in';
export type ProductDraft = {
  name: string;
  description: string;
  category: string;
  unit: string;
  price: string;
  stock: string;
  isActive: boolean;
  isFeatured: boolean;
  hasDiscount: boolean;
  discountPrice: string;
  discountStartsAt: string;
  discountEndsAt: string;
};

type ExistingTimes = Pick<TimedDiscount, 'startsAt' | 'endsAt'> & {
  local: Pick<ProductDraft, 'discountStartsAt' | 'discountEndsAt'>;
};

const apiOrigin = import.meta.env.VITE_API_URL?.trim().replace(/\/$/, '') ?? '';
const unavailable = 'Inventory services are temporarily unavailable.';
const accountRequired = 'Log in to continue.';
const permissionRequired = 'Your account needs access to an active store.';
export const managerOrdersPath = '/dashboard/manage-orders';
export const storePath = '/dashboard/my-store';
export const addProductPath = storePath + '/add';

export function editProductPath(id: string) {
  return storePath + '/' + encodeURIComponent(id) + '/edit';
}

export function managerReturnPath(target: string | null) {
  if (!target) return;
  if (target === storePath || target === addProductPath) return target;
  if (/^\/dashboard\/my-store\/[a-z\d_-]{1,128}\/edit$/i.test(target)) return target;
}

export function managerLoginDestination(target: string) {
  const managerPath = managerReturnPath(target);
  return loginDestination(managerPath
    ? '/dashboard?' + new URLSearchParams({ returnTo: managerPath })
    : '/dashboard');
}

export class InventoryError extends Error {
  constructor(message: string, readonly status: number, readonly fields: Record<string, string> = {}, readonly code = '') {
    super(message);
  }
}

type InventoryScope = { managerId: string; storeId: string };
type InventoryScopeLease = { scope: InventoryScope; controller: AbortController };
let mountedInventory: InventoryScopeLease | undefined;
const inventoryOperations = new WeakMap<AbortSignal, InventoryScopeLease>();

// The manager route owns this lease for the lifetime of its single inventory outlet.
export function bindInventoryScope(scope: InventoryScope) {
  const lease = { scope, controller: new AbortController() };
  mountedInventory = lease;
  return () => {
    lease.controller.abort();
    if (mountedInventory === lease) mountedInventory = undefined;
  };
}

export async function inventoryRequest<T>(path: string, options: RequestInit = {}, request = fetch, scope?: InventoryScope): Promise<T> {
  const lease = !scope ? (options.signal && inventoryOperations.get(options.signal)) || mountedInventory : undefined;
  if (lease && options.signal) inventoryOperations.set(options.signal, lease);
  const expected = scope ?? lease?.scope;
  let init = options;
  if (expected) {
    const headers = new Headers(options.headers);
    headers.set('X-GreenBasket-Manager', expected.managerId);
    headers.set('X-GreenBasket-Store', expected.storeId);
    const signal = lease && options.signal ? AbortSignal.any([lease.controller.signal, options.signal]) :
      lease?.controller.signal ?? options.signal;
    signal?.throwIfAborted();
    init = { ...options, headers, signal };
  }
  let response: Response;
  try {
    response = await request(apiOrigin + '/api/v1/manager' + path, { ...init, credentials: 'include' });
  } catch (error) {
    if (init.signal?.aborted) throw error;
    throw new InventoryError(unavailable, 0);
  }
  if (response.status === 204) return undefined as T;
  const payload = await response.json().catch(() => undefined);
  if (!response.ok || !payload) {
    if (response.status === 401) throw new InventoryError(accountRequired, 401);
    if (response.status === 403) throw new InventoryError(permissionRequired, 403);
    if (response.status >= 500 || !payload) throw new InventoryError(unavailable, response.status);
    const fields = Object.fromEntries(Object.entries(payload.fields ?? {}).filter(([, value]) => typeof value === 'string')) as Record<string, string>;
    const message = typeof payload.message === 'string' ? payload.message :
      response.status === 404 ? 'Product not found.' : 'The inventory request could not be completed.';
    throw new InventoryError(message, response.status, fields, typeof payload.code === 'string' ? payload.code : '');
  }
  return payload as T;
}

type Resource<T> =
  | { state: 'loading' }
  | { state: 'ready'; data: T }
  | { state: 'error'; error: unknown };

export function useInventory<T>(path: string, scope?: InventoryScope) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ path: string; attempt: number; resource: Resource<T> }>();
  useEffect(() => {
    const controller = new AbortController();
    inventoryRequest<T>(path, { signal: controller.signal }, fetch, scope).then(
      (data) => {
        if (!controller.signal.aborted) setResult({ path, attempt, resource: { state: 'ready', data } });
      },
      (error: unknown) => {
        if (!controller.signal.aborted) setResult({ path, attempt, resource: { state: 'error', error } });
      },
    );
    return () => controller.abort();
  }, [path, attempt, scope]);

  const resource: Resource<T> = result?.path === path && result.attempt === attempt ? result.resource : { state: 'loading' };
  return { resource, refresh: () => setAttempt((current) => current + 1) };
}

export const jsonBody = (value: unknown) => ({
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(value),
});

function localInput(value: string) {
  const date = new Date(value);
  return new Date(date.valueOf() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 23).replace(/(?:\.000|:00\.000)$/, '');
}

export function getProductDraft(product?: InventoryProduct): ProductDraft {
  return {
    name: product?.name ?? '', description: product?.description ?? '', category: product?.category ?? '',
    unit: product?.unit ?? '', price: product ? String(product.price) : '', stock: product ? String(product.stock) : '',
    isActive: product?.isActive ?? true, isFeatured: product?.isFeatured ?? false,
    hasDiscount: Boolean(product?.discount), discountPrice: product?.discount ? String(product.discount.price) : '',
    discountStartsAt: product?.discount ? localInput(product.discount.startsAt) : '',
    discountEndsAt: product?.discount ? localInput(product.discount.endsAt) : '',
  };
}

export function validateProductDraft(
  draft: ProductDraft, categories: ManagerStore['categories'], product?: InventoryProduct, replacingPhoto = false,
) {
  const original = product && getProductDraft(product);
  const changed = (field: keyof ProductDraft) => !original || draft[field] !== original[field];
  const fields: Record<string, string> = {};

  if (changed('name') && (!draft.name.trim() || draft.name.trim().length > 120)) fields.name = 'Enter a product name up to 120 characters.';
  if (changed('description') && (!draft.description.trim() || draft.description.trim().length > 2000)) fields.description = 'Enter a description up to 2000 characters.';
  if (changed('unit') && (!draft.unit.trim() || draft.unit.trim().length > 48)) fields.unit = 'Enter a unit up to 48 characters.';
  if (changed('category') && !categories.some(({ slug }) => slug === draft.category)) fields.category = 'Choose an available category.';
  if (!product && !replacingPhoto) fields.imageUrl = 'Choose a product photo.';
  if (changed('price') && !validAmount(draft.price, .01)) fields.price = 'Enter a positive BDT price with up to two decimal places.';
  if (changed('stock') && (!draft.stock.trim() || !Number.isSafeInteger(Number(draft.stock)) || Number(draft.stock) < 0)) {
    fields.stock = 'Enter a whole stock quantity of zero or more.';
  }

  const discountInputs = ['price', 'hasDiscount', 'discountPrice', 'discountStartsAt', 'discountEndsAt'] as const;
  if (draft.hasDiscount && discountInputs.some(changed)) {
    const salePrice = Number(draft.discountPrice);
    const keepsSalePrice = Boolean(draft.discountPrice.trim()) && salePrice === product?.discount?.price;
    if ((!keepsSalePrice && !validAmount(draft.discountPrice, 0)) || salePrice >= Number(draft.price)) {
      fields.discountPrice = 'Enter a sale price below the regular price, with up to two decimal places.';
    }
    const start = new Date(original?.discountStartsAt === draft.discountStartsAt && product?.discount
      ? product.discount.startsAt : draft.discountStartsAt);
    const end = new Date(original?.discountEndsAt === draft.discountEndsAt && product?.discount
      ? product.discount.endsAt : draft.discountEndsAt);
    if (!Number.isFinite(+start)) fields.discountStartsAt = 'Enter a valid start time.';
    if (!Number.isFinite(+end) || end <= start) fields.discountEndsAt = 'Enter an end time after the start.';
  }
  return fields;
}

function validAmount(input: string, minimum: number) {
  if (!input.trim()) return false;
  const amount = Number(input);
  return Number.isFinite(amount) && amount >= minimum && amount <= 1_000_000_000 && Number(amount.toFixed(2)) === amount;
}

export function productPayload(draft: ProductDraft, imageUrl: string, existing?: ExistingTimes) {
  return {
    name: draft.name.trim(), description: draft.description.trim(), category: draft.category,
    unit: draft.unit.trim(), imageUrl, price: Number(draft.price), stock: Number(draft.stock),
    isActive: draft.isActive, isFeatured: draft.isFeatured,
    discount: draft.hasDiscount ? {
      price: Number(draft.discountPrice),
      startsAt: existing && draft.discountStartsAt === existing.local.discountStartsAt
        ? existing.startsAt : new Date(draft.discountStartsAt).toISOString(),
      endsAt: existing && draft.discountEndsAt === existing.local.discountEndsAt
        ? existing.endsAt : new Date(draft.discountEndsAt).toISOString(),
    } : null,
  };
}

export type ProductPayload = ReturnType<typeof productPayload>;
export type ProductPatch = Partial<ProductPayload> & { inventoryVersion?: number | null };

export function productPatch(draft: ProductDraft, product: InventoryProduct, imageUrl = product.imageUrl) {
  const original = getProductDraft(product);
  const times = product.discount ? { ...product.discount, local: original } : undefined;
  const { discount, ...fields } = productPayload(draft, imageUrl, times);
  const { discount: previousDiscount, ...previous } = productPayload(original, product.imageUrl, times);
  const patch: ProductPatch = Object.fromEntries(
    (Object.keys(fields) as (keyof typeof fields)[]).filter((field) => fields[field] !== previous[field])
      .map((field) => [field, fields[field]]),
  );
  if (patch.stock !== undefined) patch.inventoryVersion = product.inventoryVersion;
  if (discount?.price !== previousDiscount?.price || discount?.startsAt !== previousDiscount?.startsAt ||
      discount?.endsAt !== previousDiscount?.endsAt) patch.discount = discount;
  return patch;
}
