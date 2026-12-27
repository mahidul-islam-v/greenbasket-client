import { House, Search, ShoppingBasket } from 'lucide-react';

const steps = [
  { title: 'Find your favorites', text: 'Browse the departments or start with the featured picks.', Icon: Search },
  { title: 'Fill your basket', text: 'Add what you need and adjust quantities as you go.', Icon: ShoppingBasket },
  { title: 'Bring it home', text: 'Choose a delivery option when you place your order.', Icon: House },
];

export function HowItWorks() {
  return (
    <section className="market-steps" id="how-it-works" tabIndex={-1} aria-labelledby="steps-heading">
      <div className="catalog-heading">
        <h2 id="steps-heading">How it works<span>.</span></h2>
      </div>
      <ol className="steps-grid" role="list">
        {steps.map(({ title, text, Icon }, index) => (
          <li key={title} className="step-card">
            <div className="step-art"><Icon size={32} strokeWidth={1.6} aria-hidden="true" /><span aria-hidden="true">{index + 1}</span></div>
            <h3>{title}</h3>
            <p>{text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
