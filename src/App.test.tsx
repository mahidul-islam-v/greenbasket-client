import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AccountPreview, App, readBasket, summarizeBasket, updateBasket } from './App';
import { moveSlide, slides } from './components/Hero';
import { price, productsInCategory } from './components/ProductCard';
import { Home } from './pages/Home';

function renderPage(path: string) {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/" element={<App />}>
          <Route index element={<Home />} />
          <Route path="login" element={<AccountPreview mode="login" />} />
          <Route path="register" element={<AccountPreview mode="register" />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe('market preview', () => {
  it('renders featured collections, a working shop anchor and an empty guest basket', () => {
    const html = renderPage('/');
    expect(html).toContain('Fresh food.');
    expect(html).toContain('Good mood.');
    expect(html).toContain('Shop Now');
    expect(html).toContain('aria-roledescription="carousel"');
    expect(html).toContain('aria-label="Previous slide"');
    expect(html).toContain('aria-label="Next slide"');
    expect(html).toContain('href="/#shop"');
    expect(html).toContain('id="shop"');
    expect(html).toContain('aria-label="Basket, 0 items"');
    expect(html).toContain('Add Sweet Strawberries to basket');
    expect(html).toContain('৳290');
  });

  it('wraps the three featured slides in both directions', () => {
    expect(slides).toHaveLength(3);
    expect(moveSlide(0, -1)).toBe(2);
    expect(moveSlide(2, 1)).toBe(0);
    expect(moveSlide(0, 1)).toBe(1);
  });

  it('filters the catalog by category', () => {
    expect(productsInCategory('All')).toHaveLength(4);
    expect(productsInCategory('Fruit').map(({ id }) => id)).toEqual(['avocado', 'strawberries']);
    expect(productsInCategory('Vegetables').map(({ id }) => id)).toEqual(['broccoli']);
    expect(productsInCategory('Bakery').map(({ id }) => id)).toEqual(['sourdough']);
  });

  it.each([['/login', 'Log in'], ['/register', 'Register']])('renders a guest-friendly %s preview', (path, heading) => {
    const html = renderPage(path);
    expect(html).toContain(`<h1>${heading}</h1>`);
    expect(html).toContain('Account access will be available in a future release.');
    expect(html).toContain('href="/#shop"');
    expect(html).not.toContain('<form');
  });
});

describe('guest basket', () => {
  it('combines quantities, totals in BDT and removes empty lines', () => {
    const original = {};
    const one = updateBasket(original, 'avocado', 1);
    const two = updateBasket(one, 'avocado', 1);
    const basket = updateBasket(two, 'strawberries', 1);
    expect(original).toEqual({});
    expect(summarizeBasket(basket)).toMatchObject({ count: 3, subtotal: 930 });
    expect(price(summarizeBasket(basket).subtotal)).toBe('৳930');
    expect(updateBasket(basket, 'strawberries', -1)).toEqual({ avocado: 2 });
    expect(updateBasket(basket, 'unknown', 1)).toBe(basket);
  });

  it('restores saved quantities and safely skips stale or invalid entries', () => {
    expect(readBasket('{"avocado":2,"strawberries":-1,"broccoli":1.5,"sourdough":"2","unknown":1}')).toEqual({ avocado: 2 });
    expect(readBasket('malformed')).toEqual({});
    expect(readBasket(null)).toEqual({});
  });
});
