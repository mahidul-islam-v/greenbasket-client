import { Banknote, CreditCard } from 'lucide-react';

export type Delivery = { name: string; phone: string; address: string };
export type DeliveryErrors = Partial<Record<keyof Delivery, string>>;
export type PaymentChoice = 'cod' | 'sslcommerz';

const controlCharacter = /[\u0000-\u001f\u007f]/;
const fields = [
  { key: 'name', label: 'Full name', type: 'text', autoComplete: 'shipping name', maxLength: 100 },
  { key: 'phone', label: 'Phone number', type: 'tel', autoComplete: 'shipping tel', maxLength: 24 },
  { key: 'address', label: 'Delivery address', type: 'text', autoComplete: 'shipping street-address', maxLength: 240 },
] as const;

export function validateDelivery(values: Delivery): { delivery: Delivery; errors: DeliveryErrors } {
  const delivery = {
    name: values.name.trim(), phone: values.phone.trim(), address: values.address.trim(),
  };
  const errors: DeliveryErrors = {};
  for (const { key, label, maxLength } of fields) {
    if (!delivery[key] || delivery[key].length > maxLength || controlCharacter.test(delivery[key])) {
      errors[key] = `Enter a valid ${label.toLowerCase()}.`;
    }
  }
  if (!errors.phone && !/^\+?\d{7,15}$/.test(delivery.phone.replace(/[\s()-]/g, ''))) errors.phone = 'Enter a phone number with 7 to 15 digits.';
  return { delivery, errors };
}

export function DeliveryForm({ values, errors, disabled, change }: {
  values: Delivery;
  errors: DeliveryErrors;
  disabled: boolean;
  change: (field: keyof Delivery, value: string) => void;
}) {
  return (
    <fieldset className="checkout-card checkout-fields" disabled={disabled}>
      <legend>Delivery details</legend>
      {fields.map(({ key, label, type, autoComplete, maxLength }) => {
        const id = 'delivery-' + key;
        const error = errors[key];
        return (
          <div className={'checkout-field' + (key === 'address' ? ' checkout-field-wide' : '')} key={key}>
            <label htmlFor={id}>{label}</label>
            <input id={id} name={key} type={type} autoComplete={autoComplete} maxLength={maxLength}
              value={values[key]} onChange={(event) => change(key, event.currentTarget.value)} required
              aria-invalid={error ? true : undefined} aria-describedby={error ? id + '-error' : undefined} />
            {error && <p id={id + '-error'} className="basket-line-issue">{error}</p>}
          </div>
        );
      })}
    </fieldset>
  );
}

export const paymentOptions = {
  cod: { label: 'Cash on delivery', description: 'Pay when your groceries arrive.', icon: Banknote },
  sslcommerz: { label: 'Online payment', description: 'Pay online via SSLCommerz.', icon: CreditCard },
};

export function PaymentChoices({ value, disabled, change }: { value: PaymentChoice; disabled: boolean; change: (payment: PaymentChoice) => void }) {
  return (
    <fieldset className="checkout-card checkout-payments" disabled={disabled}>
      <legend>Payment method</legend>
      {(['cod', 'sslcommerz'] as const).map((key) => {
        const { label, description, icon: Icon } = paymentOptions[key];
        return (
          <label key={key} className="checkout-payment">
            <input type="radio" name="payment" value={key} checked={value === key} onChange={() => change(key)} />
            <Icon size={21} aria-hidden="true" />
            <span><strong>{label}</strong><small>{description}</small></span>
          </label>
        );
      })}
    </fieldset>
  );
}
