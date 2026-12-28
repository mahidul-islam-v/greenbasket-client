import { ArrowRight, Clock3, ShieldCheck, ShoppingBag, Store } from 'lucide-react';
import { Link, Navigate, useOutletContext, useSearchParams } from 'react-router-dom';
import type { Account } from '../lib/auth-client';
import { managerReturnPath, storePath } from '../lib/inventory';

const panels = {
  customer: { title: 'Customer dashboard', icon: ShoppingBag, description: 'Your GreenBasket account is ready. Browse the market or pick up where you left off.' },
  manager: { title: 'Store Manager dashboard', icon: Store, description: 'Manage products, prices and stock for your assigned store.' },
  'manager-pending': { title: 'Store Manager dashboard', icon: Clock3, description: 'Your store access is pending. Store tools are available once your account is activated and assigned a store.' },
  admin: { title: 'Admin dashboard', icon: ShieldCheck, description: 'Your account has administrator access.' },
} as const;

export function Dashboard() {
  const account = useOutletContext<Account>();
  const [params] = useSearchParams();
  const target = managerReturnPath(params.get('returnTo'));
  if (target && account.dashboard === 'manager') return <Navigate replace to={target} />;
  const panel = panels[account.dashboard];
  const Icon = panel.icon;
  return (
    <div className="shell dashboard-shell">
      <section className="dashboard-intro">
        <span className="dashboard-icon"><Icon size={27} aria-hidden="true" /></span>
        <h1>{panel.title}</h1>
        <p>{panel.description}</p>
        {account.dashboard === 'manager' && <Link className="button dark-button" to={storePath}>Open My Store<ArrowRight size={18} aria-hidden="true" /></Link>}
        {account.dashboard === 'customer' && <div className="dashboard-customer-actions">
          <Link className="button dark-button" to="/shop">Shop the market<ArrowRight size={18} aria-hidden="true" /></Link>
          <Link className="button basket-secondary" to="/cart">View basket<ShoppingBag size={18} aria-hidden="true" /></Link>
        </div>}
      </section>
      <section className="dashboard-details" id="details" aria-labelledby="details-title">
        <h2 id="details-title">Your account</h2>
        <dl>
          <div><dt>Name</dt><dd>{account.user.name}</dd></div>
          <div><dt>Email address</dt><dd>{account.user.email}</dd></div>
          {account.storeId && <div><dt>Assigned store</dt><dd>{account.storeId}</dd></div>}
        </dl>
      </section>
    </div>
  );
}
