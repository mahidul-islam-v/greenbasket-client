import { ArrowLeft, ArrowRight, Store } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { DeliveryForm, PaymentChoices, paymentOption, validateDelivery,
  type Delivery, type DeliveryErrors, type PaymentChoice } from '../components/DeliveryForm';
import { LoadingState } from '../components/LoadingState';
import { OrderSummary } from '../components/OrderSummary';
import type { CustomerContext } from '../components/ProtectedRoute';
import { loginDestination } from '../lib/auth-client';
import { CartError, checkoutPath, parseCheckoutStore, requestQuote, type CheckoutQuote } from '../lib/cart';
import { checkCheckoutSubmission, clearPendingOrder, OrderError, orderPath, pendingOrderKey, savePendingOrder, startPayment,
  submitOrder, useDemoMode, type Order, type OrderInput } from '../lib/orders';
import { BasketFeedback } from './Cart';

type Review = { quote: CheckoutQuote; delivery: Delivery; payment: PaymentChoice };
const onlineUnavailable = () => new CartError(409, 'ONLINE_PAYMENT_UNAVAILABLE',
  'Online payment is unavailable for this order. Choose cash on delivery to continue.');

function StoreCheckout({ account, basket, storeId }: CustomerContext & { storeId: string }) {
  const navigate = useNavigate();
  const customerId = account.user.id;
  const demo = useDemoMode();
  const [delivery, setDelivery] = useState<Delivery>({
    name: account.user.name, phone: account.user.phone ?? '', address: account.user.address ?? '',
  });
  const [payment, setPayment] = useState<PaymentChoice>('cod');
  const [errors, setErrors] = useState<DeliveryErrors>({});
  const [failure, setFailure] = useState<CartError>();
  const [review, setReview] = useState<Review>();
  const [paymentQuote, setPaymentQuote] = useState<CheckoutQuote>();
  const [loading, setLoading] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [pending, setPending] = useState(() => pendingOrderKey(customerId, storeId));
  const submission = useRef<{ review: Review; key: string; input: OrderInput } | undefined>(undefined);
  const availabilityRequest = useRef<AbortController | undefined>(undefined);
  const inFlight = useRef<AbortController | undefined>(undefined);
  const form = useRef<HTMLFormElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const signedCart = basket.customerId === account.user.id;
  const cart = signedCart ? basket.cart : undefined;
  const group = cart?.groups.find((item) => item.storeId === storeId);
  const cartVersion = cart?.version;
  const quoteId = group?.quoteId;
  const canQuote = Boolean(group?.canCheckout && !basket.busy && !basket.error);
  const reviewed = review && quoteId === review.quote.quoteId && cartVersion === review.quote.cartVersion ? review : undefined;
  const canReview = canQuote && !loading && !placing;
  const onlinePaymentAvailable = paymentQuote?.onlinePaymentAvailable === true &&
    paymentQuote.cartVersion === cartVersion && paymentQuote.quoteId === quoteId;
  const canChoosePayment = payment === 'cod' || onlinePaymentAvailable;
  const activeOrder = failure instanceof OrderError ? failure.orderId : undefined;

  useEffect(() => () => inFlight.current?.abort(), []);
  useEffect(() => {
    if (!canQuote || cartVersion === undefined || !quoteId) return;
    const controller = new AbortController();
    availabilityRequest.current = controller;
    void requestQuote(customerId, storeId, cartVersion, quoteId, controller.signal).then((quote) => {
      if (!controller.signal.aborted) setPaymentQuote(quote);
    }, () => {
      if (!controller.signal.aborted) setPaymentQuote(undefined);
    });
    return () => controller.abort();
  }, [canQuote, cartVersion, customerId, quoteId, storeId]);
  useEffect(() => { if (reviewed) reviewHeading.current?.focus(); }, [reviewed]);

  function change(field: keyof Delivery, value: string) {
    setDelivery((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => ({ ...previous, [field]: undefined }));
  }

  async function makeReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canReview || !canChoosePayment || cartVersion === undefined || !quoteId || inFlight.current) return;
    const validated = validateDelivery(delivery, payment);
    setErrors(validated.errors);
    const first = Object.keys(validated.errors)[0];
    if (first) {
      const field = form.current?.elements.namedItem(first);
      if (field instanceof HTMLElement) field.focus();
      return;
    }
    if (payment === 'sslcommerz' && account.user.email.length > 50) {
      setFailure(new CartError(422, '', 'Online checkout requires an account email with 50 characters or fewer. You can choose cash on delivery.'));
      return;
    }
    setFailure(undefined);
    setLoading(true);
    availabilityRequest.current?.abort();
    const controller = new AbortController();
    inFlight.current = controller;
    try {
      const quote = await requestQuote(customerId, storeId, cartVersion, quoteId, controller.signal);
      if (controller.signal.aborted) return;
      setPaymentQuote(quote);
      if (payment === 'sslcommerz' && quote.onlinePaymentAvailable !== true) {
        setFailure(onlineUnavailable());
        return;
      }
      setReview({ quote, delivery: validated.delivery, payment });
    } catch (error) {
      if (controller.signal.aborted) return;
      const message = error instanceof CartError ? error : new CartError(503, '', 'The order review couldn’t load. Try again.');
      setFailure(message);
      if (message.status === 409 || message.status === 404 || message.status === 401 || message.status === 403) basket.retry();
    } finally {
      inFlight.current = undefined;
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  async function confirmOrder() {
    if (!reviewed || !canReview || inFlight.current) return;
    availabilityRequest.current?.abort();
    const controller = new AbortController();
    const { signal } = controller;
    inFlight.current = controller;
    setPlacing(true);
    setFailure(undefined);
    let order: Order | undefined;
    let key: string | undefined;
    let leaving = false;
    try {
      const checked = await checkCheckoutSubmission(customerId, reviewed.quote, pending, signal);
      if (signal.aborted) return;
      if (checked.state === 'recovered') {
        order = checked.order;
      } else {
        const { quote, releasedPrevious } = checked;
        setPaymentQuote(quote);
        if (pending && (releasedPrevious || submission.current?.review !== reviewed)) {
          clearPendingOrder(customerId, storeId, pending);
          setPending(undefined);
          submission.current = undefined;
        }
        if (checked.state === 'payment-changed') {
          if (reviewed.payment === 'sslcommerz' && quote.onlinePaymentAvailable !== true) {
            setReview(undefined);
            setFailure(onlineUnavailable());
          } else {
            setReview({ ...reviewed, quote });
            const message = quote.onlinePaymentAvailable === true
              ? 'Online payment is now available. Review and confirm your payment choice.'
              : 'Online payment is no longer available. Review and confirm your payment choice.';
            setFailure(new CartError(409, 'PAYMENT_AVAILABILITY_CHANGED', message));
          }
          return;
        }
        const previous = submission.current?.review === reviewed ? submission.current : undefined;
        key = previous?.key ?? crypto.randomUUID();
        const { cartVersion, quoteId, onlinePaymentAvailable } = quote;
        const input: OrderInput = previous?.input ?? {
          storeId, cartVersion, quoteId, onlinePaymentAvailable, delivery: reviewed.delivery, paymentMethod: reviewed.payment,
        };
        submission.current = { review: reviewed, key, input };
        savePendingOrder(customerId, storeId, key);
        setPending(key);
        order = await submitOrder(customerId, input, key, signal);
      }
      if (signal.aborted) return;
      const savedKey = key ?? pending;
      if (savedKey) savePendingOrder(customerId, storeId, savedKey, order.id);
      if (order.paymentMethod === 'sslcommerz' && order.paymentStatus === 'unpaid' && order.simulatedPayment !== true) {
        const { url } = await startPayment(customerId, order, signal);
        if (signal.aborted) return;
        if (url) {
          window.location.assign(url);
          leaving = true;
          return;
        }
      }
      leaving = true;
      void navigate(orderPath(order.id), { replace: true });
    } catch (error) {
      if (signal.aborted) return;
      if (order) {
        leaving = true;
        void navigate(orderPath(order.id), { replace: true });
        return;
      }
      const message = error instanceof CartError ? error : new CartError(503, '', 'We couldn’t confirm whether your order was placed. Try again or check its status.');
      setFailure(message);
      if (key && (message.status < 500 || message.code === 'ONLINE_PAYMENT_UNAVAILABLE')) {
        clearPendingOrder(customerId, storeId, key);
        setPending(undefined);
        submission.current = undefined;
      }
      if (message.code === 'ONLINE_PAYMENT_UNAVAILABLE') {
        setReview(undefined);
        setPaymentQuote({ ...reviewed.quote, onlinePaymentAvailable: false });
      } else if (message.code === 'PAYMENT_AVAILABILITY_CHANGED') {
        setReview(undefined);
        setPaymentQuote(undefined);
      }
      if ([401, 403, 404, 409].includes(message.status)) basket.retry();
    } finally {
      if (!leaving) {
        inFlight.current = undefined;
        if (!signal.aborted) setPlacing(false);
      }
    }
  }

  return (
    <div className="shell basket-shell">
      <Link className="detail-back" to="/cart"><ArrowLeft size={18} aria-hidden="true" />Back to basket</Link>
      <header className="basket-heading">
        <h1 ref={heading} tabIndex={-1}>Checkout</h1>
        {group && <p><Store size={18} aria-hidden="true" />{group.storeName}</p>}
        {demo && <p>Assignment demo. Use sample delivery details. No delivery will be dispatched.</p>}
      </header>
      {signedCart && <BasketFeedback basket={basket} returnTo={checkoutPath(storeId)} />}
      {failure && <div className="basket-feedback">
        <p role="alert">{failure.message}</p>
        {failure.status === 401 && <Link className="button basket-secondary" to={loginDestination(checkoutPath(storeId))}>Log in</Link>}
      </div>}
      {(activeOrder || (pending && !placing)) && <div className="basket-feedback basket-merge-notice">
        <p>Check the status of your previous checkout.</p>
        <Link className="button basket-secondary" to={orderPath(activeOrder ?? pending!)}>View order status</Link>
      </div>}
      {(!signedCart || (!cart && !basket.error)) && <LoadingState label="Loading your store basket…" layout="detail" />}
      {cart && !group && <div className="basket-feedback">
        <p role="alert">This store has no items in your basket.</p>
        <Link className="button basket-secondary" to="/cart">View basket</Link>
      </div>}
      {group && !group.canCheckout && <div className="basket-feedback">
        <p role="alert">Update the unavailable items in your basket to continue.</p>
        <Link className="button basket-secondary" to="/cart">Review basket</Link>
      </div>}
      {group && <div className="checkout-layout">
        {reviewed ? (
          <section className="checkout-card checkout-review" aria-busy={placing}>
            <h2 ref={reviewHeading} tabIndex={-1}>Review your order</h2>
            <div>
              <h3>Deliver to</h3>
              <p>{reviewed.delivery.name}<br />{reviewed.delivery.address}
                {reviewed.delivery.city && <><br />{reviewed.delivery.city} {reviewed.delivery.postcode}</>}</p>
              <p>{reviewed.delivery.phone}</p>
            </div>
            <div>
              <h3>Payment method</h3>
              <p>{paymentOption(reviewed.payment, demo).label}</p>
            </div>
            <button className="button basket-secondary" type="button" disabled={placing} onClick={() => {
              setReview(undefined);
              setFailure(undefined);
              heading.current?.focus();
            }}>Edit delivery or payment</button>
          </section>
        ) : (
          <form id="checkout-form" className="checkout-form" ref={form} onSubmit={makeReview} noValidate aria-busy={loading}>
            {review && <p className="basket-feedback" role="status">Your basket has changed. Review the updated total.</p>}
            <DeliveryForm values={delivery} errors={errors} disabled={loading} change={change} payment={payment} demo={demo} />
            <PaymentChoices value={payment} disabled={loading} onlinePaymentAvailable={onlinePaymentAvailable} demo={demo} change={(choice) => {
              setPayment(choice);
              setErrors({});
              setFailure(undefined);
            }} />
          </form>
        )}
        <OrderSummary summary={reviewed?.quote ?? group} showLines title="Order summary">
          {reviewed ? <button className="button dark-button" type="button" disabled={!canReview} onClick={() => void confirmOrder()}>
            {placing ? 'Placing order…' : 'Place Order'}<ArrowRight size={18} aria-hidden="true" />
          </button> : <button className="button dark-button" type="submit" form="checkout-form" disabled={!canReview || !canChoosePayment}>
            {loading ? 'Checking your basket…' : 'Review order'}<ArrowRight size={18} aria-hidden="true" />
          </button>}
        </OrderSummary>
      </div>}
    </div>
  );
}

export function Checkout() {
  const context = useOutletContext<CustomerContext>();
  const [params] = useSearchParams();
  const storeId = parseCheckoutStore(params);
  if (storeId) return <StoreCheckout key={context.account.user.id + ':' + storeId} {...context} storeId={storeId} />;
  return (
    <div className="shell basket-shell">
      <Link className="detail-back" to="/cart"><ArrowLeft size={18} aria-hidden="true" />Back to basket</Link>
      <header className="basket-heading"><h1>Checkout</h1></header>
      <p className="basket-feedback" role="alert">Choose a store from your basket to check out.</p>
    </div>
  );
}
