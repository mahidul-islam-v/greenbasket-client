
import { useEffect, useRef, useState } from 'react';
import { Boxes, CircleCheck, CircleOff, PackageSearch, Plus, Search, TriangleAlert } from 'lucide-react';
import { Link, useLocation, useOutletContext } from 'react-router-dom';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { InventoryFeedback } from '../../components/DashboardLayout';
import { InventoryTable } from '../../components/InventoryTable';
import { LoadingState } from '../../components/LoadingState';
import { addProductPath, InventoryError, inventoryRequest, useInventory, type InventoryList, type InventoryProduct, type ManagerStore, type StockFilter } from '../../lib/inventory';

const metrics = [
  { key: 'total', label: 'Total products', icon: Boxes },
  { key: 'active', label: 'Active listings', icon: CircleCheck },
  { key: 'lowStock', label: 'Low stock', icon: TriangleAlert, detail: '1–5 units' },
  { key: 'outOfStock', label: 'Out of stock', icon: CircleOff, detail: '0 units' },
] as const;

export function MyStore() {
  const { store, categories } = useOutletContext<ManagerStore>();
  const location = useLocation();
  const [search, setSearch] = useState('');
  const [submittedSearch, setSubmittedSearch] = useState('');
  const [category, setCategory] = useState('');
  const [stock, setStock] = useState<StockFilter>('');
  const [target, setTarget] = useState<{ product: InventoryProduct; invoker: HTMLButtonElement }>();
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [notice, setNotice] = useState(() => typeof location.state?.notice === 'string' ? location.state.notice : '');
  const action = useRef<AbortController | null>(null);
  const resultsTitle = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const timeout = window.setTimeout(() => setSubmittedSearch(search.trim()), 220);
    return () => window.clearTimeout(timeout);
  }, [search]);
  useEffect(() => () => action.current?.abort(), []);

  const params = new URLSearchParams();
  if (submittedSearch) params.set('q', submittedSearch);
  if (category) params.set('category', category);
  if (stock) params.set('stock', stock);
  const { resource, refresh } = useInventory<InventoryList>('/products' + (params.size ? '?' + params : ''));
  const inventory = resource.state === 'ready' ? resource.data : undefined;
  const filtering = Boolean(search || category || stock);
  const categoryNames = new Map(categories.map(({ slug, name }) => [slug, name]));

  function clearFilters() {
    setSearch('');
    setSubmittedSearch('');
    setCategory('');
    setStock('');
  }

  function showDelete(product: InventoryProduct, invoker: HTMLButtonElement) {
    setDeleteError('');
    setTarget({ product, invoker });
  }

  async function removeProduct() {
    if (!target || action.current) return;
    const controller = new AbortController();
    action.current = controller;
    setDeleting(true);
    setDeleteError('');
    try {
      await inventoryRequest('/products/' + encodeURIComponent(target.product.id), { method: 'DELETE', signal: controller.signal });
      if (controller.signal.aborted) return;
      setNotice(target.product.name + ' was deleted.');
      setTarget(undefined);
      refresh();
      window.requestAnimationFrame(() => resultsTitle.current?.focus());
    } catch (failure) {
      if (controller.signal.aborted) return;
      if (failure instanceof InventoryError && failure.status === 404) {
        setNotice('This product is no longer available.');
        setTarget(undefined);
        refresh();
        window.requestAnimationFrame(() => resultsTitle.current?.focus());
      } else {
        setDeleteError(failure instanceof InventoryError ? failure.message : 'The product could not be deleted. Try again.');
      }
    } finally {
      if (action.current === controller) action.current = null;
      if (!controller.signal.aborted) setDeleting(false);
    }
  }

  return (
    <section className="manager-page">
      <div className="manager-page-heading">
        <div><p className="manager-store-name">{store.name}</p><h1>My Store</h1></div>
        <Link className="manager-primary" to={addProductPath}><Plus size={19} aria-hidden="true" />Add product</Link>
      </div>
      <dl className="manager-metrics" aria-label="Store inventory totals">
        {metrics.map(({ key, label, icon: Icon, ...metric }) => (
          <div key={key} className="manager-metric" data-metric={key}>
            <span className="manager-metric-icon"><Icon size={19} aria-hidden="true" /></span>
            <dt>{label}</dt>
            <dd>{inventory?.counts[key] ?? '—'}{'detail' in metric && <small>{metric.detail}</small>}</dd>
          </div>
        ))}
      </dl>
      <div className="manager-inventory-heading">
        <h2 ref={resultsTitle} tabIndex={-1}>Inventory</h2>
        {inventory && <p role="status">{inventory.items.length} {inventory.items.length === 1 ? 'product' : 'products'}</p>}
      </div>
      <form className="manager-filters" role="search" aria-label="Filter store inventory" onSubmit={(event) => {
        event.preventDefault();
        setSubmittedSearch(search.trim());
      }}>
        <label className="manager-filter-search">
          <span>Search products</span>
          <span className="manager-search-control"><Search size={17} aria-hidden="true" />
            <input type="search" placeholder="Search by name or description" value={search} maxLength={120} onChange={(event) => setSearch(event.target.value)} />
          </span>
        </label>
        <label><span>Category</span>
          <select value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="">All categories</option>
            {categories.map(({ slug, name }) => <option key={slug} value={slug}>{name}</option>)}
          </select>
        </label>
        <label><span>Stock</span>
          <select value={stock} onChange={(event) => setStock(event.target.value as StockFilter)}>
            <option value="">All stock levels</option>
            <option value="in">In stock (6+)</option>
            <option value="low">Low stock (1–5)</option>
            <option value="out">Out of stock</option>
          </select>
        </label>
      </form>
      {notice && <p className="manager-notice" role="status">{notice}</p>}
      {resource.state === 'loading' && <LoadingState label="Loading inventory…" />}
      {resource.state === 'error' && <InventoryFeedback error={resource.error} retry={refresh} />}
      {inventory && (inventory.items.length ? <InventoryTable items={inventory.items} categories={categoryNames} onDelete={showDelete} /> : (
        <div className="manager-state manager-empty">
          <PackageSearch size={32} strokeWidth={1.5} aria-hidden="true" />
          <h3>{filtering ? 'No matching products' : 'Your inventory is empty'}</h3>
          <p>{filtering ? 'Change the search, category, or stock filter.' : 'Add a product to put it in your store catalogue.'}</p>
          {filtering ? <button type="button" className="manager-secondary" onClick={clearFilters}>Clear filters</button> :
            <Link className="manager-primary" to={addProductPath}><Plus size={18} aria-hidden="true" />Add a product</Link>}
        </div>
      ))}
      {target && <ConfirmDialog title={'Delete ' + target.product.name + '?'} pending={deleting} error={deleteError}
        invoker={target.invoker} fallbackFocus={() => resultsTitle.current}
        onCancel={() => setTarget(undefined)} onConfirm={removeProduct}>
        Your product will be removed from the store and your inventory.
      </ConfirmDialog>}
    </section>
  );
}
