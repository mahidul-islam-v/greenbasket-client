import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

type Props = {
  autoComplete: 'current-password' | 'new-password';
  id?: string;
  label?: string;
  description?: string;
  invalid?: boolean;
};

export function PasswordInput({ autoComplete, id = 'password', label = 'Password', description, invalid }: Props) {
  const [visible, setVisible] = useState(false);
  const HintIcon = visible ? EyeOff : Eye;
  return (
    <div className="auth-field">
      <label htmlFor={id}>{label}</label>
      <div className="auth-password">
        <input id={id} name={id} type={visible ? 'text' : 'password'} autoComplete={autoComplete} required maxLength={128} aria-describedby={description ? `${id}-hint` : undefined} aria-invalid={invalid || undefined} />
        <button type="button" aria-label={visible ? 'Hide password' : 'Show password'} aria-controls={id} onClick={() => setVisible(!visible)}>
          <HintIcon size={19} aria-hidden="true" />
        </button>
      </div>
      {description && <small id={`${id}-hint`} className={invalid ? 'auth-field-error' : undefined}>{description}</small>}
    </div>
  );
}
