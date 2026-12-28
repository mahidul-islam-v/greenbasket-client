import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { price } from '../lib/catalogue';
import { formatOrderDate, fulfillmentLabels, paymentLabels, type OrderRow } from '../lib/dashboard';
import { orderPath, type FulfillmentStatus, type StatusEvent } from '../lib/orders';

export function OrderTimeline({ events = [], status }: { events?: StatusEvent[]; status: FulfillmentStatus }) {
  if (!events.length) return <p>{fulfillmentLabels[status]}</p>;
  return <ol className="order-timeline">
    {events.map(({ at, status }, index) => <li key={at + ':' + index}
      aria-current={index === events.length - 1 ? 'step' : undefined}>
      <strong>{fulfillmentLabels[status]}</strong><time dateTime={at}>{formatOrderDate(at, 'time')}</time>
    </li>)}
  </ol>;
}

export function OrderList({ orders, orderHref = orderPath, showStore = true }: {
  orders: OrderRow[]; orderHref?: (id: string) => string; showStore?: boolean;
}) {
  return (
    <ul className="dashboard-order-list" data-layout={showStore ? undefined : 'manager'}>
      {orders.map((order) => (
        <li className="dashboard-order-row" key={order.id}>
          <div className="dashboard-order-reference">
            <Link to={orderHref(order.id)} aria-label={'View order ' + order.orderNumber}>
              {order.orderNumber}<ArrowUpRight size={16} aria-hidden="true" />
            </Link>
            {showStore && <span>{order.storeName}</span>}
          </div>
          <div className="dashboard-order-date">
            <span>Placed</span>
            <time dateTime={order.createdAt}>{formatOrderDate(order.createdAt)}</time>
          </div>
          <div className="dashboard-order-payment">
            <span>{order.paymentMethod === 'cod' ? 'Cash on delivery' : 'Online payment'}</span>
            <strong>{paymentLabels[order.paymentStatus]}</strong>
          </div>
          <div className="dashboard-order-status">
            <span className="dashboard-order-badge" data-order-state={order.fulfillmentStatus}>
              {fulfillmentLabels[order.fulfillmentStatus]}
            </span>
          </div>
          <div className="dashboard-order-total"><span>Total</span><strong>{price(order.totalPoisha / 100)}</strong></div>
        </li>
      ))}
    </ul>
  );
}
