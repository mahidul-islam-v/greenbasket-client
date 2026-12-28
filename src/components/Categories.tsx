import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { imageAt, shopLink, type Category } from '../lib/catalogue';
import { MarketImage } from './ProductCard';
import { CatalogueMessage } from './ProductSkeleton';

type Props = { items: Category[]; status: 'loading' | 'ready' | 'error'; selected: string | null; retry: () => void };

export function Categories({ items, status, selected, retry }: Props) {
  return (
    <section className="market-categories" id="categories" tabIndex={-1} aria-labelledby="category-heading">
      <div className="catalog-heading">
        <h2 id="category-heading">Shop by category<span>.</span></h2>
        <Link className="section-link" to={shopLink()}>Browse all <ArrowUpRight size={17} aria-hidden="true" /></Link>
      </div>
      {status === 'loading' && (
        <div className="category-grid" role="status" aria-label="Loading categories">
          {Array.from({ length: 6 }, (_, index) => <div className="category-tile skeleton" key={index} aria-hidden="true" />)}
        </div>
      )}
      {status === 'error' && <CatalogueMessage retry={retry}>Categories couldn’t load.</CatalogueMessage>}
      {status === 'ready' && !items.length && <CatalogueMessage>No categories are available right now.</CatalogueMessage>}
      {items.length > 0 && (
        <ul className="category-grid" role="list">
          {items.map((category) => (
            <li key={category.slug}>
              <Link className={`category-tile category-${category.slug}`} to={shopLink(category.slug)} aria-current={selected === category.slug ? 'true' : undefined}>
                <span className="category-image">
                  <MarketImage src={imageAt(category.imageUrl, 560)} alt="" loading="lazy" decoding="async" />
                </span>
                <span className="category-tile-label">{category.name}</span>
                <span className="category-arrow"><ArrowUpRight size={20} aria-hidden="true" /></span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
