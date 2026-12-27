import { useState, type FormEvent } from 'react';
import { ArrowRight, MailCheck } from 'lucide-react';
import { toast } from 'sonner';
import { AuthLayout } from '../components/AuthLayout';
import { authClient, authFailure, useAuthCapabilities } from '../lib/auth-client';

const message = 'If the address is associated with a GreenBasket account, you’ll receive a password reset link.';

export function ForgotPassword() {
  const capabilities = useAuthCapabilities();
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setStatus('sending');
    setError('');
    try {
      const { error: failure } = await authClient.requestPasswordReset({
        email: String(form.get('email')).trim(),
        redirectTo: new URL('/reset-password', window.location.origin).href,
      });
      if (failure) {
        setError(authFailure(failure.status, 'We couldn’t process that request. Check the address and try again.'));
        setStatus('idle');
        return;
      }
      setStatus('sent');
      toast.success('Password reset request received.');
    } catch {
      setError('Password reset email is currently unavailable.');
      setStatus('idle');
    }
  }

  return (
    <AuthLayout title="Forgot password?" description="Enter the email address you use for GreenBasket." backToLogin photo="bakery">
      {status === 'sent' ? (
        <div className="auth-confirmation" role="status">
          <MailCheck size={23} aria-hidden="true" />
          <div><h2>Check your inbox</h2><p>{message}</p></div>
        </div>
      ) : (
        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="auth-field">
            <label htmlFor="email">Email address</label>
            <input id="email" name="email" type="email" autoComplete="email" required maxLength={254} />
          </div>
          {error && <p className="auth-error" role="alert">{error}</p>}
          {capabilities?.recovery === false && <p className="auth-notice" role="status">Password reset email is currently unavailable.</p>}
          <button type="submit" className="button dark-button auth-submit" disabled={status === 'sending' || !capabilities?.recovery}>
            {status === 'sending' ? 'Sending…' : 'Send reset link'}<ArrowRight size={18} aria-hidden="true" />
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
