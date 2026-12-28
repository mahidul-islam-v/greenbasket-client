
import { Search, UserRoundCog, Users } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type RefObject } from 'react';
import { Link, Navigate, useOutletContext, useSearchParams } from 'react-router-dom';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { AdminFeedback, AdminPagination } from '../../components/DashboardLayout';
import { LoadingState } from '../../components/LoadingState';
import type { Account } from '../../lib/auth-client';
import {
  adminManagersPath, adminQuery, adminRequest, customerHistoryPage, useDashboardResource,
  type AdminManager, type AdminManagerEdit, type AdminPage, type AdminStore, type ManagerActivation,
} from '../../lib/dashboard';
import { OrderError } from '../../lib/orders';

function isActive(manager: AdminManager) {
  return manager.active && manager.store?.active === true;
}

export function ManagersTable({ managers, edit }: {
  managers: AdminManager[]; edit: (manager: AdminManager, invoker: HTMLButtonElement) => void;
}) {
  return <table className="manager-orders-table admin-table" role="table">
    <caption className="sr-only">Store managers and their assignments</caption>
    <thead role="rowgroup"><tr role="row">
      {['Manager', 'Assigned store', 'Access', 'Manage'].map((label) => <th scope="col" role="columnheader" key={label}>{label}</th>)}
    </tr></thead>
    <tbody role="rowgroup">{managers.map((manager) => <tr role="row" key={manager.id}>
      <th scope="row" role="rowheader"><strong>{manager.name}</strong><span className="admin-cell-note">{manager.email}</span></th>
      <td role="cell"><span className="manager-order-cell-label" aria-hidden="true">Assigned store</span>
        {manager.store?.name ?? (manager.storeId ? 'Unavailable store' : 'Unassigned')}
        {manager.store?.active === false && <span className="admin-cell-note">Store inactive</span>}
      </td>
      <td role="cell"><span className="manager-order-cell-label" aria-hidden="true">Access</span>
        <span className="dashboard-order-badge admin-badge" data-status={isActive(manager) ? 'active' : 'inactive'}>
          {isActive(manager) ? 'Active' : 'Inactive'}
        </span>
      </td>
      <td role="cell" className="admin-row-action">
        <button type="button" className="manager-secondary" aria-label={'Edit access for ' + manager.name}
          onClick={(event) => edit(manager, event.currentTarget)}>Edit access</button>
      </td>
    </tr>)}</tbody>
  </table>;
}

