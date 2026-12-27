import { Leaf, ShieldCheck, Truck, Wallet } from 'lucide-react';

const benefits = [
  { title: 'Freshness first', text: 'Crisp produce and grocery staples from market stores.', Icon: Leaf },
  { title: 'Everyday value', text: 'Fair prices and a little extra room in your grocery budget.', Icon: Wallet },
  { title: 'Fast delivery', text: 'Get the market to your door when you need it.', Icon: Truck },
  { title: 'Secure payment', text: 'Protected payments for your grocery order.', Icon: ShieldCheck },
];

export function Benefits() {
  return (
    <section className="market-benefits" id="benefits" tabIndex={-1} aria-labelledby="benefits-heading">
      <div className="catalog-heading"><h2 id="benefits-heading">Why GreenBasket<span>?</span></h2></div>
      <ul className="benefits-grid" role="list">
        {benefits.map(({ title, text, Icon }) => (
          <li key={title} className="benefit-card">
            <span className="benefit-art"><Icon size={42} strokeWidth={1.45} aria-hidden="true" /></span>
            <h3>{title}</h3>
            <p>{text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
