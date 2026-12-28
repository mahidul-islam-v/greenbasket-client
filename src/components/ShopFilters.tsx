import { useEffect, useRef, useState, type FormEvent } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import { categoryName } from '../lib/catalogue';
import { emptyFilters, validShopAmount, type ShopFacets, type ShopFilters as Filters } from '../lib/shop';

type Props = {
  filters: Filters;
  facets: ShopFacets;
  apply: (filters: Filters) => void;
};

function choices(items: string[], selected: string) {
  return selected && !items.includes(selected) ? [selected, ...items] : items;
}

function FilterForm({ filters, facets, apply }: Props) {
  const [error, setError] = useState('');
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const minPrice = String(form.get('minPrice')).trim();
    const maxPrice = String(form.get('maxPrice')).trim();
    if (!validShopAmount(minPrice) || !validShopAmount(maxPrice)) {
      setError('Enter a price up to ৳1,000,000,000 with at most two decimal places.');
      return;
    }
    if (minPrice && maxPrice && Number(minPrice) > Number(maxPrice)) {
      setError('Minimum price must be less than or equal to maximum price.');
      return;
    }
    setError('');
    apply({
      category: String(form.get('category')), store: String(form.get('store')),
      availability: form.get('availability') as Filters['availability'], minPrice, maxPrice,
    });
  }
  return (
    <form className="shop-filter-form" onSubmit={submit}>
      <label>Category
        <select name="category" defaultValue={filters.category}>
          <option value="">All categories</option>
          {choices(facets.categories, filters.category).map((slug) => <option value={slug} key={slug}>{categoryName(slug)}</option>)}
        </select>
      </label>
      <label>Store
        <select name="store" defaultValue={filters.store}>
          <option value="">All stores</option>
          {choices(facets.stores, filters.store).map((store) => <option value={store} key={store}>{store}</option>)}
        </select>
      </label>
      <fieldset>
        <legend>Price range (৳)</legend>
        <div className="shop-price-inputs">
          <label>Min<input name="minPrice" aria-label="Minimum price" inputMode="decimal" maxLength={13} defaultValue={filters.minPrice} aria-invalid={Boolean(error)} /></label>
          <label>Max<input name="maxPrice" aria-label="Maximum price" inputMode="decimal" maxLength={13} defaultValue={filters.maxPrice} aria-invalid={Boolean(error)} /></label>
        </div>
        {error && <p role="alert" className="shop-field-error">{error}</p>}
      </fieldset>
      <label>Availability
        <select name="availability" defaultValue={filters.availability}>
          <option value="">Any availability</option>
          <option value="in">In stock</option>
          <option value="out">Out of stock</option>
        </select>
      </label>
      <button type="submit" className="button dark-button">Apply filters</button>
      <button type="button" className="shop-filter-reset" onClick={(event) => {
        event.currentTarget.form?.reset();
        setError('');
        apply(emptyFilters);
      }}>Clear filters</button>
    </form>
  );
}

export function ShopFilters({ filters, facets, apply }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [openCycle, setOpenCycle] = useState(0);
  const formKey = JSON.stringify(filters);
  const count = Object.values(filters).filter(Boolean).length - Number(Boolean(filters.minPrice && filters.maxPrice));

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 821px)');
    const closeOnDesktop = () => { if (desktop.matches) dialog.current?.close(); };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, []);

  function applyOnMobile(next: Filters) {
    dialog.current?.close();
    apply(next);
  }

  return (
    <>
      <aside className="shop-sidebar" aria-labelledby="sidebar-filter-title">
        <h2 id="sidebar-filter-title"><SlidersHorizontal size={19} aria-hidden="true" />Filters</h2>
        <FilterForm key={formKey} filters={filters} facets={facets} apply={apply} />
      </aside>
      <button ref={trigger} className="shop-filter-trigger" type="button" aria-haspopup="dialog" onClick={() => {
        setOpenCycle((cycle) => cycle + 1);
        dialog.current?.showModal();
      }}>
        <SlidersHorizontal size={18} aria-hidden="true" />Filters{count > 0 ? ' (' + count + ')' : ''}
      </button>
      <dialog ref={dialog} className="shop-filter-dialog" aria-labelledby="drawer-filter-title"
        onClose={() => { if (trigger.current?.getClientRects().length) trigger.current.focus(); }}
        onClick={(event) => { if (event.target === dialog.current) dialog.current?.close(); }}>
        <div className="shop-filter-panel">
          <header>
            <h2 id="drawer-filter-title">Filters</h2>
            <button type="button" className="cart-close" autoFocus aria-label="Close filters" onClick={() => dialog.current?.close()}>
              <X size={22} aria-hidden="true" />
            </button>
          </header>
          <FilterForm key={formKey + openCycle} filters={filters} facets={facets} apply={applyOnMobile} />
        </div>
      </dialog>
    </>
  );
}
