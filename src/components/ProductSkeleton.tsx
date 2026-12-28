import { RotateCw } from 'lucide-react';
import type { ReactNode } from 'react';

export function ProductSkeleton({ offers = false }: { offers?: boolean }) {
  return (
    <div className={offers ? 'offers-grid' : 'product-grid'} role="status" aria-label={offers ? 'Loading offers' : 'Loading products'}>
      {Array.from({ length: offers ? 2 : 4 }, (_, index) => (
        <div className={offers ? 'offer-card skeleton' : 'product-card product-placeholder'} key={index} aria-hidden="true">
          {!offers && <>
            <div className="product-photo skeleton" />
            <div className="placeholder-copy">
              <span className="skeleton" /><span className="skeleton" /><span className="skeleton" />
              <span className="skeleton" /><span className="skeleton" />
            </div>
          </>}
        </div>
      ))}
    </div>
  );
}

export function CatalogueMessage({ children, retry, action }: { children: ReactNode; retry?: () => void; action?: ReactNode }) {
  return (
    <div className="catalogue-message">
      <p role="status">{children}</p>
      {retry && <button className="button dark-button" type="button" onClick={retry}><RotateCw size={16} aria-hidden="true" />Try again</button>}
      {action}
    </div>
  );
}
