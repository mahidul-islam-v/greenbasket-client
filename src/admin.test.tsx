import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AdminDashboardData } from './pages/Dashboard';
import { ManagersTable } from './pages/admin/Managers';
import { TransactionHoldRelease, TransactionSummary, TransactionsTable } from './pages/admin/Transactions';
import type { AdminDashboard, AdminTransaction } from './lib/dashboard';
import { bindInventoryScope, inventoryRequest } from './lib/inventory';

function fixture(): AdminDashboard {
  return {
    counts: { customers: 15, managers: 3, stores: 2, products: 20, orders: 12, pending: 1, delivered: 2 },
    currency: 'BDT', revenuePoisha: 35550,
    days: Array.from({ length: 30 }, (_, index) => ({
      date: '2026-06-' + String(index + 1).padStart(2, '0'), orders: index === 10 ? 2 : 0,
      revenuePoisha: index === 10 ? 28550 : 0,
    })),
    recentTransactions: [{ id: '1', orderNumber: 'GB-001', method: 'cod', amountPoisha: 28550, receivedAt: '2026-06-11T12:00:00Z' }],
    awaitingManagers: [{ id: '2', name: 'Pending Orchard', createdAt: '2026-06-11T12:00:00Z' }],
    reviewPayments: [{ id: '3', orderNumber: 'GB-003', updatedAt: '2026-06-11T12:00:00Z' }],
  };
}

describe('administrator overview', () => {
  it('renders eight metrics, two accessible scaled charts and the projected operations summaries', () => {
    const html = renderToStaticMarkup(<MemoryRouter><AdminDashboardData dashboard={fixture()} /></MemoryRouter>);
    expect(html.match(/data-metric=/g)).toHaveLength(8);
    for (const label of [
      'Total customers', 'Total managers', 'Total stores', 'Total products', 'Total orders', 'Pending orders',
      'Delivered orders', 'Total revenue', 'Order trend', 'Revenue trend', 'Recent payments received',
      'Managers awaiting activation', 'Payments needing review', 'GB-001', 'GB-003', 'Pending Orchard',
      'Cash on delivery', '355.50', '285.50', 'View daily orders', 'View daily revenue', 'Dhaka time',
    ]) {
      expect(html).toContain(label);
    }
    expect(html.match(/role="img"/g)).toHaveLength(2);
    expect(html.match(/<tr>/g)).toHaveLength(62);
    expect(html).not.toContain('NaN');
    expect(html).toContain('/dashboard/managers?status=inactive');
    expect(html).toContain('/dashboard/transactions?status=review');
  });

  it('explains genuinely empty operations queues', () => {
    const dashboard = { ...fixture(), recentTransactions: [], awaitingManagers: [], reviewPayments: [] };
    const html = renderToStaticMarkup(<MemoryRouter><AdminDashboardData dashboard={dashboard} /></MemoryRouter>);
    expect(html).toContain('No payments received yet.');
    expect(html).toContain('No managers awaiting activation.');
    expect(html).toContain('No payments needing review.');
  });
});

