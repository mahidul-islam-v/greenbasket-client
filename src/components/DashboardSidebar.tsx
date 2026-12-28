import { Banknote, LayoutDashboard, Menu, Package, PanelLeftClose, PanelLeftOpen, Plus, ShoppingBag,
  ShoppingCart, Store, UserRound, UserRoundCog, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type MouseEvent } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import type { Account } from '../lib/auth-client';
import { adminManagersPath, adminTransactionsPath } from '../lib/dashboard';
import { addProductPath, managerOrdersPath, storePath } from '../lib/inventory';

const overview = { path: '/dashboard', label: 'Overview', icon: LayoutDashboard };
const profile = { path: '/dashboard/profile', label: 'Profile', icon: UserRound };
const links = {
  customer: [overview, { path: '/dashboard/orders', label: 'My orders', icon: Package }, profile,
    { path: '/shop', label: 'Shop', icon: ShoppingBag }, { path: '/cart', label: 'Cart', icon: ShoppingCart }],
  manager: [overview, { path: managerOrdersPath, label: 'Manage Orders', icon: Package }, { path: storePath, label: 'My Store', icon: Store },
    { path: addProductPath, label: 'Add product', icon: Plus }, profile],
  'manager-pending': [overview, profile],
  admin: [overview, { path: adminManagersPath, label: 'Managers', icon: UserRoundCog },
    { path: adminTransactionsPath, label: 'Transactions', icon: Banknote }, profile],
};

const titles = {
  customer: 'Your account', manager: 'Store Manager', 'manager-pending': 'Store Manager', admin: 'Administrator',
};

export function DashboardSidebar({ collapsed, role, toggleCollapsed }: {
  collapsed: boolean;
  role: Account['dashboard'];
  toggleCollapsed: () => void;
}) {
  const { pathname } = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  const mobileToggle = useRef<HTMLButtonElement>(null);
  const desktopToggle = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const followingLink = useRef(false);
  const desktopId = useId();
  const drawerId = useId();
  const titleId = useId();
  const inProductEdit = pathname.startsWith(storePath + '/') && pathname.endsWith('/edit');
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;
  const label = role === 'manager' ? 'Manager dashboard' : titles[role] + ' navigation';

  useEffect(() => {
    const desktop = window.matchMedia('(width > 760px)');
    const closeOnDesktop = () => { if (desktop.matches) drawer.current?.close(); };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, []);

  useEffect(() => {
    if (!drawer.current?.open) return;
    followingLink.current = true;
    drawer.current.close();
  }, [pathname]);

  function follow(event: MouseEvent<HTMLAnchorElement>, path: string) {
    if (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    followingLink.current = path !== pathname;
    drawer.current?.close();
  }

  function afterClose() {
    setMobileOpen(false);
    if (!followingLink.current) {
      const trigger = mobileToggle.current?.getClientRects().length ? mobileToggle.current : desktopToggle.current;
      trigger?.focus({ preventScroll: true });
    }
    followingLink.current = false;
  }

  function navigation(mobile: boolean) {
    return (
      <nav id={mobile ? undefined : desktopId} className="manager-side-links" aria-label={label}>
        {links[role].map(({ path, label, icon: Icon }) => (
          <NavLink to={path} key={path} end={path !== managerOrdersPath && path !== adminTransactionsPath && (path !== storePath || !inProductEdit)}
            onClick={mobile ? (event) => follow(event, path) : undefined}
            aria-label={label} title={!mobile && collapsed ? label : undefined}>
            <Icon size={19} aria-hidden="true" /><span>{label}</span>
          </NavLink>
        ))}
      </nav>
    );
  }

  return (
    <aside className="manager-sidebar dashboard-sidebar" data-role={role}>
      <div className="manager-sidebar-heading">
        <span className="manager-sidebar-label">{titles[role]}</span>
        <button type="button" ref={desktopToggle} className="manager-side-toggle" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-controls={desktopId} aria-expanded={!collapsed} title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          onClick={toggleCollapsed}><ToggleIcon size={20} aria-hidden="true" /></button>
        <button type="button" ref={mobileToggle} className="manager-mobile-toggle dashboard-menu-trigger" aria-label="Open dashboard menu"
          aria-controls={drawerId} aria-expanded={mobileOpen} aria-haspopup="dialog" onClick={() => {
            drawer.current?.showModal();
            setMobileOpen(true);
            closeButton.current?.focus();
          }}>
          <Menu size={20} aria-hidden="true" />Menu
        </button>
      </div>
      {navigation(false)}
      <dialog id={drawerId} aria-labelledby={titleId} className="dashboard-drawer" ref={drawer}
        onClose={afterClose}
        onClick={(event) => { if (event.target === drawer.current) drawer.current?.close(); }}>
        <div className="dashboard-drawer-body">
          <div className="manager-sidebar-heading">
            <h2 id={titleId}>{titles[role]}</h2>
            <button type="button" className="manager-mobile-toggle" ref={closeButton} aria-label="Close dashboard menu"
              onClick={() => drawer.current?.close()}><X size={20} aria-hidden="true" /></button>
          </div>
          {navigation(true)}
        </div>
      </dialog>
    </aside>
  );
}
