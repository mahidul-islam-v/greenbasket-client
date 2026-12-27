import { ArrowUpRight, Leaf } from 'lucide-react';
import { Link } from 'react-router-dom';
import { authClient } from '../lib/auth-client';

export function Footer() {
  const { data: session } = authClient.useSession();
  const share = new URL('https://x.com/intent/post');
  share.searchParams.set('text', 'GreenBasket · Your everyday fresh market');
  if (typeof window !== 'undefined') share.searchParams.set('url', window.location.origin);

  return (
    <footer className="site-footer">
      <div className="shell footer-content">
        <div className="footer-upper">
          <div className="footer-intro">
            <span className="footer-mark"><Leaf size={28} strokeWidth={1.8} aria-hidden="true" /></span>
            <p>Your everyday fresh market.</p>
          </div>
          <nav aria-label="Footer" className="footer-links">
            <Link to="/#categories">Categories</Link>
            <Link to="/#shop">Shop the market</Link>
            <Link to="/#offers">Special offers</Link>
            <Link to="/#how-it-works">How it works</Link>
            {session ? <Link to="/dashboard">Dashboard</Link> : <><Link to="/login">Log in</Link><Link to="/register">Register</Link></>}
          </nav>
        </div>
        <Link className="footer-brand" to="/" aria-label="GreenBasket home">GreenBasket<span>.</span></Link>
        <div className="footer-lower">
          <small>© {new Date().getFullYear()} GreenBasket</small>
          <a className="footer-social" href={share.href} target="_blank" rel="noopener noreferrer" aria-label="Share GreenBasket on X (opens in a new tab)">
            <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d="M18.9 2H22l-6.8 7.77L23.2 22H17l-4.86-7.38L5.68 22H2.56l7.26-8.3L2.13 2h6.36l4.4 6.73L18.9 2Zm-1.1 18h1.72L7.55 3.9H5.7L17.8 20Z" /></svg>
            <span>Share</span><ArrowUpRight size={14} aria-hidden="true" />
          </a>
        </div>
      </div>
    </footer>
  );
}
