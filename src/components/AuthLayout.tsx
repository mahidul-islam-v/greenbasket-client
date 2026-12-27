import { ArrowLeft, Leaf } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { useId, useState, type ReactNode } from 'react';
import { slides } from './Hero';
import { authClient, authFailure, loginDestination, unavailableMessage } from '../lib/auth-client';

type Props = {
  title: string;
  description: string;
  children: ReactNode;
  photo?: 'harvest' | 'citrus' | 'bakery';
  backToLogin?: boolean;
};

export function AuthLayout({ title, description, children, photo = 'harvest', backToLogin = false }: Props) {
  const slide = slides.find(({ theme }) => theme === photo)!;
  const image = `https://images.unsplash.com/photo-${slide.photo}?auto=format&fit=crop&q=82`;

  return (
    <div className="shell auth-shell">
      <section className="auth-layout" aria-labelledby="auth-title">
        <div className="auth-form-side">
          <Link className="auth-back" to={backToLogin ? '/login' : '/'}><ArrowLeft size={17} aria-hidden="true" />{backToLogin ? 'Back to log in' : 'Back to market'}</Link>
          <header className="auth-heading">
            <h1 id="auth-title">{title}</h1>
            <p>{description}</p>
          </header>
          {children}
        </div>
        <div className={`auth-art auth-art-${photo}`}>
          <img alt="" src={`${image}&w=960`} srcSet={`${image}&w=560 560w, ${image}&w=960 960w, ${image}&w=1200 1200w`} sizes="(max-width: 760px) 100vw, 46vw" referrerPolicy="no-referrer" />
          <div className="auth-art-caption" aria-hidden="true">
            <Leaf size={22} aria-hidden="true" />
            <span>{slide.lead}<br /><em>{slide.accent}</em></span>
          </div>
        </div>
      </section>
    </div>
  );
}

export function GoogleSignIn({ available, next, disabled, registration = false, onBusyChange }: {
  available: boolean | undefined;
  next: string;
  disabled: boolean;
  registration?: boolean;
  onBusyChange: (busy: boolean) => void;
}) {
  const description = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function showFailure(message: string) {
    setError(message);
    toast.error(message);
  }

  async function start() {
    setError('');
    setBusy(true);
    onBusyChange(true);
    try {
      const errorPath = new URL(loginDestination(next), window.location.origin);
      errorPath.searchParams.set('error', 'google');
      const result = await authClient.signIn.social({
        provider: 'google',
        callbackURL: new URL(next, window.location.origin).href,
        errorCallbackURL: errorPath.href,
        disableRedirect: true,
      });
      if (result.data?.url) {
        window.location.assign(result.data.url);
        return;
      }
      showFailure(authFailure(result.error?.status, 'Google sign-in could not be started. Try again.'));
    } catch {
      showFailure(unavailableMessage);
    }
    setBusy(false);
    onBusyChange(false);
  }

  return (
    <>
      <div className="auth-divider">or</div>
      <button type="button" className="auth-google" disabled={disabled || busy || !available} onClick={() => void start()} aria-describedby={description}>
        <svg width="19" height="19" viewBox="0 0 48 48" aria-hidden="true">
          <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.6 0 6.47 5.38 2.51 13.22l7.98 6.19C12.38 13.72 17.7 9.5 24 9.5Z" />
          <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.24 5.47-4.76 7.16l7.73 6C44.42 38.02 46.98 31.85 46.98 24.55Z" />
          <path fill="#FBBC05" d="M10.49 28.59a14.5 14.5 0 0 1 0-9.18l-7.98-6.19a24.02 24.02 0 0 0 0 21.56l7.98-6.19Z" />
          <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.82l-7.73-6c-2.15 1.45-4.92 2.3-8.18 2.3-6.3 0-11.62-4.22-13.51-9.89l-7.98 6.19C6.47 42.62 14.6 48 24 48Z" />
        </svg>
        {busy ? 'Opening Google…' : 'Continue with Google'}
      </button>
      <p className="auth-provider-note" id={description}>
        {registration && 'Google creates a Customer account.'}
        {registration && available === false && ' '}
        {available === false && 'Google sign-in is currently unavailable.'}
      </p>
      {error && <p className="auth-error auth-provider-error" role="alert">{error}</p>}
    </>
  );
}
