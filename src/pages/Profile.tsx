import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { AccountError, authClient, loginDestination, unavailableMessage, updateProfile,
  type Account, type ProfileFields } from '../lib/auth-client';

function profileFields(user: Account['user']): ProfileFields {
  return { name: user.name, image: user.image ?? '', phone: user.phone ?? '', address: user.address ?? '' };
}

function ProfileForm({ account }: { account: Account }) {
  const { refetch } = authClient.useSession();
  const [fields, setFields] = useState(() => profileFields(account.user));
  const [error, setError] = useState<AccountError>();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const action = useRef<AbortController | undefined>(undefined);
  useEffect(() => () => action.current?.abort(), []);

  function change(key: keyof ProfileFields, value: string) {
    setFields((current) => ({ ...current, [key]: value }));
    setSaved(false);
    setError(undefined);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (action.current) return;
    const request = new AbortController();
    action.current = request;
    setError(undefined);
    setSaved(false);
    setSaving(true);
    try {
      const result = await updateProfile(account.user.id, fields, request.signal);
      if (request.signal.aborted) return;
      setFields(profileFields(result.user));
      setSaved(true);
      void refetch();
    } catch (error) {
      if (!request.signal.aborted) setError(error instanceof AccountError ? error : new AccountError(503, unavailableMessage));
    } finally {
      if (!request.signal.aborted) {
        action.current = undefined;
        setSaving(false);
      }
    }
  }

  return (
    <form className="dashboard-panel dashboard-profile" onSubmit={(event) => void submit(event)}>
      <fieldset disabled={saving}>
        <legend className="sr-only">Profile details</legend>
        <div className="manager-field">
          <label htmlFor="profile-name">Name</label>
          <input id="profile-name" autoComplete="name" required maxLength={100} value={fields.name}
            onChange={(event) => change('name', event.target.value)} />
        </div>
        <div className="manager-field">
          <label htmlFor="profile-email">Email address</label>
          <input id="profile-email" type="email" autoComplete="email" value={account.user.email} readOnly />
        </div>
        <div className="manager-field">
          <label htmlFor="profile-image">Photo URL</label>
          <input id="profile-image" type="url" maxLength={2048} value={fields.image}
            onChange={(event) => change('image', event.target.value)} aria-describedby="profile-image-hint" />
          <small id="profile-image-hint">Optional. Use an HTTP or HTTPS image link.</small>
        </div>
        <div className="manager-field">
          <label htmlFor="profile-phone">Phone</label>
          <input id="profile-phone" type="tel" autoComplete="tel" maxLength={24} value={fields.phone}
            onChange={(event) => change('phone', event.target.value)} />
        </div>
        <div className="manager-field dashboard-address">
          <label htmlFor="profile-address">Delivery address</label>
          <input id="profile-address" autoComplete="street-address" maxLength={240} value={fields.address}
            onChange={(event) => change('address', event.target.value)} />
        </div>
      </fieldset>
      {error && <p className="manager-delete-error" role="alert">{error.message}</p>}
      <div className="dashboard-profile-actions">
        <button className="manager-primary" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save profile'}</button>
        {saved && <p role="status">Profile saved.</p>}
        {error?.status === 401 && <Link className="manager-secondary" to={loginDestination('/dashboard/profile')}>Log in</Link>}
      </div>
    </form>
  );
}

export function Profile() {
  const account = useOutletContext<Account>();
  return (
    <section className="manager-page dashboard-page" aria-labelledby="profile-title">
      <header className="dashboard-hero">
        <div><h1 id="profile-title" tabIndex={-1}>Profile</h1><p>{account.dashboard === 'customer'
          ? 'Edit your account details and save delivery information for checkout.'
          : 'Edit your account details and contact information.'}</p></div>
      </header>
      <ProfileForm key={account.user.id} account={account} />
    </section>
  );
}
