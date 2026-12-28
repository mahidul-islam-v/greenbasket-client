import { Minus, Plus, ShoppingBag } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { imageAt, price } from '../lib/catalogue';
import type { CartGroup, CartLine } from '../lib/cart';

export function lineIssue(line: CartLine) {
  switch (line.issue) {
    case 'unavailable': return 'No longer available';
    case 'store-unavailable': return 'Store unavailable';
    case 'out-of-stock': return 'Out of stock';
    case 'quantity-unavailable': return `Only ${line.stock} in stock`;
    default: return '';
  }
}

export function CartPhoto({ imageUrl, name }: { imageUrl: string | null; name: string }) {
  const [broken, setBroken] = useState(false);
  if (imageUrl && !broken) {
    try {
      const url = new URL(imageUrl);
      if (url.protocol === 'https:' && !url.username && !url.password) {
        return <img className="basket-photo" src={imageAt(url.href, 180)} alt={name} loading="lazy" onError={() => setBroken(true)} />;
      }
    } catch {
      // Use the placeholder if the product photo URL is invalid.
    }
  }
  return <span className="basket-photo basket-photo-placeholder" aria-hidden="true"><ShoppingBag size={23} /></span>;
}

export function BasketQuantity({ name, quantity, canIncrease, disabled, decrease, increase }: {
  name: string;
  quantity: number;
  canIncrease: boolean;
  disabled?: boolean;
  decrease: () => void;
  increase: () => void;
}) {
  return (
    <div className="cart-stepper" aria-label={`${name} quantity`} role="group">
      <button type="button" aria-label={`Remove one ${name}`} disabled={disabled} onClick={decrease}><Minus size={16} aria-hidden="true" /></button>
      <span aria-live="polite">{quantity}</span>
      <button type="button" aria-label={`Add one ${name}`} disabled={disabled || !canIncrease} onClick={increase}><Plus size={16} aria-hidden="true" /></button>
    </div>
  );
}

export function OrderSummary({ summary, showLines, children, title }: {
  summary: Pick<CartGroup, 'subtotalPoisha' | 'savingsPoisha' | 'deliveryPoisha' | 'totalPoisha'> & {
    lines: Pick<CartLine, 'productId' | 'imageUrl' | 'name' | 'quantity' | 'unit' | 'lineTotalPoisha'>[];
  };
  showLines?: boolean;
  children?: ReactNode;
  title?: string;
}) {
  const { lines, subtotalPoisha, savingsPoisha, deliveryPoisha, totalPoisha } = summary;
  return (
    <div className="order-summary">
      {title && <h2>{title}</h2>}
      {showLines && (
        <ul className="order-summary-lines">
          {lines.map((line) => (
            <li key={line.productId}>
              <CartPhoto key={line.imageUrl} imageUrl={line.imageUrl} name="" />
              <div><strong>{line.name}</strong><small>{line.quantity} × {line.unit}</small></div>
              <span>{price((line.lineTotalPoisha ?? 0) / 100)}</span>
            </li>
          ))}
        </ul>
      )}
      <dl className="order-summary-totals">
        <div><dt>Subtotal before discounts</dt><dd>{price((subtotalPoisha + savingsPoisha) / 100)}</dd></div>
        <div className="order-summary-savings"><dt>Discount</dt><dd>{savingsPoisha > 0 && <span>−</span>}{price(savingsPoisha / 100)}</dd></div>
        <div><dt>Delivery charge</dt><dd>{price(deliveryPoisha / 100)}</dd></div>
        <div className="order-summary-total"><dt>Total</dt><dd>{price(totalPoisha / 100)}</dd></div>
      </dl>
      {children}
    </div>
  );
}
