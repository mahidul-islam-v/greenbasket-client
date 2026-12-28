import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { price, productLink, productPrice, type Product } from '../lib/catalogue';
import { CartPhoto } from './OrderSummary';

export function AssistantProducts({ products, onVisit }: { products: Product[]; onVisit?: () => void }) {
  if (!products.length) return null;
  return (
    <ul className="assistant-products" aria-label="Catalogue products">
      {products.map((product) => (
        <li key={product.id}>
          <article className="assistant-product">
            <CartPhoto key={product.imageUrl} imageUrl={product.imageUrl} name="" />
            <div className="assistant-product-info">
              <h3>{product.name}</h3>
              <p className="assistant-product-meta">{product.storeName} <span aria-hidden="true">·</span> {product.unit}</p>
              <p className="assistant-product-price">
                <strong>{product.salePrice !== null && <span className="sr-only">Sale price </span>}{price(productPrice(product))}</strong>
                {product.salePrice !== null && <del><span className="sr-only">Regular price </span>{price(product.price)}</del>}
              </p>
              <p className="assistant-product-stock">{product.stock <= 6 ? 'Only ' + product.stock + ' left' : 'In stock'}</p>
              <Link className="assistant-product-link" to={productLink(product.id)} onClick={onVisit}>
                View details<span className="sr-only"> for {product.name}</span>
                <ArrowUpRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </article>
        </li>
      ))}
    </ul>
  );
}
