
import { LayoutDashboard, Menu, PanelLeftClose, PanelLeftOpen, Plus, Store, X } from 'lucide-react';
import { NavLink, useLocation } from 'react-router-dom';
import { addProductPath, storePath } from '../lib/inventory';

const links = [
  { path: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { path: storePath, label: 'My Store', icon: Store },
  { path: addProductPath, label: 'Add product', icon: Plus },
];

type SidebarProps = {
  collapsed: boolean;
  mobileOpen: boolean;
  toggleCollapsed: () => void;
  toggleMobile: () => void;
  closeMobile: () => void;
};

export function DashboardSidebar({ collapsed, mobileOpen, toggleCollapsed, toggleMobile, closeMobile }: SidebarProps) {
  const { pathname } = useLocation();
  const inProductEdit = pathname.startsWith(storePath + '/') && pathname.endsWith('/edit');
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;
  const MobileIcon = mobileOpen ? X : Menu;
  return (
    <aside className="manager-sidebar">
      <div className="manager-sidebar-heading">
        <span className="manager-sidebar-label">Store Manager</span>
        <button type="button" className="manager-side-toggle" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-controls="manager-navigation" aria-expanded={!collapsed} title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          onClick={toggleCollapsed}><ToggleIcon size={20} aria-hidden="true" /></button>
        <button type="button" className="manager-mobile-toggle" aria-label={mobileOpen ? 'Close dashboard menu' : 'Open dashboard menu'}
          aria-controls="manager-navigation" aria-expanded={mobileOpen} onClick={toggleMobile}>
          <MobileIcon size={20} aria-hidden="true" />
        </button>
      </div>
      <nav id="manager-navigation" className="manager-side-links" aria-label="Manager dashboard" data-open={mobileOpen}>
        {links.map(({ path, label, icon: Icon }) => (
          <NavLink to={path} key={path} end={path !== storePath || !inProductEdit} onClick={closeMobile}
            aria-label={label} title={collapsed ? label : undefined}>
            <Icon size={19} aria-hidden="true" /><span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
