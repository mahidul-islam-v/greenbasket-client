import { Link } from 'react-router-dom';
import { Brand } from './Navbar';

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="shell footer-content">
        <div>
          <Brand />
          <p>Your everyday fresh market.</p>
        </div>
        <nav aria-label="Footer">
          <Link to="/#shop">Shop</Link>
          <Link to="/login">Log in</Link>
          <Link to="/register">Register</Link>
        </nav>
        <small>© {new Date().getFullYear()} GreenBasket</small>
      </div>
    </footer>
  );
}
