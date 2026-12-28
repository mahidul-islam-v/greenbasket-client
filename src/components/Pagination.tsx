import type { MouseEvent } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { shopParams, type ShopQuery } from '../lib/shop';

export function Pagination({ query, totalPages, onNavigate }: { query: ShopQuery; totalPages: number; onNavigate?: () => void }) {
  if (totalPages < 2) return null;
  const page = query.page;
  const pages = totalPages <= 5 ? Array.from({ length: totalPages }, (_, index) => index + 1) :
    [...new Set([1, Math.max(2, page - 1), page, Math.min(page + 1, totalPages - 1), totalPages])]
    .filter((number) => number >= 1 && number <= totalPages)
    .sort((a, b) => a - b);
  const pageLink = (number: number) => {
    const params = shopParams({ ...query, page: number });
    return params.size ? '/shop?' + params : '/shop';
  };
  function focusResults(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button === 0 && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) onNavigate?.();
  }
  return (
    <nav className="shop-pagination" aria-label="Product pages">
      {page > 1 && <Link to={pageLink(page - 1)} rel="prev" onClick={focusResults} aria-label="Previous page"><ChevronLeft size={19} aria-hidden="true" /></Link>}
      <ol>
        {pages.map((number, index) => (
          <li key={number}>
            {index > 0 && number - pages[index - 1] > 1 && <span className="shop-page-gap" aria-hidden="true">…</span>}
            {number === page ? <span className="shop-page-current" aria-current="page" aria-label={'Page ' + number}>{number}</span> :
              <Link to={pageLink(number)} onClick={focusResults} aria-label={'Page ' + number}>{number}</Link>}
          </li>
        ))}
      </ol>
      {page < totalPages && <Link to={pageLink(page + 1)} rel="next" onClick={focusResults} aria-label="Next page"><ChevronRight size={19} aria-hidden="true" /></Link>}
    </nav>
  );
}
