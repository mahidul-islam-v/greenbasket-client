import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { apiFetch } from './auth-client';
import { isProduct, productPrice, type Product } from './catalogue';

type BasketLine = { product: Product; count: number };
type Basket = Record<string, BasketLine | number>;
type Guest = { basket: Basket; batchId?: string };
type TransferItem = { productId: string; quantity: number };
type TransferInput = { mergeId: string; items: TransferItem[] };
type PendingTransfer = TransferInput & { owner: string; noticeGroupId?: string };
type CartIssue = 'unavailable' | 'store-unavailable' | 'out-of-stock' | 'quantity-unavailable';
export type CartLine = {
  productId: string;
  quantity: number;
  name: string;
  storeId: string | null;
  storeName: string;
  imageUrl: string | null;
  unit: string | null;
  stock: number;
  regularPricePoisha: number | null;
  unitPricePoisha: number | null;
  lineTotalPoisha: number | null;
  savingsPoisha: number;
  inventoryVersion: number | null;
  issue: CartIssue | null;
};
export type CartGroup = {
  storeId: string | null;
  storeName: string;
  lines: CartLine[];
  subtotalPoisha: number;
  savingsPoisha: number;
  deliveryPoisha: number;
  totalPoisha: number;
  canCheckout: boolean;
  quoteId: string | null;
};
export type Cart = { version: number; count: number; groups: CartGroup[] };
export type CheckoutQuote = Omit<CartGroup, 'canCheckout' | 'storeId' | 'quoteId'> & {
  storeId: string;
  quoteId: string;
  cartVersion: number;
  currency: 'BDT';
  onlinePaymentAvailable?: boolean;
};
export type MergeAdjustment = {
  productId: string;
  name: string;
  requested: number;
  added: number;
  reason: CartIssue | 'basket-limit';
};
type CartResponse = { cart: Cart; merge?: { id: string; adjustments: MergeAdjustment[] } };

const storageKey = 'greenbasket-basket-v1';
const pendingPrefix = 'greenbasket-cart-transfer-v1:';
const batchKey = '~batch';
const legacyIds = new Set(['avocado', 'strawberries', 'broccoli', 'sourdough']);
const identifier = /^[a-z\d_-]{1,128}$/i;
const guestIdentifier = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const quoteIdentifier = /^[a-f\d]{64}$/;
const maxQuantity = 500;
const maxLines = 100;
const unknownFailure = 'Your basket couldn’t be updated. Try again.';

function countOf(line: BasketLine | number | undefined) {
  return typeof line === 'number' ? line : line?.count ?? 0;
}

function basketProduct({ id, name, storeName, category, imageUrl, unit, price, salePrice, stock }: Product): Product {
  return { id, name, storeName, category, imageUrl, unit, price, salePrice, stock };
}

export function updateBasket(basket: Basket, product: Product, difference: number): Basket {
  const existing = Object.hasOwn(basket, product.id) ? basket[product.id] : undefined;
  const count = countOf(existing) + difference;
  if (!identifier.test(product.id) || !Number.isSafeInteger(difference) || difference < -1 || difference === 0 ||
      count < 0 || (difference > 0 && (count > Math.min(maxQuantity, product.stock) ||
        (!existing && Object.keys(basket).length >= maxLines)))) return basket;
  if (count > 0) return { ...basket, [product.id]: { product: basketProduct(product), count } };
  const updated = { ...basket };
  delete updated[product.id];
  return updated;
}

function readGuest(json: string | null): Guest {
  try {
    const saved = JSON.parse(json ?? 'null');
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return { basket: {} };
    const valid = new Map<string, BasketLine | number>();
    for (const [id, line] of Object.entries<BasketLine | number>(saved)) {
      if (valid.size >= maxLines) break;
      if (!identifier.test(id)) continue;
      if (typeof line === 'number' && legacyIds.has(id) && Number.isSafeInteger(line) && line > 0) {
        valid.set(id, Math.min(maxQuantity, line));
      } else if (typeof line === 'object' && line && isProduct(line.product) && line.product.id === id &&
        Number.isSafeInteger(line.count) && line.count > 0) {
        valid.set(id, { product: basketProduct(line.product), count: Math.min(maxQuantity, line.count) });
      }
    }
    const batchId = saved[batchKey];
    return {
      basket: Object.fromEntries(valid),
      batchId: typeof batchId === 'string' && guestIdentifier.test(batchId) ? batchId : undefined,
    };
  } catch {
    return { basket: {} };
  }
}

export function readBasket(json: string | null): Basket {
  return readGuest(json).basket;
}

