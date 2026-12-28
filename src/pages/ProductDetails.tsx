import { useEffect, useState } from 'react';
import { ArrowLeft, Minus, Plus, ShoppingBag, Store, Tag } from 'lucide-react';
import { Link, Navigate, useOutletContext, useParams } from 'react-router-dom';
import type { BasketContext } from '../App';
import { MarketImage } from '../components/ProductCard';
import { CatalogueMessage } from '../components/ProductSkeleton';
import { loginDestination } from '../lib/auth-client';
import { categoryName, imageAt, price, productLink, productPrice, savingsPercent, shopLink } from '../lib/catalogue';
import { useProduct, type DetailedProduct } from '../lib/shop';

function ProductInfo({ product, count, add }: { product: DetailedProduct; count: number; add: (quantity: number) => void }) {
  const [selection, setSelection] = useState(1);
  const remaining = Math.max(0, product.stock - count);
  const quantity = Math.min(selection, remaining);
  const percent = savingsPercent(product);
  const currentPrice = productPrice(product);

  return (
    <article className="detail-grid" aria-labelledby="detail-title">
      <div className={'detail-photo product-category-' + product.category}>
        <MarketImage src={imageAt(product.imageUrl, 900)} alt={product.name} loading="eager" fetchPriority="high"
          srcSet={imageAt(product.imageUrl, 540) + ' 540w, ' + imageAt(product.imageUrl, 900) + ' 900w'}
          sizes="(max-width: 760px) calc(100vw - 64px), (max-width: 1376px) 46vw, 580px" />
        {product.salePrice !== null && <span className="discount-badge">{percent ? percent + '% off' : 'On sale'}</span>}
      </div>
      <div className="detail-content">
        <Link className="detail-category" to={shopLink(product.category)}><Tag size={15} aria-hidden="true" />{categoryName(product.category)}</Link>
        <h1 id="detail-title">{product.name}</h1>
        <p className="detail-store"><Store size={18} aria-hidden="true" />{product.storeName}<span aria-hidden="true">·</span>{product.unit}</p>
        {product.description && <p className="detail-description">{product.description}</p>}
        <div className="detail-price">
          <strong>{product.salePrice !== null && <span className="sr-only">Sale price </span>}{price(currentPrice)}</strong>
          {product.salePrice !== null && <><del><span className="sr-only">Regular price </span>{price(product.price)}</del>
            <span className="detail-savings">Save {price(product.savings)}</span></>}
        </div>
        <p className={'product-stock' + (product.stock ? '' : ' out-of-stock')}>{product.stock ? product.stock + ' in stock' : 'Out of stock'}</p>
        <div className="detail-actions">
          <div className="cart-stepper detail-stepper" role="group" aria-label="Quantity">
            <button type="button" aria-label="Decrease quantity" disabled={quantity <= 1} onClick={() => setSelection(quantity - 1)}>
              <Minus size={18} aria-hidden="true" />
            </button>
            <span aria-live="polite" aria-label={'Quantity ' + quantity}>{quantity}</span>
            <button type="button" aria-label="Increase quantity" disabled={quantity >= remaining} onClick={() => setSelection(quantity + 1)}>
              <Plus size={18} aria-hidden="true" />
            </button>
          </div>
          <button className="button dark-button detail-add" type="button" disabled={!quantity} onClick={() => {
            add(quantity);
            setSelection(1);
          }}>
            <ShoppingBag size={19} aria-hidden="true" />Add to Cart
          </button>
        </div>
        {count > 0 && <p className="detail-basket-count">{count} in your basket{remaining === 0 && product.stock > 0 ? ' · Stock limit reached' : ''}</p>}
      </div>
    </article>
  );
}

export function ProductDetails() {
  const { id = '' } = useParams();
  const { counts, adjustBasket, refreshBasket } = useOutletContext<BasketContext>();
  const { resource, retry } = useProduct(id);
  const product = resource.status === 'ready' ? resource.data : undefined;

  useEffect(() => {
    if (product) refreshBasket([product]);
  }, [product, refreshBasket]);

  if (resource.status === 'error' && resource.code === 401) {
    return <Navigate replace to={loginDestination(productLink(id))} />;
  }

  return (
    <div className="shell detail-shell">
      <Link className="detail-back" to="/shop"><ArrowLeft size={18} aria-hidden="true" />Back to shop</Link>
      {resource.status === 'loading' && (
        <div className="detail-grid" role="status" aria-label="Loading product details">
          <div className="detail-photo skeleton" aria-hidden="true" />
          <div className="detail-content placeholder-copy" aria-hidden="true"><span className="skeleton" /><span className="skeleton" /><span className="skeleton" /></div>
        </div>
      )}
      {resource.status === 'error' && (
        <section className="detail-status">
          <h1>Product details</h1>
          {resource.code === 404 || resource.code === 400 ? <CatalogueMessage>This product is no longer available.</CatalogueMessage> :
            <CatalogueMessage retry={retry}>Product details couldn’t load.</CatalogueMessage>}
        </section>
      )}
      {product && <ProductInfo key={product.id} product={product} count={counts.get(product.id) ?? 0}
        add={(quantity) => adjustBasket(product, quantity)} />}
    </div>
  );
}
