import { useState, type FormEvent } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { AuthLayout, GoogleSignIn } from '../components/AuthLayout';
import { PasswordInput } from '../components/PasswordInput';
import { authClient, authFailure, safeAccountReturn, unavailableMessage, useAuthCapabilities } from '../lib/auth-client';

export function Login() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { data: session } = authClient.useSession();
  const capabilities = useAuthCapabilities();
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState(params.has('error') ? 'Google sign-in could not be completed. Try again or log in with email.' : '');
  const next = safeAccountReturn(params.get('next'));

  function showFailure(message: string) {
    setError(message);
    toast.error(message);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError('');
    setBusy(true);
    try {
      const result = await authClient.signIn.email({
        email: String(form.get('email')).trim(),
        password: String(form.get('password')),
        rememberMe: true,
      });
      if (result.error) {
        showFailure(authFailure(result.error.status, result.error.status === 429
          ? 'Too many attempts. Wait a moment and try again.'
          : 'That email and password did not match. Try again.'));
        return;
      }
      toast.success('You’re logged in.');
      navigate(next, { replace: true });
    } catch {
      showFailure(unavailableMessage);
    } finally {
      setBusy(false);
    }
  }

  if (session && !busy && !googleBusy) return <Navigate to={next} replace />;

  return (
    <AuthLayout title="Log in" description={next.startsWith('/products/') ? 'Log in to view your selected product.' : 'Welcome back to GreenBasket.'}>
      <form className="auth-form" onSubmit={handleSubmit}>
        <div className="auth-field">
          <label htmlFor="email">Email address</label>
          <input id="email" name="email" type="email" autoComplete="email" required maxLength={254} />
        </div>
        <PasswordInput autoComplete="current-password" />
        <Link to="/forgot-password" className="auth-link auth-forgot">Forgot password?</Link>
        {error && <p className="auth-error" role="alert">{error}</p>}
        {capabilities?.email === false && <p className="auth-notice" role="status">{unavailableMessage} You can still shop as a guest.</p>}
        <button type="submit" className="button dark-button auth-submit" disabled={busy || googleBusy || !capabilities?.email}>
          {busy ? 'Logging in…' : 'Log in'}<ArrowRight size={18} aria-hidden="true" />
        </button>
      </form>
      <GoogleSignIn available={capabilities?.google} next={next} disabled={busy} onBusyChange={setGoogleBusy} />
      <p className="auth-switch">New to GreenBasket? <Link className="auth-link" to={`/register?${new URLSearchParams({ next })}`}>Create an account</Link></p>
    </AuthLayout>
  );
}