function publicEntries(basket: Basket) {
  return Object.entries(basket).map(([id, line]) => [
    id, typeof line === 'number' ? line : { product: basketProduct(line.product), count: line.count },
  ]);
}

export function serializeBasket(basket: Basket) {
  return JSON.stringify(Object.fromEntries(publicEntries(basket)));
}

export function reconcileBasket(basket: Basket, products: Product[]): Basket {
  const current = new Map(products.map((product) => [product.id, product]));
  let changed = false;
  const entries = Object.entries(basket).map(([id, line]) => {
    const live = current.get(id);
    if (!live) return [id, line];
    const product = basketProduct(live);
    if (typeof line !== 'number' && JSON.stringify(line.product) === JSON.stringify(product)) return [id, line];
    changed = true;
    return [id, { product, count: countOf(line) }];
  });
  return changed ? Object.fromEntries(entries) : basket;
}

export function summarizeBasket(basket: Basket) {
  const lines = Object.values(basket).filter((line): line is BasketLine => typeof line !== 'number');
  return {
    lines,
    count: lines.reduce((sum, { count }) => sum + count, 0),
    subtotal: lines.reduce((sum, { product, count }) => sum + Math.round(productPrice(product) * 100) * count, 0) / 100,
  };
}

export function guestMergeItems(basket: Basket): TransferItem[] {
  return Object.entries(basket).map(([productId, line]) => ({ productId, quantity: countOf(line) }));
}

export async function transferOwnerKey(mergeId: string, customerId: string) {
  const bytes = new TextEncoder().encode(JSON.stringify([pendingPrefix, mergeId, customerId]));
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function readPendingTransfer(mergeId: string, raw: string | null): PendingTransfer | undefined {
  if (!guestIdentifier.test(mergeId) || !raw) return;
  try {
    const record = JSON.parse(raw);
    if (!record || typeof record.owner !== 'string' || !quoteIdentifier.test(record.owner) ||
        !Array.isArray(record.items) || !record.items.length || record.items.length > maxLines) return;
    const items: TransferItem[] = [];
    for (const item of record.items) {
      if (!item || typeof item.productId !== 'string' || !identifier.test(item.productId) ||
          !Number.isSafeInteger(item.quantity) || item.quantity < 1 || item.quantity > maxQuantity) return;
      items.push({ productId: item.productId, quantity: item.quantity });
    }
    if (new Set(items.map(({ productId }) => productId)).size !== items.length) return;
    if (record.noticeGroupId !== undefined &&
        (typeof record.noticeGroupId !== 'string' || !guestIdentifier.test(record.noticeGroupId))) return;
    return { mergeId, items, owner: record.owner, noticeGroupId: record.noticeGroupId };
  } catch {
    return;
  }
}

function readPendingTransfers(memory: Map<string, PendingTransfer>) {
  const transfers = new Map(memory);
  try {
    for (const key of Object.keys(window.localStorage)) {
      if (!key.startsWith(pendingPrefix)) continue;
      const id = key.slice(pendingPrefix.length);
      const transfer = readPendingTransfer(id, window.localStorage.getItem(key));
      if (transfer) {
        transfers.set(id, transfer);
      } else {
        // Discard an unusable claim and the guest copy it reserved together.
        const guest = readGuest(window.localStorage.getItem(storageKey));
        if (guest.batchId === id) window.localStorage.setItem(storageKey, '{}');
        window.localStorage.removeItem(key);
      }
    }
  } catch {
    // Keep transfers from this visit recoverable when browser storage is disabled.
  }
  return transfers;
}

function keepPendingTransfer(transfer: PendingTransfer, memory: Map<string, PendingTransfer>) {
  const { mergeId, owner, items, noticeGroupId } = transfer;
  try {
    window.localStorage.setItem(pendingPrefix + mergeId, JSON.stringify({ owner, items, noticeGroupId }));
  } catch {
    memory.set(mergeId, transfer);
  }
}

function dropPendingTransfer(mergeId: string, memory: Map<string, PendingTransfer>) {
  memory.delete(mergeId);
  try {
    window.localStorage.removeItem(pendingPrefix + mergeId);
  } catch {
    // An acknowledged transfer can safely replay with the same ID.
  }
}

async function withGuestLock<T>(action: () => T | Promise<T>): Promise<T> {
  return navigator.locks ? await navigator.locks.request(storageKey, action) : await action();
}

function getStoredGuest(fallback: Guest = { basket: {} }) {
  try {
    return readGuest(window.localStorage.getItem(storageKey));
  } catch {
    return fallback;
  }
}

function storeGuest(guest: Guest) {
  try {
    const entries = publicEntries(guest.basket);
    if (guest.batchId) entries.push([batchKey, guest.batchId]);
    window.localStorage.setItem(storageKey, JSON.stringify(Object.fromEntries(entries)));
    return true;
  } catch {
    return false;
  }
}

export function checkoutPath(storeId: string) {
  return '/checkout?' + new URLSearchParams({ store: storeId });
}

export function parseCheckoutStore(params: URLSearchParams) {
  const values = params.getAll('store');
  if (values.length === 1 && params.size === 1 && identifier.test(values[0])) return values[0];
}

export class CartError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
  }
}

