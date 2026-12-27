import { useState } from 'react';
import { Apple, Leaf, ShoppingBasket, Wheat } from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import type { BasketContext } from '../App';
import { Hero } from '../components/Hero';
import { categories, ProductCard, productsInCategory, type Category } from '../components/ProductCard';

export function Home() {
  const [category, setCategory] = useState<Category>('All');
  const { basket, adjustBasket } = useOutletContext<BasketContext>();
  const visibleProducts = productsInCategory(category);

  return (
    <div className="shell home">
      <Hero />
      <div className="market-benefits" aria-label="Market selection">
        <div className="benefit"><span className="benefit-icon garden"><Leaf size={21} aria-hidden="true" /></span><span>Seasonal produce</span></div>
        <div className="benefit"><span className="benefit-icon orchard"><Apple size={21} aria-hidden="true" /></span><span>Fruit at its peak</span></div>
        <div className="benefit"><span className="benefit-icon bakery"><Wheat size={21} aria-hidden="true" /></span><span>Bakery favorites</span></div>
      </div>
      <section className="market-products" id="shop" tabIndex={-1} aria-labelledby="shop-heading">
        <div className="catalog-heading">
          <div>
            <p className="eyebrow catalog-eyebrow"><ShoppingBasket size={16} aria-hidden="true" />The GreenBasket edit</p>
            <h2 id="shop-heading">Market picks<span>.</span></h2>
            <p className="catalog-intro">A few good things to put on the table.</p>
          </div>
          <div className="category-filter" aria-label="Filter products" role="group">
            {categories.map((item) => (
              <button key={item} type="button" aria-pressed={category === item} onClick={() => setCategory(item)}>{item}</button>
            ))}
          </div>
        </div>
        <p className="sr-only" aria-live="polite">{visibleProducts.length} {visibleProducts.length === 1 ? 'product' : 'products'} shown</p>
        <div className="product-grid">
          {visibleProducts.map((product) => (
            <ProductCard key={product.id} product={product} count={basket[product.id] ?? 0} onAdd={() => adjustBasket(product.id, 1)} />
          ))}
        </div>
      </section>
    </div>
  );
}
