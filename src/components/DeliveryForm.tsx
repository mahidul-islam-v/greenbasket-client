import { Banknote, CreditCard } from 'lucide-react';
import type { Delivery, PaymentChoice } from '../lib/orders';

export type { Delivery, PaymentChoice } from '../lib/orders';
export type DeliveryErrors = Partial<Record<keyof Delivery, string>>;

const controlCharacter = /[\u0000-\u001f\u007f]/;
const fields = [
  { key: 'name', label: 'Full name', type: 'text', autoComplete: 'shipping name', maxLength: 100 },
  { key: 'phone', label: 'Phone number', type: 'tel', autoComplete: 'shipping tel', maxLength: 24 },
  { key: 'address', label: 'Delivery address', type: 'text', autoComplete: 'shipping street-address', maxLength: 240 },
] as const;

const addressFields = [
  { key: 'city', label: 'City', type: 'text', autoComplete: 'shipping address-level2', maxLength: 50 },
  { key: 'postcode', label: 'Postal code', type: 'text', autoComplete: 'shipping postal-code', maxLength: 4 },
] as const;

function deliveryFields(payment: PaymentChoice) {
  if (payment === 'cod') return fields;
  return [...fields.map((field) => ({ ...field, maxLength: field.key === 'phone' ? 24 : 50 })), ...addressFields];
}

export function validateDelivery(values: Delivery, payment: PaymentChoice = 'cod'): { delivery: Delivery; errors: DeliveryErrors } {
  const delivery: Delivery = {
    name: values.name.trim(), phone: values.phone.trim(), address: values.address.trim(),
    ...(payment === 'sslcommerz' ? { city: values.city?.trim() ?? '', postcode: values.postcode?.trim() ?? '' } : {}),
  };
  const errors: DeliveryErrors = {};
  for (const { key, label, maxLength } of deliveryFields(payment)) {
    const text = delivery[key];
    if (!text || text.length > maxLength || controlCharacter.test(text)) {
      errors[key] = `Enter a valid ${label.toLowerCase()}.`;
    }
  }
  if (!errors.phone && !/^\+?\d{7,15}$/.test(delivery.phone.replace(/[ ()-]/g, ''))) errors.phone = 'Enter a phone number with 7 to 15 digits.';
  if (payment === 'sslcommerz' && !/^\d{4}$/.test(delivery.postcode ?? '')) errors.postcode = 'Enter a 4-digit postal code.';
  return { delivery, errors };
}

export function DeliveryForm({ values, errors, disabled, change, payment, demo = false }: {
  values: Delivery;
  errors: DeliveryErrors;
  disabled: boolean;
  change: (field: keyof Delivery, value: string) => void;
  payment: PaymentChoice;
  demo?: boolean;
}) {
  return (
    <fieldset className="checkout-card checkout-fields" disabled={disabled}>
      <legend>Delivery details</legend>
      {deliveryFields(payment).map(({ key, label, type, autoComplete, maxLength }) => {
        const id = 'delivery-' + key;
        const error = errors[key];
        return (
          <div className={'checkout-field' + (key === 'address' ? ' checkout-field-wide' : '')} key={key}>
            <label htmlFor={id}>{label}</label>
            <input id={id} name={key} type={type} autoComplete={autoComplete} maxLength={maxLength}
              inputMode={key === 'postcode' ? 'numeric' : undefined}
              value={values[key] ?? ''} onChange={(event) => change(key, event.currentTarget.value)} required
              aria-invalid={error ? true : undefined} aria-describedby={error ? id + '-error' : undefined} />
            {error && <p id={id + '-error'} className="basket-line-issue">{error}</p>}
          </div>
        );
      })}
      {payment === 'sslcommerz' && <p className="checkout-field-wide checkout-field-note">
        {demo ? 'Enter a sample Bangladesh address for this demonstration.' :
          'SSLCommerz uses this Bangladesh delivery address and sends the payment receipt to your account email.'}
      </p>}
    </fieldset>
  );
}

export const paymentOptions = {
  cod: { label: 'Cash on delivery', description: 'Pay when your groceries arrive.', icon: Banknote },
  sslcommerz: { label: 'Online payment', description: 'Pay online via SSLCommerz.', icon: CreditCard },
};
const simulatedOption = {
  label: 'Simulated payment',
  description: 'Try payment success, failure or cancellation. No money will be charged.',
  icon: CreditCard,
};

export function paymentOption(payment: PaymentChoice, demo: boolean) {
  return demo && payment === 'sslcommerz' ? simulatedOption : paymentOptions[payment];
}

export function PaymentChoices({ value, disabled, onlinePaymentAvailable = false, change, demo = false }: {
  value: PaymentChoice;
  disabled: boolean;
  onlinePaymentAvailable?: boolean;
  change: (payment: PaymentChoice) => void;
  demo?: boolean;
}) {
  return (
    <fieldset className="checkout-card checkout-payments" disabled={disabled}>
      <legend>Payment method</legend>
      {(['cod', 'sslcommerz'] as const).map((key) => {
        const { label, description, icon: Icon } = paymentOption(key, demo);
        const unavailable = key === 'sslcommerz' && !onlinePaymentAvailable;
        return (
          <label key={key} className="checkout-payment">
            <input type="radio" name="payment" value={key} checked={value === key} disabled={unavailable}
              aria-describedby={unavailable ? 'online-payment-unavailable' : undefined} onChange={() => change(key)} />
            <Icon size={21} aria-hidden="true" />
            <span><strong>{label}</strong><small id={unavailable ? 'online-payment-unavailable' : undefined}>
              {unavailable ? (demo ? 'Simulated payment is unavailable for this order. You can choose cash on delivery.' :
                'Online payment is unavailable for this order. You can choose cash on delivery.') : description}
            </small></span>
          </label>
        );
      })}
    </fieldset>
  );
}
