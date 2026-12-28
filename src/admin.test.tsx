import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AdminDashboardData } from './pages/Dashboard';
import type { AdminDashboard } from './lib/dashboard';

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
    const html = renderToStaticMarkup(<AdminDashboardData dashboard={fixture()} />);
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
  });

  it('explains genuinely empty operations queues', () => {
    const dashboard = { ...fixture(), recentTransactions: [], awaitingManagers: [], reviewPayments: [] };
    const html = renderToStaticMarkup(<AdminDashboardData dashboard={dashboard} />);
    expect(html).toContain('No payments received yet.');
    expect(html).toContain('No managers awaiting activation.');
    expect(html).toContain('No payments needing review.');
  });
});