function ManagerEditor({ manager, accountId, close, complete }: {
  manager: AdminManager; accountId: string; close: () => void; complete: (message: string, error?: boolean) => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const request = useRef<AbortController | null>(null);
  const [active, setActive] = useState(manager.active);
  const [storeId, setStoreId] = useState(manager.store?.active ? manager.storeId ?? '' : '');
  const [confirmation, setConfirmation] = useState<{ edit: AdminManagerEdit; invoker: HTMLButtonElement }>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const { resource, refresh } = useDashboardResource<{ stores: AdminStore[] }>('/stores', accountId, adminRequest);
  useEffect(() => {
    heading.current?.focus();
    return () => request.current?.abort();
  }, []);
  const stores = resource.state === 'ready' ? resource.data.stores : [];
  const store = stores.find(({ id }) => id === storeId);
  const targetStoreId = store?.id ?? null;
  const hasAssignedStore = stores.some(({ id }) => id === manager.storeId);
  const changed = active !== manager.active || targetStoreId !== manager.storeId;
  const valid = !active || Boolean(store);
  const action = active && !isActive(manager) ? 'Activate manager' :
    !active && manager.active ? 'Deactivate manager' : manager.storeId ? 'Update assignment' : 'Assign store';

  async function save() {
    if (!confirmation || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setError(undefined);
    try {
      await adminRequest('/managers/' + encodeURIComponent(manager.id), accountId, controller.signal, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...confirmation.edit, expected: { active: manager.active, storeId: manager.storeId, revision: manager.revision },
        }),
      });
      if (!controller.signal.aborted) complete('Access updated for ' + manager.name + '.');
    } catch (failure) {
      if (controller.signal.aborted) return;
      if (failure instanceof OrderError && [401, 403, 404, 409].includes(failure.status)) {
        complete(failure.message, true);
      } else {
        setError(failure instanceof Error ? failure.message : 'Access could not be updated. Try again.');
      }
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  return <section className="dashboard-panel admin-editor" aria-labelledby="manager-editor-heading">
    <div className="dashboard-panel-heading">
      <div><h2 id="manager-editor-heading" ref={heading} tabIndex={-1}>Edit access for {manager.name}</h2>
        <p className="dashboard-muted">{manager.email}</p></div>
      <button type="button" className="manager-secondary" onClick={close}>Close editor</button>
    </div>
    {resource.state === 'loading' && <LoadingState label="Loading active stores…" />}
    {resource.state === 'error' && <AdminFeedback error={resource.error} retry={refresh} />}
    {resource.state === 'ready' && <>
      {!stores.length && <p className="dashboard-muted" role="status">There are no active stores to assign.</p>}
      <div className="admin-editor-fields">
        <label className="admin-field">Assigned store
          <select value={targetStoreId ?? ''} onChange={(event) => setStoreId(event.target.value)}>
            {!hasAssignedStore && <option value="">{manager.storeId ? 'Assigned store unavailable' : 'Unassigned'}</option>}
            {stores.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        <label className="admin-field">Manager access
          <select value={active ? 'active' : 'inactive'} onChange={(event) => setActive(event.target.value === 'active')}>
            <option value="inactive">Inactive</option><option value="active">Active</option>
          </select>
        </label>
        <button type="button" className="manager-primary" disabled={!changed || !valid} onClick={(event) => {
          setError(undefined);
          setConfirmation({ edit: { active, storeId: targetStoreId }, invoker: event.currentTarget });
        }}>Review change</button>
      </div>
      {active && !store && <p className="dashboard-muted">Choose an active store to enable this manager.</p>}
    </>}
    {confirmation && <ConfirmDialog title={action + '?'} confirmLabel={action} pendingLabel="Saving…"
      pendingStatus="Updating manager access…" confirmTone={active || !manager.active ? 'primary' : 'danger'}
      icon={UserRoundCog} pending={pending} error={error} invoker={confirmation.invoker} fallbackFocus={() => heading.current}
      onCancel={() => setConfirmation(undefined)} onConfirm={() => void save()}>
      {manager.name} will be {active ? 'active' : 'inactive'}{store ? ' at ' + store.name : ' with no assigned store'}.
      {!active && manager.active ? ' Store tools will become unavailable on their next request.' :
        manager.storeId && targetStoreId !== manager.storeId ? ' Their previous store assignment will be removed.' : ''}
    </ConfirmDialog>}
  </section>;
}

function ManagerDirectory({ accountId, search, status, page, heading }: {
  accountId: string; search: string; status: ManagerActivation; page: number;
  heading: RefObject<HTMLHeadingElement | null>;
}) {
  const [editor, setEditor] = useState<{ manager: AdminManager; invoker: HTMLButtonElement }>();
  const [notice, setNotice] = useState<{ text: string; error: boolean }>();
  useEffect(() => {
    if (notice) heading.current?.focus();
  }, [heading, notice]);
  const query = adminQuery({ search, status, page });
  const { resource, refresh } = useDashboardResource<AdminPage<AdminManager>>('/managers' + query, accountId, adminRequest);
  const data = resource.state === 'ready' ? resource.data : undefined;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const path = (next: number) => adminManagersPath + adminQuery({ search, status, page: next });
  const [, setParams] = useSearchParams();
  if (data && page > totalPages) return <Navigate replace to={path(totalPages)} />;

  function close() {
    if (editor?.invoker.isConnected) editor.invoker.focus();
    else heading.current?.focus({ preventScroll: true });
    setEditor(undefined);
  }

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const next = adminQuery({ search: String(values.get('q')).trim(), status: String(values.get('status')) });
    setEditor(undefined);
    setNotice(undefined);
    heading.current?.focus({ preventScroll: true });
    setParams(next);
  }

  return <>
    <form className="dashboard-panel admin-filters" onSubmit={apply}>
      <label className="admin-field">Search managers
        <input key={search} type="search" name="q" maxLength={120} defaultValue={search} placeholder="Name, email or account ID" />
      </label>
      <label className="admin-field">Access
        <select name="status" defaultValue={status} key={status}>
          <option value="">All managers</option><option value="active">Active</option><option value="inactive">Inactive</option>
        </select>
      </label>
      <button type="submit" className="manager-primary"><Search size={17} aria-hidden="true" />Apply filters</button>
    </form>
    {notice && <p className={'manager-state' + (notice.error ? ' manager-error' : '')} role={notice.error ? 'alert' : 'status'}>{notice.text}</p>}
    {editor && <ManagerEditor key={editor.manager.id + ':' + editor.manager.revision} manager={editor.manager} accountId={accountId}
      close={close} complete={(text, error = false) => {
        setEditor(undefined);
        setNotice({ text, error });
        refresh();
      }} />}
    {resource.state === 'loading' && <LoadingState label="Loading managers…" />}
    {resource.state === 'error' && <AdminFeedback error={resource.error} retry={refresh} />}
    {data && <div className="dashboard-panel manager-orders-panel">
      {data.items.length ? <>
        <p className="dashboard-muted" role="status">
          Showing {(page - 1) * data.pageSize + 1}–{(page - 1) * data.pageSize + data.items.length} of {data.total} managers
        </p>
        <ManagersTable managers={data.items} edit={(manager, invoker) => {
          setNotice(undefined);
          setEditor({ manager, invoker });
        }} />
      </> : <div className="dashboard-empty">
        {search || status ? <Search size={26} aria-hidden="true" /> : <Users size={26} aria-hidden="true" />}
        <h2>{search || status ? 'No matching managers' : 'No store managers yet'}</h2>
        <p>{search || status ? 'Try a different search or access filter.' : 'Manager requests will appear here when people sign up.'}</p>
        {(search || status) && <Link className="manager-secondary" to={adminManagersPath}
          onClick={() => heading.current?.focus({ preventScroll: true })}>Show all managers</Link>}
      </div>}
      <AdminPagination page={page} count={totalPages} path={path} heading={heading} label="Manager pages" />
    </div>}
  </>;
}

export function Managers() {
  const heading = useRef<HTMLHeadingElement>(null);
  const { user } = useOutletContext<Account>();
  const [params] = useSearchParams();
  const search = (params.get('q') ?? '').slice(0, 120).replace(/[\x00-\x1f\x7f]/g, '').trim();
  const filter = params.get('status');
  const status = filter === 'active' || filter === 'inactive' ? filter : '';
  const page = customerHistoryPage(params);
  return <section className="manager-page dashboard-page manager-orders-page admin-control-page" aria-labelledby="admin-managers-heading">
    <header className="dashboard-hero"><div>
      <h1 id="admin-managers-heading" ref={heading} tabIndex={-1}>Managers</h1>
      <p>Assign stores and manage who can use store tools.</p>
    </div></header>
    <ManagerDirectory key={user.id + ':' + adminQuery({ search, status, page })}
      accountId={user.id} search={search} status={status} page={page} heading={heading} />
  </section>;
}
