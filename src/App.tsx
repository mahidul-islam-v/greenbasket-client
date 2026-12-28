import { lazy, Suspense, useEffect, useRef, useState, type MouseEvent } from 'react';
import { ArrowRight, MessageCircle, ShoppingBag, X } from 'lucide-react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { Toaster } from 'sonner';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { BasketQuantity, CartPhoto, lineIssue } from './components/OrderSummary';
import { loadPage } from './components/RouteError';
import { authClient, loginDestination } from './lib/auth-client';
import { price, productPrice, shopLink } from './lib/catalogue';
import { useBasket, type BasketContext as ActiveBasket, type MergeAdjustment } from './lib/cart';



export type BasketContext = Pick<ActiveBasket, 'adjustBasket' | 'counts' | 'refreshBasket'>;

const homepageSections = new Set(['shop', 'categories', 'offers', 'benefits', 'how-it-works']);
const GroceryAssistant = lazy(() => loadPage(import('./components/GroceryAssistant')));

const mergeReasons: Record<MergeAdjustment['reason'], string> = {
  unavailable: 'No longer available',
  'store-unavailable': 'Store unavailable',
  'out-of-stock': 'Out of stock',
  'quantity-unavailable': 'Stock limit reached',
  'basket-limit': 'Basket limit reached',
};

const reviewedNoticesKey = 'greenbasket-reviewed-merge-notices-v1';

function reviewedNotices(): string[] {
  try {
    const saved: unknown = JSON.parse(window.sessionStorage.getItem(reviewedNoticesKey) ?? '[]');
    if (Array.isArray(saved)) return saved.filter((id): id is string => typeof id === 'string');
  } catch {
    // Dismissal still works during this visit when browser storage is unavailable.
  }
  return [];
}

