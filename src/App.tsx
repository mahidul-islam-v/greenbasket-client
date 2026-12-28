import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { ArrowRight, Minus, Plus, ShoppingBag, X } from 'lucide-react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { Toaster } from 'sonner';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { imageAt, isProduct, price, productPrice, shopLink, type Product } from './lib/catalogue';

type BasketLine = { product: Product; count: number };
type Basket = Record<string, BasketLine | number>;
const storageKey = 'greenbasket-basket-v1';
const legacyIds = new Set(['avocado', 'strawberries', 'broccoli', 'sourdough']);
const homepageSections = new Set(['shop', 'categories', 'offers', 'benefits', 'how-it-works']);

export type BasketContext = {
  counts: ReadonlyMap<string, number>;
  adjustBasket: (product: Product, difference: number) => void;
  refreshBasket: (products: Product[]) => void;
};

function countOf(line: BasketLine | number | undefined) {
  return typeof line === 'number' ? line : line?.count ?? 0;
}

function basketProduct({ id, name, storeName, category, imageUrl, unit, price, salePrice, stock }: Product): Product {
  return { id, name, storeName, category, imageUrl, unit, price, salePrice, stock };
}

export function updateBasket(basket: Basket, product: Product, difference: number): Basket {
  const existing = Object.hasOwn(basket, product.id) ? basket[product.id] : undefined;
  const previous = countOf(existing);
  const count = previous + difference;
  if (!Number.isSafeInteger(difference) || difference < -1 || difference === 0 ||
      count < 0 || (difference > 0 && count > product.stock)) return basket;
  if (count > 0) return { ...basket, [product.id]: { product: basketProduct(product), count } };
  const updated = { ...basket };
  delete updated[product.id];
  return updated;
}

export function readBasket(json: string | null): Basket {
  try {
    const saved: unknown = JSON.parse(json ?? 'null');
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return {};
    const valid = new Map<string, BasketLine | number>();
    for (const [id, line] of Object.entries(saved)) {
      if (legacyIds.has(id) && Number.isSafeInteger(line) && line > 0) valid.set(id, line);
      else if (line && isProduct(line.product) && line.product.id === id && Number.isSafeInteger(line.count) && line.count > 0) {
        valid.set(id, { product: basketProduct(line.product), count: line.count });
      }
    }
    return Object.fromEntries(valid);
  } catch {
    return {};
  }
}

export function serializeBasket(basket: Basket) {
  const entries = Object.entries(basket).map(([id, line]) => [
    id, typeof line === 'number' ? line : { product: basketProduct(line.product), count: line.count },
  ]);
  return JSON.stringify(Object.fromEntries(entries));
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

function getStoredBasket() {
  try {
    return readBasket(window.localStorage.getItem(storageKey));
  } catch {
    return {};
  }
}

export function App() {
  const location = useLocation();
  const [basket, setBasket] = useState(getStoredBasket);
  const dialog = useRef<HTMLDialogElement>(null);
  const summary = summarizeBasket(basket);
  const counts = new Map(summary.lines.map(({ product, count }) => [product.id, count]));
  const adjustBasket: BasketContext['adjustBasket'] = (product, difference) => setBasket((previous) => updateBasket(previous, product, difference));
  const refreshBasket = useCallback((products: Product[]) => setBasket((previous) => reconcileBasket(previous, products)), []);

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, serializeBasket(basket));
    } catch {
      // The basket still works during this visit when storage is unavailable.
    }
  }, [basket]);

  useEffect(() => {
    const target = location.hash.slice(1);
    if (location.pathname === '/' && homepageSections.has(target)) {
      const section = document.getElementById(target);
      section?.focus({ preventScroll: true });
      section?.scrollIntoView();
      return;
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [location.key, location.hash, location.pathname]);

  function closeByBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === dialog.current) dialog.current.close();
  }

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <Navbar count={summary.count} openBasket={() => dialog.current?.showModal()} />
      <main id="main-content" tabIndex={-1}><Outlet context={{ counts, adjustBasket, refreshBasket } satisfies BasketContext} /></main>
      <Footer />
      <Toaster position="bottom-right" richColors />
      <span className="sr-only" aria-live="polite">{summary.count} {summary.count === 1 ? 'item' : 'items'} in your basket</span>
      <dialog className="cart-dialog" ref={dialog} onClick={closeByBackdrop} aria-labelledby="basket-title">
        <div className="cart-panel">
          <div className="cart-header">
            <h2 id="basket-title">Your basket</h2>
            <button className="cart-close" type="button" aria-label="Close basket" autoFocus onClick={() => dialog.current?.close()}><X size={23} aria-hidden="true" /></button>
          </div>
          {summary.lines.length ? (
            <>
              <ul className="cart-list">
                {summary.lines.map(({ product, count }) => (
                  <li key={product.id}>
                    <img src={imageAt(product.imageUrl, 120)} alt="" />
                    <div className="cart-line">
                      <h3>{product.name}</h3>
                      <p>{price(productPrice(product) * count)}</p>
                    </div>
                    <div className="cart-stepper" aria-label={`${product.name} quantity`} role="group">
                      <button type="button" aria-label={`Remove one ${product.name}`} onClick={() => adjustBasket(product, -1)}><Minus size={16} aria-hidden="true" /></button>
                      <span aria-live="polite">{count}</span>
                      <button type="button" aria-label={`Add one ${product.name}`} disabled={count >= product.stock} onClick={() => adjustBasket(product, 1)}><Plus size={16} aria-hidden="true" /></button>
                    </div>
                  </li>
                ))}
              </ul>
              <p className="cart-total"><span>Subtotal</span><strong>{price(summary.subtotal)}</strong></p>
            </>
          ) : (
            <div className="cart-empty"><ShoppingBag size={36} aria-hidden="true" /><p>Your basket is empty.</p></div>
          )}
          <Link className="button dark-button" to={shopLink()} onClick={() => dialog.current?.close()}>{summary.count ? 'Continue shopping' : 'Explore the market'}<ArrowRight size={18} aria-hidden="true" /></Link>
        </div>
      </dialog>
    </>
  );
}

export function MissingPage() {
  return (
    <div className="shell">
      <section className="utility-page">
        <h1>Page not found</h1>
        <Link className="button dark-button" to="/">Back to the market<ArrowRight size={18} aria-hidden="true" /></Link>
      </section>
    </div>
  );
}
