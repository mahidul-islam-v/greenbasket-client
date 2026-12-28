import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from './auth-client';
import { managerOrdersPath } from './inventory';
import { OrderError, orderRequest, type FulfillmentStatus, type Order } from './orders';

export type OrderRow = Pick<Order, 'id' | 'orderNumber' | 'storeName' | 'currency' | 'totalPoisha' |
  'paymentStatus' | 'paymentMethod' | 'fulfillmentStatus'> & { createdAt: string };
export type ChartDay = { date: string; count: number };
export type CustomerDashboard = {
  counts: { total: number; pending: number; completed: number; cancelled: number };
  recentOrders: OrderRow[];
  days: ChartDay[];
};
export type CustomerOrders = { orders: OrderRow[]; total: number; page: number; pageSize: number };

export type SalesDay = { date: string; salesPoisha: number };
export type ManagerDashboard = {
  store: { id: string; name: string };
  products: { total: number; available: number; lowStock: number; outOfStock: number };
  orders: { total: number; pending: number; completed: number };
  currency: 'BDT';
  salesPoisha: number;
  days: SalesDay[];
  recentOrders: OrderRow[];
  lowStockProducts: { id: string; name: string; stock: number }[];
};

export type AdminDashboard = {
  counts: { customers: number; managers: number; stores: number; products: number; orders: number; pending: number; delivered: number };
  currency: 'BDT';
  revenuePoisha: number;
  days: { date: string; orders: number; revenuePoisha: number }[];
  recentTransactions: { id: string; orderNumber: string; method: Order['paymentMethod']; amountPoisha: number; receivedAt: string }[];
  awaitingManagers: { id: string; name: string; createdAt: string }[];
  reviewPayments: { id: string; orderNumber: string | null; updatedAt: string }[];
};

export const adminManagersPath = '/dashboard/managers';
export const adminTransactionsPath = '/dashboard/transactions';

export type AdminPage<T> = { items: T[]; total: number; page: number; pageSize: number };
export type AdminStore = { id: string; name: string };
export type ManagerActivation = '' | 'active' | 'inactive';
export type AdminManager = {
  id: string; name: string; email: string; storeId: string | null; active: boolean; revision: number;
  store: (AdminStore & { active: boolean }) | null;
};
export type AdminManagerEdit = Pick<AdminManager, 'storeId' | 'active'>;

export const transactionLabels = { unpaid: 'Unpaid', pending: 'Pending', paid: 'Paid', failed: 'Failed',
  cancelled: 'Cancelled', expired: 'Expired', review: 'Under review' } as const;
export type TransactionStatus = keyof typeof transactionLabels;
export type AdminHoldReleaseAudit = {
  adminId: string; at: string; reason: 'provider-no-capture-confirmed'; caseReference: string;
};
export type AdminHoldRelease =
  | { state: 'eligible'; expectedRevision: number }
  | { state: 'unavailable' }
  | { state: 'released'; audit: AdminHoldReleaseAudit };

export type AdminTransaction = {
  id: string; reference: string; orderNumber: string | null; customerName: string | null; storeName: string | null;
  method: Order['paymentMethod']; amountPoisha: number | null; currency: 'BDT'; status: TransactionStatus; occurredAt: string | null;
  holdRelease?: AdminHoldRelease;
};

export function adminQuery(values: { search?: string; status?: string; page?: number }) {
  const query = new URLSearchParams();
  if (values.search) query.set('q', values.search);
  if (values.status) query.set('status', values.status);
  if (values.page && values.page > 1) query.set('page', String(values.page));
  return query.size ? '?' + query.toString() : '';
}

export function transactionPath(id: string, query = '') {
  return adminTransactionsPath + '/' + encodeURIComponent(id) + query;
}

export async function adminRequest<T>(path: string, accountId: string, signal: AbortSignal, options?: RequestInit): Promise<T> {
  const headers = new Headers(options?.headers);
  headers.set('X-GreenBasket-Account', accountId);
  const response = await apiFetch('/api/v1/admin' + path, signal, { ...options, headers });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    throw new OrderError(response.status, typeof result?.code === 'string' ? result.code : '',
      typeof result?.message === 'string' ? result.message : 'We couldn’t complete this request. Try again.');
  }
  return result as T;
}

export async function managerRequest<T>(path: string, managerId: string, signal: AbortSignal, options?: RequestInit): Promise<T> {
  const headers = new Headers(options?.headers);
  headers.set('X-GreenBasket-Manager', managerId);
  const response = await apiFetch('/api/v1/manager' + path, signal, { ...options, headers });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    throw new OrderError(response.status, typeof result?.code === 'string' ? result.code : '',
      typeof result?.message === 'string' ? result.message : 'We couldn’t load your store dashboard. Try again.');
  }
  return result as T;
}

