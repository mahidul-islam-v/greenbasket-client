import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { ArrowRight, Minus, Plus, ShoppingBag, X } from 'lucide-react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { price, productPhoto, products } from './components/ProductCard';

type Basket = Record<string, number>;
const storageKey = 'greenbasket-basket-v1';

export type BasketContext = {
  basket: Basket;
  adjustBasket: (id: string, difference: -1 | 1) => void;
};

export function updateBasket(basket: Basket, id: string, difference: -1 | 1): Basket {
  if (!products.some((product) => product.id === id)) return basket;
  const updated = { ...basket };
  const quantity = (basket[id] ?? 0) + difference;
  if (quantity > 0) updated[id] = quantity;
  else delete updated[id];
  return updated;
}

export function readBasket(json: string | null): Basket {
  try {
    const saved: unknown = JSON.parse(json ?? 'null');
    if (!saved || typeof saved !== 'object') return {};

    return Object.fromEntries(products.flatMap(({ id }) => {
      const count = (saved as Record<string, unknown>)[id];
      return typeof count === 'number' && Number.isSafeInteger(count) && count > 0 ? [[id, count]] : [];
    }));
  } catch {
    return {};
  }
}

export function summarizeBasket(basket: Basket) {
  const lines = products.flatMap((product) => {
    const count = basket[product.id];
    return count ? [{ product, count }] : [];
  });
  return {
    lines,
    count: lines.reduce((sum, { count }) => sum + count, 0),
    subtotal: lines.reduce((sum, { product, count }) => sum + product.amount * count, 0),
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
  const adjustBasket: BasketContext['adjustBasket'] = (id, difference) => setBasket((previous) => updateBasket(previous, id, difference));

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(basket));
    } catch {
      // The basket still works during this visit when storage is unavailable.
    }
  }, [basket]);

  useEffect(() => {
    if (location.hash === '#shop') {
      const shop = document.getElementById('shop');
      shop?.focus({ preventScroll: true });
      shop?.scrollIntoView();
      return;
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [location.key, location.hash]);

  function closeByBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === dialog.current) dialog.current.close();
  }

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <Navbar count={summary.count} openBasket={() => dialog.current?.showModal()} />
      <main id="main-content" tabIndex={-1}><Outlet context={{ basket, adjustBasket } satisfies BasketContext} /></main>
      <Footer />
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
                    <img src={productPhoto(product, 120)} alt="" />
                    <div className="cart-line">
                      <h3>{product.name}</h3>
                      <p>{price(product.amount * count)}</p>
                    </div>
                    <div className="cart-stepper" aria-label={`${product.name} quantity`} role="group">
                      <button type="button" aria-label={`Remove one ${product.name}`} onClick={() => adjustBasket(product.id, -1)}><Minus size={16} aria-hidden="true" /></button>
                      <span aria-live="polite">{count}</span>
                      <button type="button" aria-label={`Add one ${product.name}`} onClick={() => adjustBasket(product.id, 1)}><Plus size={16} aria-hidden="true" /></button>
                    </div>
                  </li>
                ))}
              </ul>
              <p className="cart-total"><span>Subtotal</span><strong>{price(summary.subtotal)}</strong></p>
            </>
          ) : (
            <div className="cart-empty"><ShoppingBag size={36} aria-hidden="true" /><p>Your basket is empty.</p></div>
          )}
          <Link className="button dark-button" to="/#shop" onClick={() => dialog.current?.close()}>{summary.count ? 'Continue shopping' : 'Explore the market'}<ArrowRight size={18} aria-hidden="true" /></Link>
        </div>
      </dialog>
    </>
  );
}

export function AccountPreview({ mode }: { mode: 'login' | 'register' }) {
  return (
    <div className="shell">
      <section className="utility-page">
        <p className="eyebrow">GreenBasket accounts</p>
        <h1>{mode === 'login' ? 'Log in' : 'Register'}</h1>
        <p>Account access will be available in a future release. You can explore the market and build a basket as a guest.</p>
        <Link className="button dark-button" to="/#shop">Shop the market<ArrowRight size={18} aria-hidden="true" /></Link>
      </section>
    </div>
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
