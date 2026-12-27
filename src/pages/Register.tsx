import { useState, type FormEvent } from 'react';
import { ArrowRight, ShoppingBag, Store } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { AuthLayout, GoogleSignIn } from '../components/AuthLayout';
import { PasswordInput } from '../components/PasswordInput';
import { authClient, authFailure, loginDestination, passwordMeetsPolicy, passwordMessage, safeAccountReturn, unavailableMessage, useAuthCapabilities, type AccountChoice } from '../lib/auth-client';

const choices = [
  { id: 'customer', label: 'Customer', description: 'Shop the market', icon: ShoppingBag },
  { id: 'store-manager', label: 'Store Manager', description: 'Request store access', icon: Store },
] as const;

export function Register() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const capabilities = useAuthCapabilities();
  const [role, setRole] = useState<AccountChoice>('customer');
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [passwordInvalid, setPasswordInvalid] = useState(false);
  const [error, setError] = useState('');
  const next = safeAccountReturn(params.get('next'));

  function showFailure(message: string) {
    setError(message);
    toast.error(message);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get('password'));
    const valid = passwordMeetsPolicy(password);
    setPasswordInvalid(!valid);
    setError('');
    if (!valid) {
      event.currentTarget.querySelector<HTMLInputElement>('input[name="password"]')?.focus();
      return;
    }
    setBusy(true);
    try {
      const input = {
        name: String(form.get('name')).trim(),
        email: String(form.get('email')).trim(),
        image: String(form.get('image')).trim() || undefined,
        password,
        requestedRole: role,
      };
      const { error: failure } = await authClient.signUp.email(input);
      if (failure) {
        showFailure(authFailure(failure.status, failure.status === 429
          ? 'Too many attempts. Wait a moment and try again.'
          : 'We couldn’t complete registration. Check your name, email and photo link, then try again.'));
        return;
      }
      toast.success('You can now log in with your email and password.');
      navigate(loginDestination(next), { replace: true });
    } catch {
      showFailure(unavailableMessage);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout title="Create an account" description="Join the market as a customer or request access to manage a store." photo="citrus">
      <form className="auth-form" onSubmit={handleSubmit}>
        <fieldset className="auth-roles">
          <legend>Account type</legend>
          <div className="auth-roles-grid">
            {choices.map(({ id, label, description, icon: Icon }) => (
              <label className="auth-role" key={id}>
                <input type="radio" name="role" value={id} checked={role === id} onChange={() => setRole(id)} />
                <Icon size={19} aria-hidden="true" />
                <span><strong>{label}</strong><small>{description}</small></span>
              </label>
            ))}
          </div>
          {role === 'store-manager' && <p className="auth-role-note">Store access begins after approval and a store assignment.</p>}
        </fieldset>
        <div className="auth-field">
          <label htmlFor="name">Full name</label>
          <input id="name" name="name" autoComplete="name" required maxLength={100} />
        </div>
        <div className="auth-field">
          <label htmlFor="email">Email address</label>
          <input id="email" name="email" type="email" autoComplete="email" required maxLength={254} />
        </div>
        <div className="auth-field">
          <label htmlFor="image">Photo URL <span>Optional</span></label>
          <input id="image" name="image" type="url" inputMode="url" placeholder="https://…" maxLength={2048} />
        </div>
        <PasswordInput autoComplete="new-password" description={passwordMessage} invalid={passwordInvalid} />
        {error && <p className="auth-error" role="alert">{error}</p>}
        {capabilities?.email === false && <p className="auth-notice" role="status">{unavailableMessage} You can still shop as a guest.</p>}
        <button type="submit" className="button dark-button auth-submit" disabled={busy || googleBusy || !capabilities?.email}>
          {busy ? 'Creating account…' : 'Create account'}<ArrowRight size={18} aria-hidden="true" />
        </button>
      </form>
      <GoogleSignIn available={capabilities?.google} next={next} disabled={busy} onBusyChange={setGoogleBusy} registration />
      <p className="auth-switch">Already have an account? <Link className="auth-link" to={loginDestination(next)}>Log in</Link></p>
    </AuthLayout>
  );
}
