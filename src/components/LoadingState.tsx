import { Leaf } from 'lucide-react';

type Layout = 'list' | 'overview' | 'detail' | 'product';

function PlaceholderLines() {
  return (
    <div className="loading-lines">
      <span className="skeleton" /><span className="skeleton" /><span className="skeleton" />
    </div>
  );
}

export function LoadingState({ label, layout = 'list', accessibleLabel }: {
  label: string;
  layout?: Layout;
  accessibleLabel?: string;
}) {
  return (
    <div className={'loading-state loading-' + layout} role="status" aria-label={accessibleLabel}>
      <p className="loading-label"><span className="loading-mark"><Leaf size={18} aria-hidden="true" /></span>{label}</p>
      <div className="loading-body" aria-hidden="true">
        {layout === 'overview' && <div className="loading-metrics">
          {Array.from({ length: 4 }, (_, index) => <span className="skeleton" key={index} />)}
        </div>}
        {layout === 'product' && <div className="loading-picture skeleton" />}
        <PlaceholderLines />
        {layout === 'detail' && <PlaceholderLines />}
      </div>
    </div>
  );
}
