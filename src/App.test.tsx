import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { App } from './App';
import { MissingPage } from './components/RouteError';
import { readBasket, reconcileBasket, serializeBasket, summarizeBasket, updateBasket } from './lib/cart';
import { moveSlide, slides } from './components/Hero';
import { FeaturedProducts } from './components/FeaturedProducts';
import { price, previewProducts } from './lib/catalogue';
import { Home } from './pages/Home';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { ForgotPassword } from './pages/ForgotPassword';
import { ResetPassword } from './pages/ResetPassword';

function renderPage(path: string) {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/" element={<App />}>
          <Route index element={<Home />} />
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
          <Route path="forgot-password" element={<ForgotPassword />} />
          <Route path="reset-password" element={<ResetPassword />} />
          <Route path="*" element={<MissingPage />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe('market preview', () => {
  it('renders homepage sections, native catalogue loading and an empty guest basket', () => {
    const html = renderPage('/');
    expect(html).toContain('Fresh food.');
    expect(html).toContain('Good mood.');
    expect(html).toContain('Shop Now');
    expect(html).toContain('aria-roledescription="carousel"');
    expect(html).toContain('aria-label="Previous slide"');
    expect(html).toContain('aria-label="Next slide"');
    expect(html).toContain('href="/shop"');
    expect(html).toContain('id="shop"');
    expect(html).toContain('aria-label="Basket, 0 items"');
    expect(html).toContain('Ask GreenBasket');
    expect(html.slice(0, html.indexOf('</header>'))).not.toContain('Ask GreenBasket');
    expect(html.indexOf('aria-label="Ask GreenBasket"')).toBeLessThan(html.indexOf('<main'));
    expect(html).not.toContain('Powered by Gemini');
    expect(html).not.toContain('Your grocery question');
    expect(html).toContain('aria-label="Loading categories"');
    expect(html).toContain('aria-label="Loading products"');
    expect(html).toContain('aria-label="Loading offers"');
    expect(html).toContain('Why GreenBasket');
    expect(html).toContain('How it works');
    expect(html).toContain('href="/shop?category=vegetables"');
  });

  it('wraps the three featured slides in both directions', () => {
    expect(slides).toHaveLength(3);
    expect(moveSlide(0, -1)).toBe(2);
    expect(moveSlide(2, 1)).toBe(0);
    expect(moveSlide(0, 1)).toBe(1);
  });

  it('requests the visible hero photo eagerly at high priority', () => {
    const heroPhoto = renderPage('/').match(/<img[^>]+alt="Colorful market vegetables arranged in a wooden crate"[^>]*>/)?.[0];
    expect(heroPhoto).toContain('loading="eager"');
    expect(heroPhoto).toContain('fetchPriority="high"');
    expect(heroPhoto).toContain('srcSet=');
  });

  it('shows a branded missing page with routes to the market and shop', () => {
    const html = renderPage('/a-missing-page');
    expect(html).toContain('Page not found');
    expect(html).toContain('Back to the market');
    expect(html).toContain('Browse the shop');
    expect(html).not.toContain('Ask GreenBasket');
  });

  it('keeps filtered results truthful when offers fail or are still loading', () => {
    function renderResults(status: 'error' | 'loading' | 'ready', items: typeof previewProducts = []) {
      return renderToStaticMarkup(
        <MemoryRouter>
          <FeaturedProducts items={items} status="ready" category="Fruits" selected={null} counts={new Map()}
            categoryLabels={new Map()} onAdd={() => {}} retry={() => {}} relatedOffers={{ status, retry: () => {} }} />
        </MemoryRouter>,
      );
    }

    const failed = renderResults('error');
    expect(failed).toContain('Offers for these results couldn’t load.');
    expect(failed).toContain('Try again');
    expect(failed).not.toContain('0 products');
    expect(failed).not.toContain('There are no featured products or offers');
    expect(renderResults('loading')).toContain('Loading products');
    const partial = renderResults('error', previewProducts.slice(0, 1));
    expect(partial).toContain('Hass Avocados');
    expect(partial).not.toContain('1 product');
    expect(renderResults('ready')).toContain('There are no featured products or offers');
  });
  it('renders login and password recovery actions', () => {
    const html = renderPage('/login');
    expect(html).not.toContain('Ask GreenBasket');
    expect(html).toContain('>Log in</h1>');
    expect(html).toContain('autoComplete="current-password"');
    expect(html).toContain('aria-label="Show password"');
    expect(html).toContain('href="/forgot-password"');
    expect(html).toContain('Continue with Google');
    expect(renderPage('/forgot-password')).toContain('Send reset link');
    expect(renderPage('/reset-password')).toContain('Request a new link');
    expect(renderPage('/reset-password?token=fixture')).toContain('autoComplete="new-password"');
  });

  it('renders the requested profile fields and signup choices', () => {
    const html = renderPage('/register');
    expect(html).toContain('>Create an account</h1>');
    expect(html).toContain('Photo URL');
    expect(html).toContain('Continue with Google');
    expect(html).toContain('Google creates a Customer account.');
    expect(html).toContain('Customer');
    expect(html).toContain('Store Manager');
    expect(html).toContain('autoComplete="new-password"');
  });
});

describe('guest basket', () => {
  const [avocado, strawberries] = previewProducts;
  const detail = { ...avocado, description: 'Full description', storeId: 'private-store-reference', savings: 25, extra: 'Future detail field' };

  it('projects detail responses to public fields on basket additions and quantity updates', () => {
    const basket = updateBasket({}, detail, 2);
    expect(basket).toEqual({ avocado: { product: avocado, count: 2 } });
    expect(updateBasket(basket, detail, -1)).toEqual({ avocado: { product: avocado, count: 1 } });
  });

  it('refreshes only public product fields and keeps matching public snapshots', () => {
    const basket = updateBasket({}, avocado, 1);
    expect(reconcileBasket(basket, [detail])).toBe(basket);
    expect(reconcileBasket(basket, [{ ...detail, stock: 6, salePrice: 295 }])).toEqual({
      avocado: { product: { ...avocado, stock: 6, salePrice: 295 }, count: 1 },
    });
    expect(reconcileBasket({ avocado: 2 }, [detail])).toEqual({ avocado: { product: avocado, count: 2 } });
  });

  it('cleans older stored snapshots and serializes public fields only', () => {
    const older = { avocado: { product: detail, count: 2, metadata: 'Old basket metadata' }, broccoli: 3 };
    const clean = { avocado: { product: avocado, count: 2 }, broccoli: 3 };
    expect(readBasket(JSON.stringify(older))).toEqual(clean);
    expect(JSON.parse(serializeBasket(older))).toEqual(clean);
    expect(readBasket(serializeBasket(readBasket(JSON.stringify(older))))).toEqual(clean);
  });

  it('adds the chosen quantity in one update without exceeding available stock', () => {
    const product = { ...avocado, stock: 4 };
    const basket = updateBasket({}, product, 3);
    expect(summarizeBasket(basket)).toMatchObject({ count: 3, subtotal: 960 });
    expect(updateBasket(basket, product, 2)).toBe(basket);
    expect(updateBasket(basket, product, 1.5)).toBe(basket);
    expect(summarizeBasket(updateBasket(basket, product, 1)).count).toBe(4);
  });

  it('combines dynamic quantities at the advertised price and removes empty lines', () => {
    const original = {};
    const one = updateBasket(original, avocado, 1);
    const two = updateBasket(one, avocado, 1);
    const basket = updateBasket(two, strawberries, 1);
    expect(original).toEqual({});
    expect(summarizeBasket(basket)).toMatchObject({ count: 3, subtotal: 870 });
    expect(price(summarizeBasket(basket).subtotal)).toBe('৳870');
    expect(updateBasket(basket, strawberries, -1)).toEqual(two);
    expect(updateBasket(basket, { ...avocado, stock: 2 }, 1)).toBe(basket);
  });

  it('restores new basket snapshots and migrates valid legacy quantities from catalogue data', () => {
    const older = readBasket('{"avocado":2,"strawberries":-1,"broccoli":1.5,"sourdough":"2","unknown":1}');
    expect(older).toEqual({ avocado: 2 });
    expect(summarizeBasket(older).count).toBe(0);
    const restored = reconcileBasket(older, [avocado]);
    expect(summarizeBasket(restored)).toMatchObject({ count: 2, subtotal: 640 });
    expect(readBasket(JSON.stringify(restored))).toEqual(restored);
    expect(reconcileBasket(restored, [{ ...avocado, salePrice: 300 }])).toMatchObject({
      avocado: { product: { salePrice: 300 }, count: 2 },
    });
    expect(readBasket('malformed')).toEqual({});
    expect(readBasket(null)).toEqual({});
  });
});
