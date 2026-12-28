import { useEffect, useRef, type FormEvent } from 'react';
import { ChevronRight, Search, ShoppingBasket } from 'lucide-react';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import type { BasketContext } from '../App';
import { Pagination } from '../components/Pagination';
import { ProductCard } from '../components/ProductCard';
import { CatalogueMessage, ProductSkeleton } from '../components/ProductSkeleton';
import { ShopFilters } from '../components/ShopFilters';
import { emptyFilters, readShopQuery, shopParams, shopSorts, useShop, type ShopQuery } from '../lib/shop';

export function Shop() {
  const [params, setParams] = useSearchParams();
  const query = readShopQuery(params);
  const { q, sort, page, ...filters } = query;
  const heading = useRef<HTMLHeadingElement>(null);
  const { counts, adjustBasket, refreshBasket } = useOutletContext<BasketContext>();
  const { resource, facets, retry } = useShop(query);
  const result = resource.status === 'ready' ? resource.data : undefined;
  const lastPage = result ? Math.max(result.totalPages, 1) : page;
  const pastEnd = page > lastPage;
  const current = shopParams({ ...query, page: lastPage }).toString();
  const filtered = Boolean(q) || Object.values(filters).some(Boolean);

  useEffect(() => {
    if (result) refreshBasket(result.items);
  }, [refreshBasket, result]);

  useEffect(() => {
    if (pastEnd) setParams(current, { replace: true });
  }, [current, pastEnd, setParams]);

  function update(changes: Partial<ShopQuery>) {
    const next = shopParams({ ...query, ...changes, page: 1 });
    if (next.toString() !== params.toString()) setParams(next);
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = String(new FormData(event.currentTarget).get('q')).trim();
    update({ q: input });
    heading.current?.focus({ preventScroll: true });
  }

  return (
    <div className="shell shop-shell">
      <nav className="shop-crumbs" aria-label="Breadcrumb">
        <Link to="/">Home</Link><ChevronRight size={15} aria-hidden="true" /><span aria-current="page">Shop</span>
      </nav>
      <header className="shop-heading">
        <div>
          <h1>Shop the market<span>.</span></h1>
          <p>Fresh finds from local stores.</p>
        </div>
        <form className="shop-search" role="search" aria-label="Find products" onSubmit={search}>
          <label htmlFor="shop-search" className="sr-only">Search products by name</label>
          <Search size={19} aria-hidden="true" />
          <input key={q} id="shop-search" type="search" name="q" maxLength={120} defaultValue={q} placeholder="Search products by name" />
          <button type="submit">Search</button>
        </form>
      </header>
      <div className="shop-layout">
        <ShopFilters filters={filters} facets={facets} apply={update} />
        <section className="shop-results" aria-labelledby="shop-results-title">
          <div className="shop-toolbar">
            <div className="shop-result-heading">
              <h2 ref={heading} tabIndex={-1} id="shop-results-title">{q ? 'Search results' : 'Products'}</h2>
              <p className="shop-result-count" aria-live="polite" aria-atomic="true">
                {result && !pastEnd && <>{result.total} {result.total === 1 ? 'product' : 'products'}{q ? ' for “' + q + '”' : ''}
                  {result.preview && <span className="shop-preview-label"> · Development preview</span>}</>}
              </p>
            </div>
            <label className="shop-sort">Sort by
              <select value={sort} onChange={(event) => update({ sort: event.target.value as ShopQuery['sort'] })}>
                {Object.entries(shopSorts).map(([id, label]) => <option value={id} key={id}>{label}</option>)}
              </select>
            </label>
          </div>
          {(resource.status === 'loading' || pastEnd) && <ProductSkeleton />}
          {resource.status === 'error' && <CatalogueMessage retry={retry}>Shop products couldn’t load.</CatalogueMessage>}
          {result && !pastEnd && (result.items.length ? (
            <>
              <div className="product-grid">
                {result.items.map((product) => (
                  <ProductCard key={product.id} product={product} selected={false} count={counts.get(product.id) ?? 0}
                    onAdd={() => adjustBasket(product, 1)} />
                ))}
              </div>
              <Pagination query={query} totalPages={result.totalPages} onNavigate={() => heading.current?.focus({ preventScroll: true })} />
            </>
          ) : (
            <div className="shop-empty">
              <ShoppingBasket size={32} aria-hidden="true" />
              <h3>{filtered ? 'No matching products' : 'The market is empty for now'}</h3>
              <p>{filtered ? 'Try another search or clear your filters.' : 'Check back for fresh stock.'}</p>
              {filtered && <button className="button dark-button" type="button" onClick={() => update({ ...emptyFilters, q: '' })}>Show all products</button>}
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
