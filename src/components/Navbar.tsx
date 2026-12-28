import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { ChevronDown, LayoutDashboard, Leaf, LogOut, Menu, ShoppingBag, UserRound, X } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { authClient } from '../lib/auth-client';

export function Brand({ onClick }: { onClick?: () => void }) {
  return (
    <Link to="/" className="brand" aria-label="GreenBasket home" onClick={onClick}>
      <span className="brand-mark"><Leaf size={21} strokeWidth={2.15} aria-hidden="true" /></span>
      <span>GreenBasket<span className="brand-period">.</span></span>
    </Link>
  );
}

function ProfileMenu({ user, closeNavigation, onSignOut }: {
  user: { name: string; email: string; image?: string | null };
  closeNavigation: () => void;
  onSignOut: () => void;
}) {
  const details = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);
  const [brokenImage, setBrokenImage] = useState(false);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  function close() {
    if (details.current) details.current.open = false;
  }

  useEffect(() => {
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Node && !details.current?.contains(event.target)) close();
    }
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, []);

  async function logout() {
    setBusy(true);
    try {
      const result = await authClient.signOut();
      if (result.error) throw new Error('Sign out failed');
      close();
      closeNavigation();
      onSignOut();
      toast.success('You’re logged out.');
      navigate('/', { replace: true });
    } catch {
      toast.error('We couldn’t log you out. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="profile-menu" ref={details} onKeyDown={(event) => {
      if (event.key !== 'Escape' || !details.current?.open) return;
      event.stopPropagation();
      close();
      trigger.current?.focus();
    }}>
      <summary ref={trigger} className="profile-trigger" aria-label="Account menu" onClick={closeNavigation}>
        <span className="profile-avatar">
          {user.image && !brokenImage ? <img src={user.image} alt="" referrerPolicy="no-referrer" onError={() => setBrokenImage(true)} /> : <UserRound size={18} aria-hidden="true" />}
        </span>
        <span className="profile-name">{user.name}</span>
        <ChevronDown size={15} aria-hidden="true" />
      </summary>
      <div className="profile-panel">
        <div className="profile-identity"><strong>{user.name}</strong><span>{user.email}</span></div>
        <Link to="/dashboard" onClick={() => { close(); closeNavigation(); }}><LayoutDashboard size={17} aria-hidden="true" />Dashboard</Link>
        <Link to="/dashboard/profile" onClick={() => { close(); closeNavigation(); }}><UserRound size={17} aria-hidden="true" />Profile</Link>
        <button type="button" onClick={() => void logout()} disabled={busy}><LogOut size={17} aria-hidden="true" />{busy ? 'Logging out…' : 'Log out'}</button>
      </div>
    </details>
  );
}

export function Navbar({ count, openBasket, onSignOut }: { count: number; openBasket: () => void; onSignOut: () => void }) {
  const { pathname, hash, key } = useLocation();
  const { data: session } = authClient.useSession();
  const [menuOpen, setMenuOpen] = useState(false);
  const firstLink = useRef<HTMLAnchorElement>(null);
  const menuToggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (menuOpen) firstLink.current?.focus();
  }, [menuOpen]);

  useEffect(() => { setMenuOpen(false); }, [key]);

  useEffect(() => {
    const desktop = window.matchMedia('(width > 760px)');
    const closeOnDesktop = () => { if (desktop.matches) setMenuOpen(false); };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, []);

  function handleMenuEscape(event: KeyboardEvent) {
    if (!menuOpen || event.key !== 'Escape') return;
    event.preventDefault();
    setMenuOpen(false);
    menuToggle.current?.focus();
  }

  const closeMenu = () => setMenuOpen(false);
  const atHome = pathname === '/' && !hash;
  const atShop = pathname === '/shop';
  const atOffers = pathname === '/' && hash === '#offers';

  return (
    <header className="site-header">
      <div className="market-strip">
        <Leaf size={13} aria-hidden="true" />
        <span>Fresh picks for everyday tables</span>
      </div>
      <div className={`nav-wrap shell${session ? ' is-signed-in' : ''}`} onBlur={(event) => {
        if (menuOpen && !event.currentTarget.contains(event.relatedTarget)) setMenuOpen(false);
      }}>
        <Brand onClick={closeMenu} />
        <nav
          id="market-navigation"
          className={`nav-links${menuOpen ? ' is-open' : ''}`}
          aria-label="Main"
          onKeyDown={handleMenuEscape}
        >
          <div className="nav-primary">
            <Link ref={firstLink} to="/" aria-current={atHome ? 'page' : undefined} onClick={closeMenu}>Home</Link>
            <Link to="/shop" aria-current={atShop ? 'page' : undefined} onClick={closeMenu}>Shop</Link>
            <Link to="/#offers" aria-current={atOffers ? 'location' : undefined} onClick={closeMenu}>Offers</Link>
            {session && <Link to="/dashboard" aria-current={pathname === '/dashboard' ? 'page' : undefined} onClick={closeMenu}>Dashboard</Link>}
          </div>
          {!session && <div className="nav-account">
            <Link to="/login" aria-current={pathname === '/login' ? 'page' : undefined} onClick={closeMenu}>Log in</Link>
            <Link className="register-link" to="/register" aria-current={pathname === '/register' ? 'page' : undefined} onClick={closeMenu}>Register</Link>
          </div>}
        </nav>
        <div className="nav-actions">
          {session && <ProfileMenu key={`${session.user.id}:${session.user.image}`} user={session.user} closeNavigation={closeMenu} onSignOut={onSignOut} />}
          <button className="basket-toggle" type="button" onClick={() => { closeMenu(); openBasket(); }} aria-label={`Basket, ${count} ${count === 1 ? 'item' : 'items'}`} aria-haspopup="dialog">
            <ShoppingBag size={19} strokeWidth={1.8} aria-hidden="true" />
            <span className="basket-count" key={count} data-has-items={count > 0 || undefined} aria-hidden="true">{count}</span>
          </button>
          <button ref={menuToggle} className="menu-toggle" type="button" onKeyDown={handleMenuEscape} aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} aria-controls="market-navigation" onClick={() => setMenuOpen((open) => !open)}>
            {menuOpen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
          </button>
        </div>
      </div>
    </header>
  );
}