export function App() {
  const location = useLocation();
  const previousPath = useRef(location.pathname);
  const session = authClient.useSession();
  const user = session.data?.user;
  const role = user && 'role' in user ? user.role : undefined;
  const canAsk = role !== 'admin' && role !== 'store-manager' &&
    (location.pathname === '/' || /^\/(?:shop|products\/[a-z\d_-]+)\/?$/i.test(location.pathname));
  const assistantOwner = user ? 'customer:' + user.id : 'guest';
  const [assistant, setAssistant] = useState<{ owner: string; route: string }>();
  const assistantLoaded = canAsk && assistant?.owner === assistantOwner;
  const assistantOpen = assistantLoaded && assistant.route === location.key;
  const page = location.pathname === '/cart' || location.pathname === '/checkout' ? location.pathname : '';
  const basket = useBasket(user
    ? role === 'store-manager' || role === 'admin' ? { state: 'restricted' } : { state: 'customer', id: user.id }
    : { state: session.isPending ? 'checking' : 'guest' }, page, () => { void session.refetch(); });
  const [reviewed, setReviewed] = useState(reviewedNotices);
  const noticeId = basket.noticeId;
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();
  const lines = basket.cart?.groups.flatMap((group) => group.lines) ?? [];
  const subtotal = basket.cart
    ? basket.cart.groups.reduce((sum, group) => sum + group.subtotalPoisha, 0) / 100
    : basket.preview.subtotal;

  useEffect(() => {
    const pathChanged = previousPath.current !== location.pathname;
    previousPath.current = location.pathname;
    const target = location.hash.slice(1);
    if (location.pathname === '/' && homepageSections.has(target)) {
      const section = document.getElementById(target);
      section?.focus({ preventScroll: true });
      section?.scrollIntoView();
      return;
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
    const main = document.getElementById('main-content');
    if (pathChanged && !main?.contains(document.activeElement) && !document.querySelector('dialog[open]')) {
      main?.focus({ preventScroll: true });
    }
  }, [location.key, location.hash, location.pathname]);

  useEffect(() => {
    setAssistant((current) => {
      if (!canAsk || current?.owner !== assistantOwner) return undefined;
      return current.route && current.route !== location.key ? { ...current, route: '' } : current;
    });
  }, [assistantOwner, canAsk, location.key]);

  function dismissNotice(id: string) {
    const next = [...reviewed, id];
    setReviewed(next);
    try {
      window.sessionStorage.setItem(reviewedNoticesKey, JSON.stringify(next));
    } catch {
      // Dismissal stays in memory.
    }
    document.getElementById('main-content')?.focus({ preventScroll: true });
  }

  function closeByBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === dialog.current) close();
  }

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <Navbar count={basket.count} openBasket={() => dialog.current?.showModal()}
        onSignOut={() => { close(); setAssistant(undefined); basket.signedOut(); }} />
      {canAsk && (
        <div className="shell assistant-entry">
          <button className="assistant-toggle" type="button" aria-label="Ask GreenBasket" aria-haspopup="dialog"
            onClick={() => setAssistant({ owner: assistantOwner, route: location.key })}>
            <MessageCircle size={19} aria-hidden="true" />Ask GreenBasket
          </button>
        </div>
      )}
      <main id="main-content" tabIndex={-1}>
        {noticeId && !reviewed.includes(noticeId) && basket.adjustments && basket.adjustments.length > 0 && (
          <div className="shell basket-merge-feedback">
            <div className="basket-feedback basket-merge-notice" role="status">
              <p>Some guest basket quantities changed during transfer.</p>
              <ul>{basket.adjustments.map(({ productId, name, added, requested, reason }) => (
                <li key={productId + ':' + reason}>{name} · Added {added} of {requested} ({mergeReasons[reason]})</li>
              ))}</ul>
              <button type="button" className="button basket-secondary" onClick={() => dismissNotice(noticeId)}>Dismiss basket update</button>
            </div>
          </div>
        )}
        <Outlet context={basket} />
      </main>
      <Footer />
      <Toaster position="bottom-right" richColors
        offset={canAsk ? { bottom: 'calc(82px + env(safe-area-inset-bottom))', right: 22 } : undefined}
        mobileOffset={canAsk ? { bottom: 'calc(76px + env(safe-area-inset-bottom))', left: 16, right: 16 } : undefined} />
      {assistantLoaded && <Suspense key={assistantOwner} fallback={<span className="sr-only" role="status">Opening the grocery assistant…</span>}>
        <GroceryAssistant open={assistantOpen} search={/^\/shop\/?$/i.test(location.pathname) ? location.search : undefined}
          onClose={() => setAssistant({ owner: assistantOwner, route: '' })} />
      </Suspense>}
      <span className="sr-only" aria-live="polite">{basket.count} {basket.count === 1 ? 'item' : 'items'} in your basket</span>
      <dialog className="cart-dialog" ref={dialog} onClick={closeByBackdrop} aria-labelledby="basket-title">
        <div className="cart-panel">
          <div className="cart-header">
            <h2 id="basket-title">Your basket</h2>
            <button className="cart-close" type="button" aria-label="Close basket" autoFocus onClick={close}><X size={23} aria-hidden="true" /></button>
          </div>
          {basket.error && <div className="basket-drawer-feedback">
            <p role="alert">{basket.error.message}</p>
            <button className="button basket-secondary" type="button" onClick={basket.retry} disabled={basket.busy}>Try again</button>
          </div>}
          {(basket.busy || basket.sessionState === 'checking') && <p className="basket-drawer-feedback" role="status">Updating your basket…</p>}
          {basket.sessionState === 'restricted' && !basket.isGuest && <p className="basket-drawer-feedback">Use a customer account to shop with a basket.</p>}
          {lines.length > 0 && <ul className="cart-list">
            {lines.map((line) => (
              <li key={line.productId}>
                <CartPhoto key={line.imageUrl} imageUrl={line.imageUrl} name="" />
                <div className="cart-line">
                  <h3>{line.name}</h3>
                  {line.issue ? <p className="basket-line-issue">{lineIssue(line)}</p> : <p>{price((line.lineTotalPoisha ?? 0) / 100)}</p>}
                </div>
                <BasketQuantity name={line.name} quantity={line.quantity}
                  canIncrease={!line.issue && line.quantity < Math.min(line.stock, 500)}
                  disabled={basket.busy || Boolean(basket.error)}
                  decrease={() => basket.setQuantity(line.productId, line.quantity - 1)}
                  increase={() => basket.setQuantity(line.productId, line.quantity + 1)} />
              </li>
            ))}
          </ul>}
          {basket.preview.lines.length > 0 && <ul className="cart-list">
            {basket.preview.lines.map(({ product, count }) => (
              <li key={product.id}>
                <CartPhoto key={product.imageUrl} imageUrl={product.imageUrl} name="" />
                <div className="cart-line">
                  <h3>{product.name}</h3>
                  <p>{price(productPrice(product) * count)}</p>
                </div>
                <BasketQuantity name={product.name} quantity={count} canIncrease={count < Math.min(product.stock, 500)}
                  decrease={() => basket.adjustBasket(product, -1)} increase={() => basket.adjustBasket(product, 1)} />
              </li>
            ))}
          </ul>}
          {basket.count > 0 && <p className="cart-total"><span>Subtotal</span><strong>{price(subtotal)}</strong></p>}
          {!basket.count && !basket.error && !basket.busy && (basket.isGuest || basket.cart) && (
            <div className="cart-empty"><ShoppingBag size={36} aria-hidden="true" /><p>Your basket is empty.</p></div>
          )}
          <div className="basket-drawer-actions">
            {basket.customerId && <Link className="button dark-button" to="/cart" onClick={close}>View basket<ArrowRight size={18} aria-hidden="true" /></Link>}
            {basket.isGuest && basket.count > 0 && <Link className="button dark-button" to={loginDestination('/cart')} onClick={close}>
              Log in to check out<ArrowRight size={18} aria-hidden="true" />
            </Link>}
            <Link className={'button ' + (basket.count || basket.customerId ? 'basket-secondary' : 'dark-button')} to={shopLink()} onClick={close}>
              {basket.count || basket.customerId ? 'Continue shopping' : 'Explore the market'}<ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </dialog>
    </>
  );
}
