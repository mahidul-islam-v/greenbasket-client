import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { LoadingState } from './components/LoadingState';
import { RouteStatus } from './components/RouteError';

describe('page loading and recovery', () => {
  it('announces the current loading state and keeps placeholder controls out of the accessibility tree', () => {
    const html = renderToStaticMarkup(<LoadingState label="Loading transactions…" layout="detail" />);
    expect(html).toContain('role="status"');
    expect(html).toContain('Loading transactions…');
    expect(html).toContain('class="loading-body" aria-hidden="true"');
    expect(html).not.toMatch(/<button|<a |<input/);
  });

  it('offers a document reload when a read-only page could not load', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={['/dashboard/profile']}><RouteStatus state="chunk" standalone /></MemoryRouter>,
    );
    expect(html).toContain('Part of GreenBasket didn’t load.');
    expect(html).toContain('Reload page');
    expect(html).toContain('href="/"');
  });

  it.each(['/checkout?store=north', '/CHECKOUT/', '/orders/an-order'])('sends payment-related routes to order history from %s', (path) => {
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={[path]}><RouteStatus state="error" standalone /></MemoryRouter>,
    );
    expect(html).toContain('href="/dashboard/orders"');
    expect(html).not.toMatch(/Reload page|Place Order|Continue to payment/);
  });
});
