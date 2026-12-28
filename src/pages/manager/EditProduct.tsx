
import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { InventoryFeedback } from '../../components/DashboardLayout';
import { ProductForm } from '../../components/ProductForm';
import { inventoryRequest, jsonBody, storePath, useInventory, type InventoryProduct, type ManagerStore } from '../../lib/inventory';

export function EditProduct() {
  const store = useOutletContext<ManagerStore>();
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const path = '/products/' + encodeURIComponent(id);
  const { resource, refresh } = useInventory<{ product: InventoryProduct }>(path);

  return (
    <section className="manager-page">
      <Link className="manager-back" to={storePath}><ArrowLeft size={18} aria-hidden="true" />My Store</Link>
      <h1>Edit product</h1>
      {resource.state === 'loading' && <p className="manager-state" role="status">Loading product…</p>}
      {resource.state === 'error' && <InventoryFeedback error={resource.error} retry={refresh} />}
      {resource.state === 'ready' && (
        <ProductForm {...store} key={resource.data.product.id} product={resource.data.product} reload={refresh} save={async (payload, signal) => {
          const { product } = await inventoryRequest<{ product: InventoryProduct }>(path, { method: 'PATCH', ...jsonBody(payload), signal });
          if (!signal.aborted) navigate(storePath, { replace: true, state: { notice: product.name + ' was updated.' } });
        }} />
      )}
    </section>
  );
}