export type ManagerOrderRow = OrderRow & { customerName: string };
export type ManagerOrder = ManagerOrderRow & Pick<Order, 'lines' | 'subtotalPoisha' | 'savingsPoisha' | 'deliveryPoisha'> & {
  delivery?: Order['delivery']; statusHistory: NonNullable<Order['statusHistory']>;
};
export type ManagerOrderDetail = {
  order: ManagerOrder;
  actions: { nextStatus: FulfillmentStatus | null; canCancel: boolean; canCollect: boolean };
};
export type ManagerOrders = {
  store: { id: string; name: string }; orders: ManagerOrderRow[]; total: number; page: number; pageSize: number;
};

export { managerOrdersPath };

export function managerOrderPath(id: string, page = 1) {
  return managerOrdersPath + '/' + encodeURIComponent(id) + (page > 1 ? '?page=' + page : '');
}

export function managerScopedRequest<T>(
  path: string, managerId: string, storeId: string, signal: AbortSignal, options?: RequestInit,
) {
  const headers = new Headers(options?.headers);
  headers.set('X-GreenBasket-Store', storeId);
  return managerRequest<T>(path, managerId, signal, { ...options, headers });
}

export function useManagerResource<T>(path: string, managerId: string, storeId: string) {
  const load = useCallback(<Data>(url: string, accountId: string, signal: AbortSignal) =>
    managerScopedRequest<Data>(url, accountId, storeId, signal), [storeId]);
  return useDashboardResource<T>(path, managerId, load);
}

export const customerHistoryPath = '/dashboard/orders';

export function customerHistoryPage(params: URLSearchParams) {
  const values = params.getAll('page');
  return values.length === 1 && /^[1-9]\d{0,7}$/.test(values[0]) ? Number(values[0]) : 1;
}

export const fulfillmentLabels: Record<FulfillmentStatus, string> = {
  'awaiting-payment': 'Awaiting payment', pending: 'Pending', confirmed: 'Confirmed', processing: 'Processing',
  'ready-for-delivery': 'Ready for delivery', 'out-for-delivery': 'Out for delivery', sent: 'Out for delivery',
  delivered: 'Delivered', 'payment-review': 'Payment review', cancelled: 'Cancelled',
};

export const paymentLabels: Record<Order['paymentStatus'], string> = {
  unpaid: 'Unpaid', paid: 'Paid', failed: 'Failed', cancelled: 'Cancelled', review: 'Under review',
};

const dhakaDate = new Intl.DateTimeFormat('en-BD', {
  timeZone: 'Asia/Dhaka', day: 'numeric', month: 'short', year: 'numeric',
});
const dhakaShortDate = new Intl.DateTimeFormat('en-BD', {
  timeZone: 'Asia/Dhaka', day: 'numeric', month: 'short',
});
const dhakaDateTime = new Intl.DateTimeFormat('en-BD', {
  timeZone: 'Asia/Dhaka', dateStyle: 'medium', timeStyle: 'short',
});

export function formatOrderDate(value: string, style: 'short' | 'date' | 'time' = 'date') {
  const date = new Date(value);
  if (!Number.isFinite(+date)) return 'Date unavailable';
  if (style === 'time') return dhakaDateTime.format(date);
  return (style === 'short' ? dhakaShortDate : dhakaDate).format(date);
}

type DashboardResource<T> =
  | { state: 'loading' }
  | { state: 'ready'; data: T }
  | { state: 'error'; error: OrderError };

export function useDashboardResource<T>(
  path: string, accountId: string,
  load: <Data>(path: string, accountId: string, signal: AbortSignal) => Promise<Data> = orderRequest,
) {
  const [attempt, setAttempt] = useState(0);
  const key = JSON.stringify([path, accountId, attempt]);
  const [loaded, setLoaded] = useState<{ key: string; resource: DashboardResource<T> }>();
  useEffect(() => {
    const controller = new AbortController();
    const finish = (resource: DashboardResource<T>) => {
      if (!controller.signal.aborted) setLoaded({ key, resource });
    };
    void load<T>(path, accountId, controller.signal).then(
      (data) => finish({ state: 'ready', data }),
      (error: unknown) => finish({ state: 'error', error: error instanceof OrderError ? error :
        new OrderError(503, '', 'We couldn’t load this page. Try again.') }),
    );
    return () => controller.abort();
  }, [key, path, accountId, load]);
  return {
    resource: loaded?.key === key ? loaded.resource : { state: 'loading' } as const,
    refresh: () => setAttempt((value) => value + 1),
  };
}
