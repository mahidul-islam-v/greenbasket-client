
import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { ProductForm } from '../../components/ProductForm';
import { inventoryRequest, jsonBody, storePath, type ManagerStore } from '../../lib/inventory';

export function AddProduct() {
  const store = useOutletContext<ManagerStore>();
  const navigate = useNavigate();

  return (
    <section className="manager-page">
      <Link className="manager-back" to={storePath}><ArrowLeft size={18} aria-hidden="true" />My Store</Link>
      <h1>Add product</h1>
      {store.categories.length ? (
        <ProductForm {...store} save={async (payload, signal) => {
          await inventoryRequest('/products', { method: 'POST', ...jsonBody(payload), signal });
          if (!signal.aborted) navigate(storePath, { replace: true, state: { notice: payload.name + ' was added.' } });
        }} />
      ) : <p className="manager-state" role="status">No product categories are available yet.</p>}
    </section>
  );
}