describe('administrator controls', () => {
  it('labels ineffective access and the specific manager edit action', () => {
    const html = renderToStaticMarkup(<ManagersTable edit={() => undefined} managers={[{
      id: '1', name: 'Orchard Manager', email: 'orchard@example.test', active: true, storeId: 'south', revision: 1,
      store: { id: 'south', name: 'South Orchard', active: false },
    }]} />);
    expect(html).toContain('Edit access for Orchard Manager');
    expect(html).toContain('Store inactive');
    expect(html).toContain('data-status="inactive"');
  });

  it('renders linked transaction details with payment status, BDT, and a returnable filter', () => {
    const transaction: AdminTransaction = {
      id: '1234567890abcdef01234567', reference: 'GB1234567890abcdef01234567', orderNumber: 'GB-001',
      customerName: 'Orchard Customer', storeName: 'North Orchard', method: 'sslcommerz',
      status: 'expired', currency: 'BDT', amountPoisha: 28550, occurredAt: '2026-06-11T12:00:00Z',
    };
    const detail = renderToStaticMarkup(<TransactionSummary transaction={transaction} />);
    for (const label of ['Transaction reference', 'GB-001', 'SSLCommerz', 'Orchard Customer', 'North Orchard',
      'Expired', '285.50', 'Dhaka time']) expect(detail).toContain(label);
    const table = renderToStaticMarkup(<MemoryRouter><TransactionsTable transactions={[transaction]} query="?status=expired&page=2" /></MemoryRouter>);
    expect(table).toContain('/dashboard/transactions/' + transaction.id + '?status=expired');
    const demo = { ...transaction, simulatedPayment: true, status: 'paid' } as const;
    const demoDetails = renderToStaticMarkup(<TransactionSummary transaction={demo} />);
    expect(demoDetails).toContain('Simulated payment');
    expect(demoDetails).toContain('Last updated');
    expect(demoDetails).not.toContain('SSLCommerz');
    const demoTable = renderToStaticMarkup(<MemoryRouter><TransactionsTable transactions={[demo]} query="" /></MemoryRouter>);
    expect(demoTable).toContain('Simulated payment');
  });

  it('requires a provider case and acknowledgment and retains the audit on a released dispute', () => {
    const transaction: AdminTransaction = {
      id: '1234567890abcdef01234567', reference: 'GB1234567890abcdef01234567', orderNumber: 'GB-004',
      customerName: 'Orchard Customer', storeName: 'North Orchard', method: 'sslcommerz',
      status: 'review', currency: 'BDT', amountPoisha: 28550, occurredAt: '2026-06-11T12:00:00Z',
      holdRelease: { state: 'eligible', expectedRevision: 4 },
    };
    const render = (props: Partial<AdminTransaction> = {}) => renderToStaticMarkup(
      <TransactionHoldRelease transaction={{ ...transaction, ...props }} accountId="admin-one" refresh={vi.fn()} />,
    );
    expect(render()).toContain('Provider case reference');
    expect(render()).toContain('I verified with SSLCommerz that no funds were captured');
    expect(render()).toMatch(/<button[^>]*disabled[^>]*>Release stock hold/);
    expect(render({ method: 'cod' })).toBe('');
    expect(render({ holdRelease: { state: 'unavailable' } })).toContain('ineligible for manual hold release');
    const released = render({ holdRelease: { state: 'released', audit: {
      adminId: 'admin-one', at: '2026-06-11T13:00:00Z', caseReference: 'CASE-191',
      reason: 'provider-no-capture-confirmed',
    } } });
    expect(released).toContain('payment remains under review');
    expect(released).toContain('CASE-191');
    expect(released).toContain('admin-one');
    expect(released).not.toContain('Release stock hold');
  });
});


it('keeps a multi-step inventory operation bound to the outlet that started it', async () => {
  const signal = new AbortController().signal;
  const send = vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) => Response.json({ saved: true }));
  const leaveNorth = bindInventoryScope({ managerId: 'account-a', storeId: 'north' });
  try {
    await inventoryRequest('/uploads', { method: 'POST', signal }, send);
    const firstHeaders = new Headers(send.mock.calls[0][1]?.headers);
    expect(firstHeaders.get('X-GreenBasket-Manager')).toBe('account-a');
    expect(firstHeaders.get('X-GreenBasket-Store')).toBe('north');
  } finally {
    leaveNorth();
  }

  const leaveSouth = bindInventoryScope({ managerId: 'account-a', storeId: 'south' });
  try {
    await expect(inventoryRequest('/products', { method: 'POST', signal }, send)).rejects.toMatchObject({ name: 'AbortError' });
    expect(send).toHaveBeenCalledTimes(1);
    await inventoryRequest('/products', { method: 'POST', signal: new AbortController().signal }, send);
    expect(new Headers(send.mock.calls[1][1]?.headers).get('X-GreenBasket-Store')).toBe('south');
  } finally {
    leaveSouth();
  }
});
