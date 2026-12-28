import { useEffect, useState } from 'react';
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

export function useDashboardResource<T>(path: string, customerId: string) {
  const [attempt, setAttempt] = useState(0);
  const key = JSON.stringify([path, customerId, attempt]);
  const [loaded, setLoaded] = useState<{ key: string; resource: DashboardResource<T> }>();
  useEffect(() => {
    const controller = new AbortController();
    const finish = (resource: DashboardResource<T>) => {
      if (!controller.signal.aborted) setLoaded({ key, resource });
    };
    void orderRequest<T>(path, customerId, controller.signal).then(
      (data) => finish({ state: 'ready', data }),
      (error: unknown) => finish({ state: 'error', error: error instanceof OrderError ? error :
        new OrderError(503, '', 'We couldn’t load this page. Try again.') }),
    );
    return () => controller.abort();
  }, [key, path, customerId]);
  return {
    resource: loaded?.key === key ? loaded.resource : { state: 'loading' } as const,
    refresh: () => setAttempt((value) => value + 1),
  };
}
