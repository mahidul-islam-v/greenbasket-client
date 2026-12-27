import { Plus } from 'lucide-react';

export const categories = ['All', 'Vegetables', 'Fruit', 'Bakery'] as const;
export type Category = typeof categories[number];
export type Product = {
  id: string;
  name: string;
  category: Exclude<Category, 'All'>;
  unit: string;
  amount: number;
  photo: string;
  color: string;
  position: string;
};

export const products = [
  { id: 'avocado', name: 'Hass Avocados', category: 'Fruit', unit: '2 pieces', amount: 320, photo: '1519162808019-7de1683fa2ad', color: 'avocado', position: '50% 51%' },
  { id: 'strawberries', name: 'Sweet Strawberries', category: 'Fruit', unit: '250 g', amount: 290, photo: '1770361516513-a3f08e2caa1e', color: 'berries', position: 'center' },
  { id: 'broccoli', name: 'Fresh Broccoli', category: 'Vegetables', unit: '1 head', amount: 150, photo: '1770351927282-41f6c54f1ac6', color: 'broccoli', position: 'center' },
  { id: 'sourdough', name: 'Country Sourdough', category: 'Bakery', unit: '1 loaf', amount: 320, photo: '1767065888377-e5ffb4e39645', color: 'bread', position: '50% 47%' },
] satisfies Product[];

export function productsInCategory(category: Category) {
  return category === 'All' ? products : products.filter((product) => product.category === category);
}

const taka = new Intl.NumberFormat('en-BD', { maximumFractionDigits: 2 });
export const price = (amount: number) => `৳${taka.format(amount)}`;

export function productPhoto(product: Product, width = 640) {
  return `https://images.unsplash.com/photo-${product.photo}?auto=format&fit=crop&w=${width}&q=78`;
}

export function ProductCard({ product, count, onAdd }: { product: Product; count: number; onAdd: () => void }) {
  return (
    <article className="product-card">
      <div className={`product-photo product-photo-${product.color}`}>
        <img src={productPhoto(product)} srcSet={`${productPhoto(product, 380)} 380w, ${productPhoto(product)} 640w`} sizes="(max-width: 540px) 50vw, (max-width: 850px) 50vw, 25vw" alt="" style={{ objectPosition: product.position }} loading="lazy" />
      </div>
      <div className="product-info">
        <p className="product-unit">{product.category}<span aria-hidden="true">·</span>{product.unit}</p>
        <h3>{product.name}</h3>
        <p className="product-price">{price(product.amount)}</p>
        <button className={`product-add${count ? ' is-added' : ''}`} type="button" aria-label={`Add ${product.name} to basket${count ? `, ${count} in basket` : ''}`} onClick={onAdd}>
          {count > 0 && <span aria-hidden="true">{count}</span>}<Plus size={20} strokeWidth={2.3} aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}
