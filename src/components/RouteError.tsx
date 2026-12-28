import { ArrowRight, Leaf, RefreshCw, ShoppingBasket } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { isRouteErrorResponse, Link, useLocation, useRouteError } from 'react-router-dom';

class PageChunkError extends Error {}

export async function loadPage<Module>(chunk: Promise<Module>) {
  try {
    return await chunk;
  } catch {
    throw new PageChunkError('Page module could not load.');
  }
}

type PageState = 'missing' | 'chunk' | 'error';

export function RouteStatus({ state, standalone = false }: { state: PageState; standalone?: boolean }) {
  const { key, pathname } = useLocation();
  const heading = useRef<HTMLHeadingElement>(null);
  const missing = state === 'missing';
  const checkingOut = /^\/(?:checkout(?:\/|$)|orders\/)/i.test(pathname);
  const Container = standalone ? 'main' : 'div';

  useEffect(() => { heading.current?.focus({ preventScroll: !standalone }); }, [key, standalone]);

  return (
    <Container className={standalone ? 'shell route-status-shell route-status-standalone' : 'shell route-status-shell'}>
      <section className={'route-status route-status-' + state} aria-labelledby="route-status-title">
        <div className="route-status-copy">
          {standalone && <p className="route-status-brand"><Leaf size={18} aria-hidden="true" />GreenBasket</p>}
          <h1 id="route-status-title" ref={heading} tabIndex={-1}>{missing ? 'Page not found' : 'This page couldn’t load'}</h1>
          <p>{missing ? 'The address may have changed. You can still find fresh picks in the market.' :
            checkingOut ? 'Check My orders to see the latest status before going back to checkout.' :
            state === 'chunk' ? 'Part of GreenBasket didn’t load. Reload the page to get the latest version.' :
              'Something interrupted this page. You can reload it or go back to the market.'}</p>
          <div className="route-status-actions">
            {missing ? <Link className="button dark-button" to="/">Back to the market<ArrowRight size={18} aria-hidden="true" /></Link> :
              checkingOut ? <Link className="button dark-button" to="/dashboard/orders">My orders<ArrowRight size={18} aria-hidden="true" /></Link> :
                <button className="button dark-button" type="button" onClick={() => window.location.reload()}>
                  Reload page<RefreshCw size={17} aria-hidden="true" />
                </button>}
            <Link className="button basket-secondary" to={missing ? '/shop' : '/'}>{missing ? 'Browse the shop' : 'Back to the market'}</Link>
          </div>
        </div>
        <div className="route-status-art" aria-hidden="true">
          {missing && <span>404</span>}
          {missing ? <ShoppingBasket strokeWidth={1.35} /> : <Leaf strokeWidth={1.4} />}
        </div>
      </section>
    </Container>
  );
}

export function MissingPage() {
  return <RouteStatus state="missing" />;
}

export function RouteError() {
  const error: unknown = useRouteError();
  const state = isRouteErrorResponse(error) && error.status === 404 ? 'missing' : error instanceof PageChunkError ? 'chunk' : 'error';
  return <RouteStatus state={state} standalone />;
}