async function cartRequest<T>(path: string, customerId: string, signal?: AbortSignal, method = 'GET', data?: object): Promise<T> {
  const headers = new Headers({ 'X-GreenBasket-Customer': customerId });
  if (data) headers.set('Content-Type', 'application/json');
  const response = await apiFetch('/api/v1' + path, signal, { method, headers, body: data ? JSON.stringify(data) : undefined });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    throw new CartError(response.status, typeof result?.code === 'string' ? result.code : '',
      typeof result?.message === 'string' ? result.message : unknownFailure);
  }
  return result as T;
}

export function requestQuote(customerId: string, storeId: string, cartVersion: number, quoteId?: string, signal?: AbortSignal): Promise<CheckoutQuote> {
  return cartRequest<{ quote: CheckoutQuote }>('/checkout/quote', customerId, signal, 'POST', { storeId, cartVersion, quoteId })
    .then(({ quote }) => {
      if (quote?.storeId !== storeId || quote.cartVersion !== cartVersion || !quoteIdentifier.test(quote.quoteId)) {
        throw new CartError(503, '', 'The checkout quote couldn’t be loaded. Try again.');
      }
      const { onlinePaymentAvailable, ...details } = quote;
      return typeof onlinePaymentAvailable === 'boolean' ? { ...details, onlinePaymentAvailable } : details;
    });
}

function cartRequestBody(result: CartResponse) {
  if (!result.cart || !Number.isSafeInteger(result.cart.version) || !Array.isArray(result.cart.groups)) {
    throw new CartError(503, '', unknownFailure);
  }
  return result.cart;
}

type SessionState = { state: 'checking' | 'guest' | 'restricted' } | { state: 'customer'; id: string };
type Remote = { owner: string; cart?: Cart; error?: CartError; merge?: CartResponse['merge'] };

