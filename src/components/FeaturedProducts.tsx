import { Link } from 'react-router-dom';
import { shopLink, type Product } from '../lib/catalogue';
import { ProductCard } from './ProductCard';
import { CatalogueMessage, ProductSkeleton } from './ProductSkeleton';

type LoadStatus = 'loading' | 'ready' | 'error';

export function FeaturedProducts({ items, status, category, selected, counts, categoryLabels, onAdd, retry, relatedOffers }: {
  items: Product[];
  status: LoadStatus;
  category?: string;
  selected: string | null;
  counts: ReadonlyMap<string, number>;
  categoryLabels: Map<string, string>;
  onAdd: (product: Product) => void;
  retry: () => void;
  relatedOffers?: { status: LoadStatus; retry: () => void };
}) {
  const complete = status === 'ready' && (!relatedOffers || relatedOffers.status === 'ready');
  const loading = status === 'loading' || relatedOffers?.status === 'loading';
  return (
    <section className="market-products" id="shop" tabIndex={-1} aria-labelledby="shop-heading">
      <div className="catalog-heading">
        <div>
          <h2 id="shop-heading">{category ?? 'Featured products'}<span>.</span></h2>
          {complete && <p className="catalog-intro">{category ? `${items.length} ${items.length === 1 ? 'product' : 'products'}` : 'A few good things to put on the table.'}</p>}
        </div>
        {category && <Link className="section-link" to="/#shop">Clear category <span aria-hidden="true">×</span></Link>}
      </div>
      {status === 'error' && <CatalogueMessage retry={retry}>Featured products couldn’t load.</CatalogueMessage>}
      {relatedOffers?.status === 'error' && <CatalogueMessage retry={relatedOffers.retry}>Offers for these results couldn’t load.</CatalogueMessage>}
      {loading && items.length === 0 && <ProductSkeleton />}
      {complete && !items.length && (
        <CatalogueMessage action={<Link className="button dark-button" to={shopLink()}>Browse the shop</Link>}>
          {category ? 'There are no featured products or offers to show in this category.' : 'No featured products are available right now.'}
        </CatalogueMessage>
      )}
      {items.length > 0 && (
        <div className="product-grid">
          {items.map((product) => (
            <ProductCard key={product.id} product={product} category={categoryLabels.get(product.category)} count={counts.get(product.id) ?? 0}
              selected={selected === product.id} onAdd={() => onAdd(product)} />
          ))}
        </div>
      )}
    </section>
  );
}
