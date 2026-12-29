
import { ArrowLeft, ArrowUpRight, Banknote, ReceiptText } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import { AdminFeedback, AdminPagination } from '../../components/DashboardLayout';
import { LoadingState } from '../../components/LoadingState';
import type { Account } from '../../lib/auth-client';
import {
  adminQuery, adminRequest, adminTransactionsPath, customerHistoryPage, formatOrderDate, transactionLabels,
  transactionPath, useDashboardResource, type AdminHoldReleaseAudit, type AdminPage, type AdminTransaction, type TransactionStatus,
} from '../../lib/dashboard';

import { OrderError, useDemoMode } from '../../lib/orders';

const money = new Intl.NumberFormat('en-BD', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const methodLabel = { cod: 'Cash on delivery', sslcommerz: 'SSLCommerz' };
const demoNotice = 'Assignment demo. New online transactions are simulated. No funds are collected by the simulator.';
type LedgerTransaction = AdminTransaction & { simulatedPayment?: true };

function transactionMethod(transaction: LedgerTransaction) {
  return transaction.simulatedPayment === true ? 'Simulated payment' : methodLabel[transaction.method];
}

function amountLabel(amount: number | null) {
  return amount === null ? 'Unavailable' : 'BDT ' + money.format(amount / 100);
}

function TransactionStatusBadge({ status }: { status: TransactionStatus }) {
  return <span className="dashboard-order-badge admin-badge" data-status={status}>{transactionLabels[status]}</span>;
}

function TransactionTime({ time }: { time: string | null }) {
  return time ? <time dateTime={time}>{formatOrderDate(time, 'time')}</time> : 'Unavailable';
}

export function TransactionsTable({ transactions, query }: { transactions: LedgerTransaction[]; query: string }) {
  return <table className="manager-orders-table admin-table admin-ledger" role="table">
    <caption className="sr-only">Marketplace transactions</caption>
    <thead role="rowgroup"><tr role="row">
      {['Order and reference', 'Customer and store', 'Method', 'Amount', 'Status', 'Time (Dhaka)'].map((label) => (
        <th scope="col" role="columnheader" key={label}>{label}</th>
      ))}
    </tr></thead>
    <tbody role="rowgroup">{transactions.map((transaction) => <tr role="row" key={transaction.id}>
      <th scope="row" role="rowheader">
        <Link className="manager-order-link admin-reference-link" to={transactionPath(transaction.id, query)}
          aria-label={'View transaction ' + transaction.reference}>
          <span>{transaction.orderNumber ?? 'Order unavailable'}</span><ArrowUpRight size={15} aria-hidden="true" />
        </Link>
        <span className="admin-cell-note">{transaction.reference}</span>
      </th>
      <td role="cell"><span className="manager-order-cell-label" aria-hidden="true">Customer and store</span>
        <span>{transaction.customerName ?? 'Customer unavailable'}</span>
        <span className="admin-cell-note">{transaction.storeName ?? 'Store unavailable'}</span>
      </td>
      <td role="cell"><span className="manager-order-cell-label" aria-hidden="true">Method</span>
        {transactionMethod(transaction)}
      </td>
      <td role="cell"><span className="manager-order-cell-label" aria-hidden="true">Amount</span>
        <strong className="admin-money">{amountLabel(transaction.amountPoisha)}</strong>
      </td>
      <td role="cell"><span className="manager-order-cell-label" aria-hidden="true">Status</span>
        <TransactionStatusBadge status={transaction.status} />
      </td>
      <td role="cell"><span className="manager-order-cell-label" aria-hidden="true">Time (Dhaka)</span>
        <TransactionTime time={transaction.occurredAt} />
      </td>
    </tr>)}</tbody>
  </table>;
}

function TransactionList({ accountId, status, page, demo }: {
  accountId: string; status: TransactionStatus | ''; page: number; demo: boolean;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [, setParams] = useSearchParams();
  const query = adminQuery({ status, page });
  const { resource, refresh } = useDashboardResource<AdminPage<LedgerTransaction>>('/transactions' + query, accountId, adminRequest);
  const data = resource.state === 'ready' ? resource.data : undefined;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const path = (next: number) => adminTransactionsPath + adminQuery({ status, page: next });
  if (data && page > totalPages) return <Navigate replace to={path(totalPages)} />;

  return <section className="manager-page dashboard-page manager-orders-page admin-control-page" aria-labelledby="admin-transactions-heading">
    <header className="dashboard-hero"><div>
      <h1 id="admin-transactions-heading" ref={heading} tabIndex={-1}>Transactions</h1>
      <p>Track cash and online payments across the marketplace.</p>
      {demo && <p>{demoNotice}</p>}
    </div></header>
    <div className="dashboard-panel admin-filters admin-transaction-filters">
      <label className="admin-field">Payment status
        <select value={status} onChange={(event) => setParams(adminQuery({ status: event.target.value }))}>
          <option value="">All statuses</option>
          {Object.entries(transactionLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
    </div>
    {resource.state === 'loading' && <LoadingState label="Loading transactions…" />}
    {resource.state === 'error' && <AdminFeedback error={resource.error} retry={refresh} />}
    {data && <div className="dashboard-panel manager-orders-panel">
      {data.items.length ? <>
        <p className="dashboard-muted" role="status">
          Showing {(page - 1) * data.pageSize + 1}–{(page - 1) * data.pageSize + data.items.length} of {data.total} transactions
        </p>
        <TransactionsTable transactions={data.items} query={query} />
      </> : <div className="dashboard-empty">
        <ReceiptText size={28} aria-hidden="true" /><h2>{status ? 'No matching transactions' : 'No transactions yet'}</h2>
        <p>{status ? 'Choose a different payment status.' : 'Payments will appear here when customers place orders.'}</p>
        {status && <Link className="manager-secondary" to={adminTransactionsPath}
          onClick={() => heading.current?.focus({ preventScroll: true })}>Show all transactions</Link>}
      </div>}
      <AdminPagination page={page} count={totalPages} path={path} heading={heading} label="Transaction pages" />
    </div>}
  </section>;
}

export function TransactionSummary({ transaction }: { transaction: LedgerTransaction }) {
  const { reference, orderNumber, customerName, storeName, status, amountPoisha, occurredAt } = transaction;
  return <section className="dashboard-panel admin-transaction-summary" aria-labelledby="transaction-summary-heading">
    <div className="dashboard-panel-heading">
      <div><h2 id="transaction-summary-heading">Payment summary</h2><p className="dashboard-muted">{transactionMethod(transaction)}</p></div>
      <TransactionStatusBadge status={status} />
    </div>
    <dl className="admin-transaction-amount">
      <div><dt>Amount</dt><dd className="admin-money"><Banknote size={25} aria-hidden="true" /><span>{amountLabel(amountPoisha)}</span></dd></div>
      <div><dt>{status === 'paid' && transaction.simulatedPayment !== true ? 'Received at' : 'Last updated'} · Dhaka time</dt>
        <dd><TransactionTime time={occurredAt} /></dd></div>
    </dl>
    <dl className="admin-transaction-fields">
      <div><dt>Transaction reference</dt><dd>{reference}</dd></div>
      <div><dt>Order number</dt><dd>{orderNumber ?? 'Unavailable'}</dd></div>
      <div><dt>Customer</dt><dd>{customerName ?? 'Unavailable'}</dd></div>
      <div><dt>Store</dt><dd>{storeName ?? 'Unavailable'}</dd></div>
    </dl>
  </section>;
}

export function TransactionHoldRelease({ transaction, accountId, refresh }: {
  transaction: AdminTransaction; accountId: string; refresh: () => void;
}) {
  const { holdRelease } = transaction;
  const [caseReference, setCaseReference] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [changed, setChanged] = useState(false);
  const [resolved, setResolved] = useState<AdminHoldReleaseAudit>();
  const operation = useRef<AbortController>(null);
  useEffect(() => () => operation.current?.abort(), []);

  if (transaction.method !== 'sslcommerz' || transaction.status !== 'review' || !holdRelease) return null;
  const audit = resolved ?? (holdRelease.state === 'released' ? holdRelease.audit : undefined);
  const reference = caseReference.trim();
  const ready = holdRelease.state === 'eligible' && confirmed && /^[A-Za-z0-9][A-Za-z0-9._/-]{0,79}$/.test(reference);

  async function release(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || !holdRelease || holdRelease.state !== 'eligible' || changed || operation.current) return;
    const controller = new AbortController();
    operation.current = controller;
    setBusy(true);
    setError('');
    try {
      const result = await adminRequest<{ release: AdminHoldReleaseAudit }>(
        '/transactions/' + encodeURIComponent(transaction.id) + '/release-hold', accountId, controller.signal, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ confirmedNoCapture: true, caseReference: reference, expectedRevision: holdRelease.expectedRevision }),
        },
      );
      if (!controller.signal.aborted) setResolved(result.release);
    } catch (failure) {
      if (controller.signal.aborted) return;
      setChanged(failure instanceof OrderError && (failure.status === 409 || failure.status === 404));
      setError(failure instanceof OrderError ? failure.message : 'We couldn’t confirm the release. Reload the transaction to check its current state.');
    } finally {
      operation.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return <section className="dashboard-panel admin-transaction-summary admin-hold-release" aria-labelledby="hold-release-heading">
    <h2 id="hold-release-heading">Order stock hold</h2>
    {audit ? <>
      <p role="status">Stock hold released. Fulfillment was cancelled and the payment remains under review.</p>
      <dl className="admin-transaction-fields">
        <div><dt>Provider case reference</dt><dd>{audit.caseReference}</dd></div>
        <div><dt>Released at · Dhaka time</dt><dd><TransactionTime time={audit.at} /></dd></div>
        <div><dt>Released by</dt><dd>{audit.adminId}</dd></div>
        <div><dt>Reason</dt><dd>Provider confirmed no funds captured</dd></div>
      </dl>
    </> : holdRelease.state === 'eligible' ? <>
      <p className="dashboard-muted">Release the expired hold after verifying this transaction with SSLCommerz. Stock returns
        to the store and the customer can check out again. Fulfillment is cancelled and the payment stays under review.</p>
      <form className="admin-hold-form" onSubmit={release} aria-busy={busy}>
        <fieldset disabled={busy || changed}>
          <label className="admin-field">Provider case reference
            <input value={caseReference} maxLength={80} required aria-describedby="hold-case-format"
              onChange={(event) => setCaseReference(event.target.value)} />
          </label>
          <p className="dashboard-muted" id="hold-case-format">Up to 80 characters. Use letters, numbers, periods, underscores, slashes or hyphens.</p>
          <div className="manager-checkboxes">
            <label><input type="checkbox" required checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
              I verified with SSLCommerz that no funds were captured for {transaction.reference}.</label>
          </div>
        </fieldset>
        {error && <p role="alert" className="manager-field-error">{error}</p>}
        <div className="manager-form-actions">
          <button className="manager-primary" type="submit" disabled={!ready || busy || changed}>
            {busy ? 'Releasing hold…' : 'Release stock hold'}
          </button>
          {error && <button className="manager-secondary" type="button" onClick={refresh}>Reload transaction</button>}
        </div>
      </form>
    </> : <p className="dashboard-muted">This transaction is ineligible for manual hold release. The action is available for expired
      held orders under provider mismatch or risk review.</p>}
  </section>;
}

function TransactionDetail({ accountId, id, query, demo }: { accountId: string; id: string; query: string; demo: boolean }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const { resource, refresh } = useDashboardResource<{ transaction: LedgerTransaction }>(
    '/transactions/' + encodeURIComponent(id), accountId, adminRequest,
  );
  const back = adminTransactionsPath + query;
  useEffect(() => { heading.current?.focus(); }, []);
  return <section className="manager-page dashboard-page admin-control-page" aria-labelledby="admin-transaction-heading">
    <Link className="manager-order-back" to={back}><ArrowLeft size={19} aria-hidden="true" />Back to transactions</Link>
    <header className="dashboard-hero"><div>
      <h1 id="admin-transaction-heading" ref={heading} tabIndex={-1}>Transaction details</h1>
      {demo && <p>{demoNotice}</p>}
    </div></header>
    {resource.state === 'loading' && <LoadingState label="Loading the transaction…" layout="detail" />}
    {resource.state === 'error' && <AdminFeedback error={resource.error} retry={refresh} back={back} />}
    {resource.state === 'ready' && <>
      <TransactionSummary transaction={resource.data.transaction} />
      <TransactionHoldRelease transaction={resource.data.transaction} accountId={accountId} refresh={refresh} />
    </>}
  </section>;
}

export function Transactions() {
  const { user } = useOutletContext<Account>();
  const { id } = useParams();
  const [params] = useSearchParams();
  const demo = useDemoMode();
  const filter = params.get('status') ?? '';
  const status = Object.hasOwn(transactionLabels, filter) ? filter as TransactionStatus : '';
  const page = customerHistoryPage(params);
  return id ? <TransactionDetail key={user.id + ':' + id} accountId={user.id} id={id}
    query={adminQuery({ status, page })} demo={demo} /> :
    <TransactionList key={user.id} accountId={user.id} status={status} page={page} demo={demo} />;
}
