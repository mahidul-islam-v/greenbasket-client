
import { stockState } from '../lib/inventory';

const labels = { in: 'In stock', low: 'Low stock', out: 'Out of stock' };

export function StockBadge({ stock }: { stock: number }) {
  const state = stockState(stock);
  return <span className="manager-stock" data-stock={state}>{labels[state]}</span>;
}
