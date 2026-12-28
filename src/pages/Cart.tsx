import { ArrowLeft, ArrowRight, ShoppingBag, Store } from 'lucide-react';
import { Link, useOutletContext } from 'react-router-dom';
import { LoadingState } from '../components/LoadingState';
import { BasketQuantity, CartPhoto, lineIssue, OrderSummary } from '../components/OrderSummary';
import type { CustomerContext } from '../components/ProtectedRoute';
import { loginDestination } from '../lib/auth-client';
import { checkoutPath, type BasketContext, type CartGroup, type CartLine } from '../lib/cart';
import { price } from '../lib/catalogue';

function BasketItem({ line, basket }: { line: CartLine; basket: BasketContext }) {
  const disabled = basket.busy || Boolean(basket.error);
  return (
    <li className="basket-item">
      <CartPhoto key={line.imageUrl} imageUrl={line.imageUrl} name="" />
      <div className="basket-item-info">
        <h3>{line.name}</h3>
        <p>{line.storeName}{line.unit && <> · {line.unit}</>}</p>
        <p className="basket-item-price">
          {line.unitPricePoisha !== null && <strong>{price(line.unitPricePoisha / 100)}</strong>}
          {line.regularPricePoisha !== null && line.unitPricePoisha !== line.regularPricePoisha &&
            <del><span className="sr-only">Regular price </span>{price(line.regularPricePoisha / 100)}</del>}
        </p>
        {line.issue && <p className="basket-line-issue">{lineIssue(line)}</p>}
      </div>
      <div className="basket-item-quantity">
        <BasketQuantity name={line.name} quantity={line.quantity}
          canIncrease={!line.issue && line.quantity < Math.min(line.stock, 500)} disabled={disabled}
          decrease={() => basket.setQuantity(line.productId, line.quantity - 1)}
          increase={() => basket.setQuantity(line.productId, line.quantity + 1)} />
        <button type="button" className="basket-remove" disabled={disabled}
          aria-label={'Remove ' + line.name + ' from basket'} onClick={() => basket.setQuantity(line.productId, 0)}>Remove</button>
      </div>
      <strong className="basket-line-total">
        {line.lineTotalPoisha === null ? '—' : <><span className="sr-only">Line total </span>{price(line.lineTotalPoisha / 100)}</>}
      </strong>
    </li>
  );
}

function StoreBasket({ group, basket }: { group: CartGroup; basket: BasketContext }) {
  const id = 'basket-store-' + (group.storeId === null ? 'missing' : 'id-' + group.storeId);
  return (
    <section className="basket-store" aria-labelledby={id}>
      <div className="basket-store-items">
        <header>
          <span className="basket-store-icon"><Store size={21} aria-hidden="true" /></span>
          <div>
            <h2 id={id}>{group.storeName}</h2>
            <p>{group.lines.length} {group.lines.length === 1 ? 'product' : 'products'}</p>
          </div>
        </header>
        <ul className="basket-items">
          {group.lines.map((line) => <BasketItem key={line.productId} line={line} basket={basket} />)}
        </ul>
      </div>
      <OrderSummary summary={group}>
        {group.canCheckout && group.storeId ? (
          basket.busy || basket.error
            ? <button type="button" className="button dark-button" disabled>Check out<ArrowRight size={18} aria-hidden="true" /></button>
            : <Link className="button dark-button" to={checkoutPath(group.storeId)} aria-label={`Check out from ${group.storeName}`}>Check out<ArrowRight size={18} aria-hidden="true" /></Link>
        ) : <p className="basket-line-issue">Update or remove unavailable items to check out.</p>}
      </OrderSummary>
    </section>
  );
}

export function BasketFeedback({ basket, returnTo = '/cart' }: { basket: BasketContext; returnTo?: string }) {
  if (!basket.error) return null;
  const error = basket.error;
  return (
    <div className="basket-feedback">
      <p role="alert">{error.message}</p>
      {error.status === 401
        ? <Link className="button basket-secondary" to={loginDestination(returnTo)}>Log in</Link>
        : <button type="button" className="button basket-secondary" onClick={basket.retry} disabled={basket.busy}>Try again</button>}
    </div>
  );
}

export function Cart() {
  const { account, basket } = useOutletContext<CustomerContext>();
  const signedCart = basket.customerId === account.user.id;
  const cart = signedCart ? basket.cart : undefined;
  return (
    <div className="shell basket-shell">
      <Link className="detail-back" to="/shop"><ArrowLeft size={18} aria-hidden="true" />Continue shopping</Link>
      <header className="basket-heading">
        <h1>Your basket</h1>
        {cart && cart.count > 0 && <p>Check out one store at a time.</p>}
      </header>
      {signedCart && <BasketFeedback basket={basket} />}
      {!cart && (!signedCart || basket.busy || !basket.error) && <LoadingState label="Loading your basket…" layout="detail" />}
      {cart && basket.busy && <p className="basket-update" role="status">Updating your basket…</p>}
      {cart && !cart.count && !basket.busy && (
        <section className="basket-empty-state">
          <ShoppingBag size={33} aria-hidden="true" />
          <h2>Your basket is empty</h2>
          <p>Find fresh food from your local stores.</p>
          <Link className="button dark-button" to="/shop">Shop the market<ArrowRight size={18} aria-hidden="true" /></Link>
        </section>
      )}
      {cart && cart.groups.length > 0 && <div className="basket-stores">
        {cart.groups.map((group) => <StoreBasket key={group.storeId} group={group} basket={basket} />)}
      </div>}
    </div>
  );
}
