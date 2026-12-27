import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Leaf, Menu, ShoppingBag, X } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';

export function Brand({ onClick }: { onClick?: () => void }) {
  return (
    <Link to="/" className="brand" aria-label="GreenBasket home" onClick={onClick}>
      <span className="brand-mark"><Leaf size={21} strokeWidth={2.15} aria-hidden="true" /></span>
      <span>GreenBasket<span className="brand-period">.</span></span>
    </Link>
  );
}

export function Navbar({ count, openBasket }: { count: number; openBasket: () => void }) {
  const { pathname, hash } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const firstLink = useRef<HTMLAnchorElement>(null);
  const menuToggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (menuOpen) firstLink.current?.focus();
  }, [menuOpen]);

  function handleMenuEscape(event: KeyboardEvent) {
    if (!menuOpen || event.key !== 'Escape') return;
    event.preventDefault();
    setMenuOpen(false);
    menuToggle.current?.focus();
  }
  const closeMenu = () => setMenuOpen(false);
  const atHome = pathname === '/' && !hash;
  const atShop = pathname === '/' && hash === '#shop';

  return (
    <header className="site-header">
      <div className="market-strip">
        <Leaf size={13} aria-hidden="true" />
        <span>Fresh picks for everyday tables</span>
      </div>
      <div className="nav-wrap shell">
        <Brand onClick={closeMenu} />
        <nav
          id="market-navigation"
          className={`nav-links${menuOpen ? ' is-open' : ''}`}
          aria-label="Main"
          onKeyDown={handleMenuEscape}
        >
          <div className="nav-primary">
            <Link ref={firstLink} to="/" aria-current={atHome ? 'page' : undefined} onClick={closeMenu}>Home</Link>
            <Link to="/#shop" aria-current={atShop ? 'location' : undefined} onClick={closeMenu}>Shop</Link>
          </div>
          <div className="nav-account">
            <Link to="/login" aria-current={pathname === '/login' ? 'page' : undefined} onClick={closeMenu}>Log in</Link>
            <Link className="register-link" to="/register" aria-current={pathname === '/register' ? 'page' : undefined} onClick={closeMenu}>Register</Link>
          </div>
        </nav>
        <div className="nav-actions">
          <button className="basket-toggle" type="button" onClick={() => { closeMenu(); openBasket(); }} aria-label={`Basket, ${count} ${count === 1 ? 'item' : 'items'}`} aria-haspopup="dialog">
            <ShoppingBag size={19} strokeWidth={1.8} aria-hidden="true" />
            <span className="basket-count" aria-hidden="true">{count}</span>
          </button>
          <button ref={menuToggle} className="menu-toggle" type="button" onKeyDown={handleMenuEscape} aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} aria-controls="market-navigation" onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
          </button>
        </div>
      </div>
    </header>
  );
}
