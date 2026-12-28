
import { ImageIcon, Pencil, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { categoryName, imageAt, price } from '../lib/catalogue';
import { editProductPath, type InventoryProduct } from '../lib/inventory';
import { StockBadge } from './StockBadge';

export function InventoryTable({ items, categories, onDelete }: {
  items: InventoryProduct[];
  categories: Map<string, string>;
  onDelete: (item: InventoryProduct, invoker: HTMLButtonElement) => void;
}) {
  return (
    <div className="inventory-results">
      <table className="inventory-table" aria-label="Store products" role="table">
        <thead>
          <tr><th scope="col">Product</th><th scope="col">Category</th><th scope="col">Price</th><th scope="col">Stock</th><th scope="col">Visibility</th><th scope="col">Actions</th></tr>
        </thead>
        <tbody role="rowgroup">
          {items.map((item) => (
            <tr key={item.id} role="row">
              <td className="inventory-cell-product" role="cell">
                <div className="inventory-product">
                  <span className="inventory-photo">
                    {item.imageUrl ? <img src={imageAt(item.imageUrl, 112)} alt="" loading="lazy" onError={(event) => { event.currentTarget.hidden = true; }} /> : null}
                    <ImageIcon size={19} aria-hidden="true" />
                  </span>
                  <div><strong>{item.name}</strong><small>{item.unit}</small></div>
                </div>
              </td>
              <td role="cell"><span className="inventory-mobile-label" aria-hidden="true">Category</span>{categories.get(item.category) ?? categoryName(item.category)}</td>
              <td role="cell"><span className="inventory-mobile-label" aria-hidden="true">Price</span><span className="inventory-price">{price(item.price)}</span></td>
              <td role="cell"><span className="inventory-mobile-label" aria-hidden="true">Stock</span><div className="inventory-stock-value"><span>{item.stock}</span><StockBadge stock={item.stock} /></div></td>
              <td role="cell"><span className="inventory-mobile-label" aria-hidden="true">Visibility</span>{item.isActive ? 'Active' : 'Hidden'}{item.isFeatured && <small>Featured</small>}</td>
              <td className="inventory-cell-actions" role="cell">
                <div className="inventory-actions">
                  <Link className="manager-secondary" to={editProductPath(item.id)} aria-label={'Edit ' + item.name}><Pencil size={15} aria-hidden="true" /><span>Edit</span></Link>
                  <button className="manager-secondary inventory-delete" type="button" onClick={(event) => onDelete(item, event.currentTarget)} aria-label={'Delete ' + item.name}>
                    <Trash2 size={15} aria-hidden="true" /><span>Delete</span>
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
