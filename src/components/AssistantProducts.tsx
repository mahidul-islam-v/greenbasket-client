import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { price, productLink, productPrice, type Product } from '../lib/catalogue';

export function AssistantProducts({ products, onVisit }: { products: Product[]; onVisit?: () => void }) {
  if (!products.length) return null;
  return (
    <ul className="assistant-products" aria-label="Catalogue products">
      {products.map((product) => (
        <li key={product.id}>
          <Link to={productLink(product.id)} onClick={onVisit}>
            <span><strong>{product.name}</strong> · {product.unit} · {price(productPrice(product))}</span>
            <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
