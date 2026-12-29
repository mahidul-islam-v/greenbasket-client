import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AssistantProducts } from './components/AssistantProducts';
import { askAssistant, assistantReplyLabel, assistantRequest } from './lib/assistant';
import type { apiFetch } from './lib/auth-client';

const product = {
  id: 'lentils', name: 'Red Lentils', storeName: 'North Market', category: 'pantry',
  imageUrl: 'https://example.test/lentils.jpg', unit: '500 g', price: 180, salePrice: 140, stock: 3,
};

describe('grocery assistant', () => {
  it('distinguishes a backend demo response from a Gemini response', async () => {
    const request = vi.fn<typeof apiFetch>().mockResolvedValue(Response.json({
      mode: 'assistant', catalogue: 'available', reply: 'Demo: Try a lentil bowl.', products: [product],
    }));
    const result = await askAssistant(assistantRequest('Lentils', []), new AbortController().signal, request);
    expect(result).toMatchObject({ reply: 'Demo: Try a lentil bowl.', products: [product] });
    expect(assistantReplyLabel('Demo: Try a lentil bowl.')).toBe('Catalogue demo');
    expect(assistantReplyLabel('Try a lentil bowl.')).toBe('Powered by Gemini');
  });

  it('sends only grocery messages and shop filters, with at most five previous turns', async () => {
    const request = vi.fn<typeof apiFetch>().mockResolvedValue(Response.json({
      mode: 'assistant', catalogue: 'available', reply: 'Try 250 g split between two meals.', products: [product],
    }));
    const history = Array.from({ length: 8 }, (_, index) => ({ role: 'user' as const, text: 'Question ' + index }));
    const params = new URLSearchParams('store=North+Market&minPrice=50&maxPrice=300&sort=price-desc&availability=out&account=private');
    const signal = new AbortController().signal;
    await expect(askAssistant(assistantRequest('  Lentils  ', history, params), signal, request)).resolves.toMatchObject({
      products: [product],
    });
    expect(request).toHaveBeenCalledWith('/api/v1/assistant/chat', signal, expect.objectContaining({ method: 'POST' }));
    expect(JSON.parse(String(request.mock.calls[0][2]?.body))).toEqual({
      message: 'Lentils', history: history.slice(-5), filters: { store: 'North Market', maxPrice: 300 },
    });
  });

  it('indicates when a visitor can retry and rejects unsafe product IDs', async () => {
    const request = vi.fn<typeof apiFetch>()
      .mockResolvedValueOnce(Response.json({ code: 'rate-limit' }, { status: 429, headers: { 'Retry-After': '42' } }))
      .mockResolvedValueOnce(Response.json({
        mode: 'assistant', catalogue: 'available', reply: 'Use lentils.', products: [{ ...product, id: '../cart' }],
      }));
    const body = assistantRequest('Lentils', []);
    const signal = new AbortController().signal;
    await expect(askAssistant(body, signal, request)).rejects.toMatchObject({ code: 'rate-limit', retryAfter: 42 });
    await expect(askAssistant(body, signal, request)).rejects.toMatchObject({ code: 'invalid-response' });
    const visitor = request.mock.calls.map(([, , options]) => new Headers(options?.headers).get('X-GreenBasket-Visitor'));
    expect(visitor[0]).toMatch(/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/);
    expect(visitor[1]).toBe(visitor[0]);
    expect(request.mock.calls[0][2]?.body).not.toContain(visitor[0]);
  });

  it('links only to existing app product paths and shows the verified sale price', () => {
    const html = renderToStaticMarkup(<MemoryRouter><AssistantProducts products={[product]} /></MemoryRouter>);
    expect(html).toContain('href="/products/lentils"');
    expect(html).toContain('Red Lentils');
    expect(html).toContain('৳140');
    expect(html).toContain('৳180');
    expect(html).toContain('500 g');
    expect(html).toContain('North Market');
    expect(html).toContain('Only 3 left');
    expect(html).toContain('View details');
    expect(html).toContain('https://example.test/lentils.jpg');
    expect(html).toContain('alt=""');
  });
});
