import { useState, type FormEvent } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { AuthLayout } from '../components/AuthLayout';
import { PasswordInput } from '../components/PasswordInput';
import { authClient, authFailure, passwordMeetsPolicy, passwordMessage, unavailableMessage } from '../lib/auth-client';

export function ResetPassword() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token');
  const [busy, setBusy] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [invalidToken, setInvalidToken] = useState(params.has('error') || !token);
  const [error, setError] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get('password'));
    setError('');
    const valid = passwordMeetsPolicy(password);
    setInvalid(!valid);
    if (!valid || !token) {
      event.currentTarget.querySelector<HTMLInputElement>('input[name="password"]')?.focus();
      return;
    }
    setBusy(true);
    try {
      const { error: failure } = await authClient.resetPassword({ token, newPassword: password });
      if (failure) {
        if (failure.code === 'INVALID_TOKEN' || failure.code === 'USER_NOT_FOUND') setInvalidToken(true);
        else setError(authFailure(failure.status, 'We couldn’t update your password. Try again.'));
        return;
      }
      toast.success('Password updated. Log in with your new password.');
      navigate('/login', { replace: true });
    } catch {
      setError(unavailableMessage);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout title="Reset your password" description="Choose a new password for your GreenBasket account." backToLogin photo="bakery">
      {invalidToken ? (
        <div className="auth-form">
          <p className="auth-error" role="alert">This password reset link is missing, expired, or already used.</p>
          <Link className="button dark-button auth-submit" to="/forgot-password">Request a new link<ArrowRight size={18} aria-hidden="true" /></Link>
        </div>
      ) : (
        <form className="auth-form" onSubmit={handleSubmit}>
          <PasswordInput autoComplete="new-password" label="New password" description={passwordMessage} invalid={invalid} />
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button type="submit" className="button dark-button auth-submit" disabled={busy}>
            {busy ? 'Saving…' : 'Save new password'}<ArrowRight size={18} aria-hidden="true" />
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
