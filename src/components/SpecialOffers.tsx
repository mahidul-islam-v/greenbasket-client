import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { imageAt, price, productLink, productPrice, savingsPercent, shopLink, type Product } from '../lib/catalogue';
import { MarketImage } from './ProductCard';
import { CatalogueMessage, ProductSkeleton } from './ProductSkeleton';

export function SpecialOffers({ items, status, retry }: { items: Product[]; status: 'loading' | 'ready' | 'error'; retry: () => void }) {
  return (
    <section className="market-offers" id="offers" tabIndex={-1} aria-labelledby="offers-heading">
      <div className="catalog-heading">
        <h2 id="offers-heading">Special offers<span>.</span></h2>
      </div>
      {status === 'loading' && <ProductSkeleton offers />}
      {status === 'error' && <CatalogueMessage retry={retry}>Special offers couldn’t load.</CatalogueMessage>}
      {status === 'ready' && !items.length && (
        <CatalogueMessage action={<Link className="button dark-button" to={shopLink()}>Browse the shop</Link>}>
          There are no active offers right now.
        </CatalogueMessage>
      )}
      {items.length > 0 && (
        <div className="offers-grid">
          {items.map((product) => {
            const percent = savingsPercent(product);
            return (
              <article className="offer-card" key={product.id}>
                <div className="offer-image">
                  <MarketImage src={imageAt(product.imageUrl, 800)} alt="" loading="lazy" decoding="async" />
                </div>
                <div className="offer-content">
                  <div className="offer-discount">{percent ? `${percent}% off` : `Save ${price(product.price - productPrice(product))}`}</div>
                  <h3>{product.name}</h3>
                  <p>{product.unit} <span aria-hidden="true">·</span> {product.storeName}</p>
                  <p className="offer-prices">
                    <strong><span className="sr-only">Sale price </span>{price(productPrice(product))}</strong>
                    <del><span className="sr-only">Regular price </span>{price(product.price)}</del>
                  </p>
                  <Link className="button dark-button" to={productLink(product.id)} aria-label={'Shop now: ' + product.name}>
                    Shop Now<ArrowUpRight size={17} aria-hidden="true" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
