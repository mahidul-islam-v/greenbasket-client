import { ArrowLeft, ArrowRight, CircleAlert, CircleCheck, Clock3, Store, XCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { LoadingState } from '../components/LoadingState';
import { OrderTimeline } from '../components/OrderList';
import { OrderSummary } from '../components/OrderSummary';
import type { CustomerContext } from '../components/ProtectedRoute';
import { loginDestination } from '../lib/auth-client';
import { checkoutPath } from '../lib/cart';
import { customerHistoryPath, paymentLabels } from '../lib/dashboard';
import { cancelOrder, clearFinishedOrder, OrderError, orderPath, readOrder, readPayment, simulatePayment, startPayment,
  supersedesReleasedCheckout, type DemoOutcome, type FulfillmentStatus, type Order, type Payment } from '../lib/orders';

const deliveryUpdates: Partial<Record<FulfillmentStatus, { title: string; message: string }>> = {
  confirmed: { title: 'Order accepted', message: 'The store accepted your order.' },
  processing: { title: 'Order being prepared', message: 'The store is preparing your groceries.' },
  'ready-for-delivery': { title: 'Order ready for delivery', message: 'Your groceries are packed and ready to go.' },
  'out-for-delivery': { title: 'Order out for delivery', message: 'Your groceries are on their way.' },
  delivered: { title: 'Order delivered', message: 'Your groceries have been delivered.' },
};

const demoControls: { outcome: DemoOutcome; label: string }[] = [
  { outcome: 'success', label: 'Simulate success' },
  { outcome: 'failure', label: 'Simulate failure' },
  { outcome: 'cancel', label: 'Simulate cancellation' },
];

function isSimulated(order: Order, payment?: Payment) {
  return order.simulatedPayment === true || payment?.simulatedPayment === true;
}

export function orderResultContent(order: Order, payment?: Payment) {
  if (supersedesReleasedCheckout(order, order.storeId)) return {
    kind: 'cancelled', title: 'Order cancelled',
    message: 'The stock hold was released and delivery was cancelled. The payment remains under review.',
  };
  if (order.paymentMethod === 'cod' && order.fulfillmentStatus === 'cancelled') return {
    kind: 'cancelled', title: 'Order cancelled', message: 'The store will not deliver this order.',
  };
  const status = payment?.status ?? order.paymentStatus;
  const fulfillment = order.fulfillmentStatus === 'sent' ? 'out-for-delivery' : order.fulfillmentStatus;
  const delivery = deliveryUpdates[fulfillment];
  if (isSimulated(order, payment)) {
    switch (status) {
      case 'paid':
        return { kind: 'success', title: delivery?.title ?? 'Demo payment succeeded',
          message: 'The simulator confirmed this test order. No money was charged or delivery dispatched.' };
      case 'failed':
        return { kind: 'failed', title: 'Demo payment failed',
          message: 'The simulator declined this payment and released the stock hold. You can try a new checkout.' };
      case 'cancelled':
        return { kind: 'cancelled', title: 'Demo payment cancelled',
          message: 'The stock hold was released. You can start a new checkout from your basket.' };
      case 'expired':
        return { kind: 'cancelled', title: 'Demo payment expired',
          message: 'The stock hold expired. Review your basket to try again.' };
      case 'review':
        return { kind: 'review', title: 'Demo payment under review', message: 'Check the current payment status.' };
      default:
        return { kind: 'pending', title: 'Demo payment pending', message: payment?.canContinue
          ? 'Choose an outcome below. No money will be charged.'
          : 'Check your payment status to see whether the simulator is available.' };
    }
  }
  if (delivery && status === 'review') {
    return { kind: 'review', title: delivery.title, message: delivery.message + ' Payment is under review.' };
  }
  if (delivery && (order.paymentMethod === 'cod' || status === 'paid')) {
    const paymentMessage = order.paymentMethod === 'cod' && fulfillment === 'delivered' && status === 'paid' ?
      ' Payment collected.' : '';
    return { kind: 'success', title: delivery.title, message: delivery.message + paymentMessage };
  }
  if (order.paymentMethod === 'cod') return {
    kind: 'success', title: 'Order placed', message: 'Pay when your groceries arrive.',
  };
  switch (status) {
    case 'paid':
      return { kind: 'success', title: 'Payment confirmed', message: 'Your order is confirmed and will be prepared for delivery.' };
    case 'failed':
      return { kind: 'failed', title: 'Payment failed', message: 'You can review your basket and try again.' };
    case 'cancelled':
      return { kind: 'cancelled', title: 'Payment cancelled', message: 'You can review your basket and start a new checkout.' };
    case 'expired':
      return { kind: 'cancelled', title: 'Payment session expired', message: 'The stock hold expired. Review your basket to try again.' };
    case 'review':
      return { kind: 'review', title: 'Payment under review', message: 'Your order is on hold while we check the payment.' };
    default:
      return { kind: 'pending', title: 'Payment pending', message: payment?.canContinue
        ? 'Continue to SSLCommerz to pay for your order.'
        : 'We’re checking your payment status. This page will update when we have a result.' };
  }
}

function OrderResultPage({ id, account, basket }: CustomerContext & { id: string }) {
  const customerId = account.user.id;
  const [order, setOrder] = useState<Order>();
  const [payment, setPayment] = useState<Payment>();
  const [error, setError] = useState<Error>();
  const [attempt, setAttempt] = useState(0);
  const [checking, setChecking] = useState(true);
  const [starting, setStarting] = useState(false);
  const [cancelDialog, setCancelDialog] = useState<HTMLButtonElement>();
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string>();
  const [cancelNotice, setCancelNotice] = useState<string>();
  const [demoError, setDemoError] = useState<string>();
  const action = useRef<AbortController | undefined>(undefined);
  const heading = useRef<HTMLHeadingElement>(null);
  const initialFocus = useRef(false);
  const focusDemoResult = useRef(false);
  const basketRefreshed = useRef(false);
  const releasedHold = order && supersedesReleasedCheckout(order, order.storeId);
  const settled = order && (releasedHold || order.paymentMethod === 'cod' ||
    ['paid', 'failed', 'cancelled', 'expired'].includes(payment?.status ?? order.paymentStatus));
  const successful = order && (order.paymentMethod === 'cod' ? order.fulfillmentStatus !== 'cancelled'
    : (payment?.status ?? order.paymentStatus) === 'paid');
  const simulated = Boolean(order && isSimulated(order, payment));

  useEffect(() => () => action.current?.abort(), []);
  useEffect(() => {
    if (!order || initialFocus.current) return;
    initialFocus.current = true;
    heading.current?.focus();
  }, [order]);
  useEffect(() => {
    if (cancelNotice) heading.current?.focus();
  }, [cancelNotice]);
  useEffect(() => {
    if (focusDemoResult.current && !checking && (settled || demoError)) {
      focusDemoResult.current = false;
      heading.current?.focus();
    }
  }, [checking, demoError, settled]);
  useEffect(() => {
    if (order && settled) clearFinishedOrder(customerId, order.storeId, order.id, id);
    if ((successful || releasedHold || (simulated && settled)) && !basketRefreshed.current) {
      basketRefreshed.current = true;
      basket.retry();
    }
  }, [basket, customerId, id, order, releasedHold, settled, simulated, successful]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function checkPayment(current: Order) {
      try {
        const next = await readPayment(customerId, current, signal);
        if (signal.aborted) return;
        setPayment(next);
        setError(undefined);
        const paymentState = next.status === 'pending' ? 'unpaid' : next.status === 'expired' ? 'cancelled' : next.status;
        let updated = current;
        if (current.paymentStatus !== paymentState ||
            (next.status === 'review' && next.canRetry && !current.paymentHoldReleased)) {
          updated = await readOrder(customerId, current.id, signal).catch(() => current);
          if (!signal.aborted) setOrder(updated);
        }
        if (!signal.aborted && (next.status === 'pending' || (next.status === 'review' && !next.needsReview))) {
          timer = setTimeout(() => void checkPayment(updated), 8000);
        }
      } catch (failure) {
        if (!signal.aborted) setError(failure instanceof Error ? failure : new Error('Payment status is temporarily unavailable.'));
      } finally {
        if (!signal.aborted) setChecking(false);
      }
    }

    async function load() {
      try {
        const current = await readOrder(customerId, id, signal);
        if (signal.aborted) return;
        setOrder(current);
        setError(undefined);
        if (current.paymentId) await checkPayment(current);
      } catch (failure) {
        if (!signal.aborted) setError(failure instanceof Error ? failure : new Error('The order couldn’t load. Try again.'));
      } finally {
        if (!signal.aborted) setChecking(false);
      }
    }

    void load();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [attempt, customerId, id]);

  function checkAgain() {
    setChecking(true);
    setError(undefined);
    setAttempt((value) => value + 1);
  }

  async function continuePayment() {
    if (!order || simulated || releasedHold || !payment?.canContinue || action.current) return;
    const controller = new AbortController();
    action.current = controller;
    setStarting(true);
    setError(undefined);
    let leaving = false;
    try {
      const next = await startPayment(customerId, order, controller.signal);
      if (controller.signal.aborted) return;
      if (next.url) {
        window.location.assign(next.url);
        leaving = true;
        return;
      }
      setPayment(next.payment);
      checkAgain();
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure instanceof Error ? failure : new Error('We couldn’t open SSLCommerz. Try again.'));
    } finally {
      if (!leaving) {
        action.current = undefined;
        if (!controller.signal.aborted) setStarting(false);
      }
    }
  }

  async function chooseDemoOutcome(outcome: DemoOutcome) {
    if (order?.simulatedPayment !== true || payment?.simulatedPayment !== true ||
        !payment.canContinue || checking || action.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    action.current = controller;
    setStarting(true);
    setDemoError(undefined);
    focusDemoResult.current = true;
    try {
      await simulatePayment(customerId, order, outcome, signal);
    } catch (failure) {
      if (!signal.aborted) setDemoError(failure instanceof OrderError ? failure.message :
        'The simulator couldn’t confirm the result. Check your payment status.');
    } finally {
      action.current = undefined;
      if (!signal.aborted) {
        setStarting(false);
        checkAgain();
      }
    }
  }

  async function confirmCancellation() {
    if (!order?.canCancel || action.current) return;
    const controller = new AbortController();
    action.current = controller;
    setCancelling(true);
    setCancelError(undefined);
    setCancelNotice(undefined);
    try {
      const cancelled = await cancelOrder(customerId, order.id, controller.signal);
      if (!controller.signal.aborted) {
        setOrder(cancelled);
        setCancelDialog(undefined);
        setCancelNotice('This order has been cancelled.');
        basket.retry();
      }
    } catch (failure) {
      if (controller.signal.aborted) return;
      if (failure instanceof OrderError && failure.code === 'ORDER_NOT_CANCELLABLE') {
        setCancelDialog(undefined);
        setCancelNotice(failure.message);
        checkAgain();
      } else {
        setCancelError(failure instanceof Error ? failure.message : 'We couldn’t cancel your order. Try again.');
      }
    } finally {
      if (!controller.signal.aborted) {
        action.current = undefined;
        setCancelling(false);
      }
    }
  }

  const status = error instanceof OrderError ? error.status : undefined;
  const canRetry = releasedHold || (payment?.canRetry ?? (order?.paymentStatus === 'cancelled' || order?.paymentStatus === 'failed'));
  const errorMessage = status === 404 && order ? 'Payment status is temporarily unavailable.' : error?.message;

  if (!order) return (
    <div className="shell basket-shell">
      <header className="basket-heading"><h1>Order status</h1></header>
      {error ? <div className="basket-feedback">
        <p role="alert">{errorMessage}</p>
        {status === 401 ? <Link className="button basket-secondary" to={loginDestination(orderPath(id))}>Log in</Link> :
          status === 404 ? <Link className="button basket-secondary" to="/cart">Back to basket</Link> :
            <button type="button" className="button basket-secondary" onClick={checkAgain}>Try again</button>}
      </div> : <LoadingState label="Loading order…" layout="detail" />}
    </div>
  );

  const { kind, title, message } = orderResultContent(order, payment);
  const canRefresh = kind === 'success' && order.fulfillmentStatus !== 'delivered';
  const Icon = kind === 'success' ? CircleCheck : kind === 'pending' ? Clock3 : CircleAlert;
  return (
    <div className="shell basket-shell">
      <Link className="detail-back" to={customerHistoryPath}><ArrowLeft size={18} aria-hidden="true" />My orders</Link>
      <header className="basket-heading order-result-heading">
        <span className={'order-result-icon order-result-' + kind}><Icon size={28} aria-hidden="true" /></span>
        <h1 tabIndex={-1} ref={heading}>{title}</h1>
        <p role="status">{message}</p>
      </header>
      {error && <p className="basket-feedback" role="alert">{errorMessage}</p>}
      {demoError && <p className="basket-feedback" role="alert">{demoError}</p>}
      {cancelNotice && order.fulfillmentStatus !== 'cancelled' && <p className="basket-feedback" role="alert">{cancelNotice}</p>}
      <div className="checkout-layout">
        <section className="checkout-card checkout-review order-result-details" aria-labelledby="order-result-reference">
          <div>
            <h2 id="order-result-reference">Order {order.orderNumber}</h2>
            <p><Store size={17} aria-hidden="true" />{order.storeName}</p>
            <p>{order.paymentMethod === 'cod' ? 'Cash on delivery' : simulated ? 'Simulated payment' : 'Online payment'} · {order.paymentMethod === 'cod' &&
              order.fulfillmentStatus === 'cancelled' ? 'No payment collected' : paymentLabels[order.paymentStatus]}</p>
          </div>
          <div>
            <h3>Deliver to</h3>
            <p>{order.delivery.name}<br />{order.delivery.address}
              {order.delivery.city && <><br />{order.delivery.city} {order.delivery.postcode}</>}</p>
            <p>{order.delivery.phone}</p>
          </div>
          <div>
            <h3>Order timeline</h3>
            <OrderTimeline events={order.statusHistory} status={order.fulfillmentStatus} />
          </div>
          <div className="order-result-actions">
            {status === 401 && <Link className="button dark-button" to={loginDestination(orderPath(order.id))}>Log in</Link>}
            {!simulated && !releasedHold && payment?.canContinue && <button type="button" className="button dark-button"
              disabled={starting || checking} onClick={() => void continuePayment()}>
              {starting ? 'Opening SSLCommerz…' : 'Continue to payment'}
            </button>}
            {order.simulatedPayment === true && payment?.simulatedPayment === true && payment.canContinue && !releasedHold &&
              <fieldset className="order-demo-controls" disabled={starting || checking} aria-busy={starting}>
                <legend>Payment simulator</legend>
                <div className="order-result-actions">
                  {demoControls.map(({ outcome, label }) => <button key={outcome} type="button"
                    className={'button ' + (outcome === 'success' ? 'dark-button' : 'basket-secondary')}
                    onClick={() => void chooseDemoOutcome(outcome)}>{label}</button>)}
                </div>
                {starting && <p role="status">Saving demo result…</p>}
              </fieldset>}
            {order.canCancel && <button className="manager-danger" type="button"
              onClick={(event) => {
                setCancelError(undefined);
                setCancelDialog(event.currentTarget);
              }}>Cancel order</button>}
            {canRefresh && !error && <button type="button" className="button basket-secondary" disabled={checking}
              onClick={checkAgain}>{checking ? 'Refreshing order…' : 'Refresh order'}</button>}
            {canRetry && <Link className="button dark-button" to={checkoutPath(order.storeId)}>
              {releasedHold ? 'Review basket and start a new checkout' : 'Review basket and retry'}
            </Link>}
            {(error || kind === 'pending' || kind === 'review') && status !== 401 &&
              <button type="button" className="button basket-secondary" disabled={starting || checking} onClick={() => {
                setDemoError(undefined);
                checkAgain();
              }}>
                {checking ? 'Checking payment…' : 'Check payment status'}
              </button>}
            <Link className={'button ' + (kind === 'success' ? 'dark-button' : 'basket-secondary')} to="/shop">
              Continue shopping<ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
        </section>
        <OrderSummary summary={order} showLines title="Order summary" />
      </div>
      {cancelDialog && <ConfirmDialog title="Cancel this order?" pending={cancelling} error={cancelError}
        invoker={cancelDialog} fallbackFocus={() => heading.current} onCancel={() => setCancelDialog(undefined)}
        onConfirm={() => void confirmCancellation()} icon={XCircle} cancelLabel="Keep order"
        confirmLabel="Cancel order" pendingLabel="Cancelling…" pendingStatus="Cancelling order…">
        We’ll tell the store this order is cancelled. You can place a new order from the market.
      </ConfirmDialog>}
    </div>
  );
}

export function OrderResult() {
  const context = useOutletContext<CustomerContext>();
  const id = useParams().id ?? '';
  return <OrderResultPage key={context.account.user.id + ':' + id} {...context} id={id} />;
}
