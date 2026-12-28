import { ArrowUpRight, Check, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { categoryName, imageAt, price, productLink, productPrice, savingsPercent, type Product } from '../lib/catalogue';

export function ProductCard({ product, category, count, selected, onAdd }: {
  product: Product; category?: string; count: number; selected: boolean; onAdd: () => void;
}) {
  const canAdd = count < product.stock;
  const percent = savingsPercent(product);
  const stock = product.stock === 0 ? 'Out of stock' :
    product.stock <= 6 ? `Only ${product.stock} in stock` : 'In stock';
  return (
    <article className={`product-card${selected ? ' is-selected' : ''}`}>
      <div className={`product-photo product-category-${product.category}`}>
        <img src={imageAt(product.imageUrl, 640)} srcSet={`${imageAt(product.imageUrl, 360)} 360w, ${imageAt(product.imageUrl, 640)} 640w`}
          sizes="(max-width: 850px) 50vw, 25vw" alt="" loading="lazy" />
        {product.salePrice !== null && <span className="discount-badge">{percent ? `${percent}% off` : 'On sale'}</span>}
      </div>
      <div className="product-info">
        <p className="product-unit">{category ?? categoryName(product.category)} <span aria-hidden="true">·</span> {product.unit}</p>
        <h3>{product.name}</h3>
        <p className="product-store">{product.storeName}</p>
        <p className={`product-stock${product.stock ? '' : ' out-of-stock'}`}>{stock}</p>
        <div className="product-bottom">
          <p className="product-price">
            {product.salePrice !== null && <del><span className="sr-only">Regular price </span>{price(product.price)}</del>}
            <strong>{product.salePrice !== null && <span className="sr-only">Sale price </span>}{price(productPrice(product))}</strong>
          </p>
          <button className={`product-add${count ? ' is-added' : ''}`} type="button"
            aria-label={`Add to cart: ${product.name}${count ? `, ${count} in basket` : ''}`} onClick={onAdd} disabled={!canAdd}>
            {count ? <Check size={16} strokeWidth={2.5} aria-hidden="true" /> : <Plus size={17} strokeWidth={2.4} aria-hidden="true" />}
            <span>{count && !canAdd ? 'In basket' : 'Add to Cart'}</span>
            {count > 0 && <span className="product-count" aria-hidden="true">{count}</span>}
          </button>
        </div>
        <Link className="product-details-link" to={productLink(product.id)}>
          View Details<span className="sr-only"> for {product.name}</span><ArrowUpRight size={15} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
