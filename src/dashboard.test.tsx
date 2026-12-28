import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { OrderList } from './components/OrderList';
import { customerHistoryPage, type OrderRow } from './lib/dashboard';
import { ManagerOrdersTable } from './pages/manager/ManageOrders';
import { ManagerSalesChart, OrdersChart } from './pages/Dashboard';

describe('customer dashboard views', () => {
  it('renders a named image, a text total and a complete table alternative', () => {
    const days = Array.from({ length: 30 }, (_, index) => ({
      date: '2026-06-' + String(index + 1).padStart(2, '0'), count: index === 10 ? 2 : 0,
    }));
    const html = renderToStaticMarkup(<OrdersChart days={days} />);
    expect(html).toContain('role="img"');
    expect(html).toContain('2 orders');
    expect(html).toContain('class="dashboard-sales-unit" aria-hidden="true">Orders</span>');
    expect(html).toContain('aria-roledescription="bar chart"');
    expect(html.match(/<rect/g)).toHaveLength(30);
    expect(html).toContain('View daily totals');
    expect(html.match(/<tr>/g)).toHaveLength(31);
    expect(html).not.toContain('NaN');
  });

  it('renders history links and readable payment and fulfillment states', () => {
    const order: OrderRow = {
      id: 'a'.repeat(24), orderNumber: 'GB-001', storeName: 'Orchard Market', currency: 'BDT',
      paymentMethod: 'cod', paymentStatus: 'unpaid', fulfillmentStatus: 'out-for-delivery',
      totalPoisha: 12500, createdAt: '2026-06-10T11:00:00Z',
    };
    const html = renderToStaticMarkup(<MemoryRouter><OrderList orders={[order]} /></MemoryRouter>);
    expect(html).toContain('/orders/' + order.id);
    expect(html).toContain('Orchard Market');
    expect(html).toContain('Out for delivery');
    expect(html).toContain('Cash on delivery');
    expect(html).toContain('Unpaid');
  });

  it.each([['', 1], ['?page=2', 2], ['?page=0', 1], ['?page=3&page=4', 1]])('parses history page %s', (query, page) => {
    expect(customerHistoryPage(new URLSearchParams(query))).toBe(page);
  });
});

describe('manager order table', () => {
  it('renders scoped columns, readable states, and a detail link that retains the list page', () => {
    const id = 'b'.repeat(24);
    const html = renderToStaticMarkup(<MemoryRouter><ManagerOrdersTable page={2} orders={[{
      id, orderNumber: 'GB-002', storeName: 'Orchard Market', customerName: 'Maya Fixture', currency: 'BDT',
      paymentMethod: 'cod', paymentStatus: 'unpaid', fulfillmentStatus: 'ready-for-delivery',
      totalPoisha: 12000, createdAt: '2026-06-15T18:00:00Z',
    }]} /></MemoryRouter>);
    expect(html).toContain('/dashboard/manage-orders/' + id + '?page=2');
    expect(html).toContain('Maya Fixture');
    expect(html).toContain('Cash on delivery');
    expect(html).toContain('Ready for delivery');
    expect(html.match(/scope="col"/g)).toHaveLength(6);
    expect(html).toContain('scope="row"');
  });
});

describe('manager overview views', () => {
  it('renders currency units, a scaled plot, and all 30 dates and values in a table', () => {
    const days = Array.from({ length: 30 }, (_, index) => ({
      date: '2026-06-' + String(index + 1).padStart(2, '0'), salesPoisha: index === 10 ? 12550 : 0,
    }));
    const html = renderToStaticMarkup(<ManagerSalesChart days={days} />);
    expect(html).toContain('role="img"');
    expect(html).toContain('Sales trend');
    expect(html).toContain('BDT');
    expect(html).toContain('125.50');
    expect(html).toContain('View daily sales');
    expect(html.match(/<tr>/g)).toHaveLength(31);
    expect(html).not.toContain('NaN');
  });
});