export function useBasket(session: SessionState, page: string, refreshSession: () => void) {
  const [guest, setGuest] = useState(() => getStoredGuest());
  const guestRef = useRef(guest);
  const memoryOnly = useRef(false);
  const [remote, setRemote] = useState<Remote>();
  const [attempt, setAttempt] = useState(0);
  const [working, setWorking] = useState<string>();
  const active = useRef<{ owner: string; controller: AbortController } | undefined>(undefined);
  const work = useRef<{ owner: string } | undefined>(undefined);
  const pending = useRef(new Map<string, PendingTransfer>());
  const reserving = useRef(0);
  const logout = useRef<string | undefined>(undefined);
  const onSessionRefresh = useRef(refreshSession);
  onSessionRefresh.current = refreshSession;
  const customerId = session.state === 'customer' && logout.current !== session.id ? session.id : undefined;
  const sameAccount = remote?.owner === customerId ? remote : undefined;
  const cart = sameAccount?.cart;
  const isGuest = session.state === 'guest' || (session.state === 'customer' && logout.current === session.id);
  const busy = customerId !== undefined && (working === customerId || !sameAccount);
  const basket = isGuest ? guest.basket : {};
  const preview = summarizeBasket(basket);
  const count = cart?.count ?? (isGuest ? preview.count : 0);
  const counts = new Map(cart
    ? cart.groups.flatMap(({ lines }) => lines.map(({ productId, quantity }) => [productId, quantity] as const))
    : preview.lines.map(({ product, count }) => [product.id, count] as const));

  const adoptGuest = useCallback((next: Guest) => {
    guestRef.current = next;
    setGuest(next);
  }, []);

  const commitGuest = useCallback((next: Guest) => {
    memoryOnly.current = !storeGuest(next);
    adoptGuest(next);
  }, [adoptGuest]);

  const latestGuest = useCallback(() => memoryOnly.current ? guestRef.current : getStoredGuest(guestRef.current), []);

  useEffect(() => {
    function syncGuest(event: StorageEvent) {
      if (!memoryOnly.current && (event.key === storageKey || event.key === null)) adoptGuest(readGuest(event.newValue));
    }
    window.addEventListener('storage', syncGuest);
    return () => window.removeEventListener('storage', syncGuest);
  }, [adoptGuest]);

  useEffect(() => {
    readPendingTransfers(pending.current);
    adoptGuest(latestGuest());
  }, [adoptGuest, latestGuest]);

  useEffect(() => {
    if (session.state === 'guest') logout.current = undefined;
  }, [session.state]);


  function signedOut() {
    if (session.state === 'customer') logout.current = session.id;
    active.current?.controller.abort();
    setRemote(undefined);
    setWorking(undefined);
  }

  useEffect(() => {
    if (!customerId) return;
    const controller = new AbortController();
    const request = { owner: customerId, controller };
    active.current = request;
    setWorking(customerId);

    async function reserveTransfers(id: string) {
      const observed = latestGuest();
      const observedItems = guestMergeItems(observed.basket);
      if (observedItems.length) reserving.current += 1;
      try {
        return await withGuestLock(async () => {
          const available = readPendingTransfers(pending.current);
          const latest = latestGuest();
          const items = guestMergeItems(latest.basket);
          const sameBatch = observed.batchId === latest.batchId &&
            (observed.batchId !== undefined || JSON.stringify(observedItems) === JSON.stringify(items));
          // Setting the owner is local and must finish even if the subsequent account request is canceled.
          if (observedItems.length && items.length && sameBatch) {
            const mergeId = latest.batchId ?? window.crypto.randomUUID();
            if (!latest.batchId) commitGuest({ ...latest, batchId: mergeId });
            if (!available.has(mergeId)) {
              const owner = await transferOwnerKey(mergeId, id);
              if (latestGuest().batchId !== mergeId) return [];
              const transfer = { mergeId, owner, items };
              keepPendingTransfer(transfer, pending.current);
              available.set(mergeId, transfer);
            }
            // The owner-bound copy holds the quantities. Keep only the anonymous batch marker until acknowledgment.
            commitGuest({ basket: {}, batchId: mergeId });
          }
          if (controller.signal.aborted) return [];
          const ours: PendingTransfer[] = [];
          for (const transfer of available.values()) {
            if (transfer.owner === await transferOwnerKey(transfer.mergeId, id)) ours.push(transfer);
          }
          const groupId = ours.find((transfer) => transfer.noticeGroupId)?.noticeGroupId ?? ours[0]?.mergeId;
          if (!groupId || controller.signal.aborted) return [];
          const grouped = ours.map((transfer) => {
            const noticeGroupId = transfer.mergeId === groupId ? undefined : groupId;
            if (noticeGroupId === transfer.noticeGroupId) return transfer;
            const updated = { ...transfer, noticeGroupId };
            keepPendingTransfer(updated, pending.current);
            return updated;
          });
          return grouped.sort((a, b) => Number(b.mergeId === groupId) - Number(a.mergeId === groupId));
        });
      } finally {
        if (observedItems.length) reserving.current -= 1;
      }
    }

    async function load(id: string) {
      let latestResult: CartResponse | undefined;
      try {
        const transfers = await reserveTransfers(id);
        if (controller.signal.aborted) return;
        const result = await cartRequest<CartResponse>('/cart', id, controller.signal);
        cartRequestBody(result);
        latestResult = result;
        for (const { mergeId, items, noticeGroupId } of transfers) {
          if (controller.signal.aborted) return;
          try {
            const merged = await cartRequest<CartResponse>('/cart/merge', id, controller.signal, 'POST', { mergeId, items, noticeGroupId });
            cartRequestBody(merged);
            latestResult = merged;
          } catch (failure) {
            if (!(failure instanceof CartError) || failure.code !== 'MERGE_CLAIMED') throw failure;
          }
          if (latestGuest().batchId === mergeId) commitGuest({ basket: {} });
          dropPendingTransfer(mergeId, pending.current);
        }
        if (!controller.signal.aborted) {
          setRemote({ owner: id, cart: latestResult.cart, merge: latestResult.merge });
        }
      } catch (failure) {
        if (controller.signal.aborted) return;
        const error = failure instanceof CartError ? failure : new CartError(503, '', unknownFailure);
        const authorizationChanged = error.status === 401 || error.status === 403 || error.code === 'ACCOUNT_CHANGED';
        setRemote((previous) => {
          const current = previous?.owner === id ? previous : undefined;
          return {
            owner: id, error,
            cart: authorizationChanged ? undefined : latestResult?.cart ?? current?.cart,
            merge: authorizationChanged ? undefined : latestResult ? latestResult.merge : current?.merge,
          };
        });
        if (authorizationChanged) onSessionRefresh.current();
      } finally {
        if (!controller.signal.aborted) setWorking(undefined);
      }
    }

    void load(customerId);
    return () => {
      controller.abort();
      if (active.current === request) active.current = undefined;
    };
  }, [customerId, attempt, commitGuest, latestGuest]);

  useEffect(() => {
    if (page && customerId && work.current?.owner !== customerId) setAttempt((previous) => previous + 1);
  }, [page, customerId]);

  function retry() {
    if (!customerId) onSessionRefresh.current();
    else setAttempt((previous) => previous + 1);
  }

  async function mutate(path: string, method: string, body?: object) {
    const request = active.current;
    if (!customerId || !cart || !request || request.owner !== customerId || busy || sameAccount?.error) {
      toast.error(sameAccount?.error?.message ?? 'Your basket is loading. Try again in a moment.');
      return;
    }
    if (work.current?.owner === customerId) return;
    const lease = { owner: customerId };
    work.current = lease;
    setWorking(customerId);
    const { signal } = request.controller;
    try {
      const result = await cartRequest<CartResponse>(path, customerId, signal, method, body);
      const next = cartRequestBody(result);
      if (!signal.aborted) setRemote({ owner: customerId, cart: next, merge: result.merge });
    } catch (failure) {
      if (signal.aborted) return;
      const error = failure instanceof CartError ? failure : new CartError(503, '', unknownFailure);
      setRemote((previous) => ({
        owner: customerId, error,
        merge: error.status === 401 || error.status === 403 || error.code === 'ACCOUNT_CHANGED' ? undefined : previous?.merge,
        cart: error.status === 401 || error.status === 403 || error.code === 'ACCOUNT_CHANGED' ? undefined : previous?.cart,
      }));
      // Re-read authoritative quantities after a conflict or a response lost after the write.
      setAttempt((previous) => previous + 1);
      toast.error(error.message);
    } finally {
      if (work.current === lease) work.current = undefined;
      if (!signal.aborted) setWorking(undefined);
    }
  }

  function setQuantity(productId: string, quantity: number) {
    if (cart && quantity > 0) return void mutate('/cart/items/' + encodeURIComponent(productId), 'PATCH', { quantity, cartVersion: cart.version });
    if (cart) return void mutate('/cart/items/' + encodeURIComponent(productId) + '?' + new URLSearchParams({ cartVersion: String(cart.version) }), 'DELETE');
  }

  function adjustBasket(product: Product, difference: number) {
    if (customerId) {
      if (difference > 0) return void mutate('/cart/items', 'POST', { productId: product.id, quantity: difference });
      return setQuantity(product.id, (counts.get(product.id) ?? 0) + difference);
    }
    if (!isGuest) {
      toast.error(session.state === 'restricted' ? 'Use a customer account to add items to a basket.' : 'Your basket is currently unavailable. Try again.');
      return;
    }
    if (reserving.current > 0) {
      toast.error('Your guest basket is being transferred. Try again in a moment.');
      return;
    }
    const pendingTransfers = readPendingTransfers(pending.current);
    const latest = latestGuest();
    const claimed = latest.batchId && pendingTransfers.has(latest.batchId);
    const guestBasket = claimed ? {} : latest.basket;
    const updated = updateBasket(guestBasket, product, difference);
    if (updated !== guestBasket || claimed) commitGuest({ basket: updated, batchId: window.crypto.randomUUID() });
  }

  const refreshBasket = useCallback((products: Product[]) => {
    if (!isGuest) return;
    const pendingTransfers = readPendingTransfers(pending.current);
    const latest = latestGuest();
    if (latest.batchId && pendingTransfers.has(latest.batchId)) {
      if (Object.keys(latest.basket).length) commitGuest({ ...latest, basket: {} });
      return;
    }
    const updated = reconcileBasket(latest.basket, products);
    if (updated !== latest.basket) commitGuest({ ...latest, basket: updated });
  }, [isGuest, commitGuest, latestGuest]);

  return {
    cart, customerId, busy, count, counts, preview, isGuest, sessionState: session.state, signedOut,
    adjustments: sameAccount?.merge?.adjustments, noticeId: sameAccount?.merge?.id, error: sameAccount?.error, retry,
    adjustBasket, refreshBasket, setQuantity,
  };
}

export type BasketContext = ReturnType<typeof useBasket>;
