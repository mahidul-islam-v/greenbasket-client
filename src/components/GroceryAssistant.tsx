import { ArrowUp, Leaf, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { AssistantError, askAssistant, assistantMessageLimit, assistantReplyLabel, assistantRequest,
  type AssistantResponse } from '../lib/assistant';
import { AssistantProducts } from './AssistantProducts';

const prompts = [
  { label: 'Plan a meal', question: 'Plan an affordable dinner for two. How much of each ingredient do I need?' },
  { label: 'Make a weekly list', question: 'Make a one-week grocery list for two people with quantities and units.' },
  { label: 'Find a cheaper swap', question: 'What are affordable swaps for salmon in a weeknight dinner?' },
];
type Exchange = { question: string; result?: AssistantResponse };

function catalogueMessage(result: AssistantResponse) {
  if (result.mode === 'assistant') return result.catalogue === 'unavailable' ? 'We couldn’t verify catalogue products just now.' : '';
  const status = result.reason === 'daily-limit' ? 'The assistant has reached its daily limit.' :
    result.reason === 'provider-busy' ? 'The assistant is busy right now.' :
      result.reason === 'provider-timeout' ? 'The assistant took too long to reply.' :
        result.reason === 'invalid-response' ? 'The assistant couldn’t provide a verified reply.' : 'The assistant is temporarily unavailable.';
  return result.products.length ? status + ' Here are verified catalogue suggestions.' :
    status + ' No matching products were found in the catalogue.';
}

export default function GroceryAssistant({ open, search, onClose }: { open: boolean; search?: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const latest = useRef<HTMLDivElement>(null);
  const request = useRef<AbortController>(null);
  const [draft, setDraft] = useState('');
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AssistantError>();
  const [retryAt, setRetryAt] = useState(0);
  const lastQuestion = exchanges.at(-1)?.question;
  const lastResult = exchanges.at(-1)?.result;
  const shopPath = '/shop' + (search ?? '');

  useEffect(() => {
    const node = dialog.current;
    if (open && node && !node.open) {
      node.showModal();
      field.current?.focus();
    } else if (!open && node?.open) node.close();
  }, [open]);

  useEffect(() => () => request.current?.abort(), []);

  useEffect(() => {
    if (open && exchanges.length) latest.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, [exchanges, open, error, busy]);

  useEffect(() => {
    if (!retryAt) return;
    const timer = window.setTimeout(() => setRetryAt(0), Math.max(0, retryAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [retryAt]);

  function clear() {
    request.current?.abort();
    request.current = null;
    setBusy(false);
    setDraft('');
    setExchanges([]);
    setError(undefined);
    field.current?.focus();
  }

  async function send(question: string, retry = false) {
    question = question.trim();
    if (!question || question.length > assistantMessageLimit || request.current || retryAt) return;
    const previous = (retry ? exchanges.slice(0, -1) : exchanges).filter(({ result }) => result);
    const history = previous.slice(-3).flatMap(({ question: text, result }) => [
      { role: 'user' as const, text },
      ...(result?.mode === 'assistant' ? [{ role: 'assistant' as const, text: result.reply }] : []),
    ]);
    const controller = new AbortController();
    const deadline = AbortSignal.timeout(20_000);
    request.current = controller;
    setExchanges([...previous, { question, result: retry ? lastResult : undefined }]);
    setError(undefined);
    if (!retry) setDraft('');
    setBusy(true);
    field.current?.focus();
    try {
      const response = await askAssistant(assistantRequest(question, history, search ? new URLSearchParams(search) : undefined),
        AbortSignal.any([controller.signal, deadline]));
      if (!controller.signal.aborted) setExchanges([...previous, { question, result: response }]);
    } catch (failure) {
      if (controller.signal.aborted) return;
      const issue = deadline.aborted ? new AssistantError('request-timeout') :
        failure instanceof AssistantError ? failure : new AssistantError('request-failed');
      setError(issue);
      if (issue.retryAfter) setRetryAt(Date.now() + issue.retryAfter * 1000);
    } finally {
      if (request.current === controller) {
        request.current = null;
        setBusy(false);
      }
    }
  }

  function retryLatest() {
    if (lastQuestion) void send(lastQuestion, true);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void send(draft);
  }

  function enterToSend(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    void send(draft);
  }

  function backdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === dialog.current) onClose();
  }

  return (
    <dialog ref={dialog} className="assistant-dialog" aria-labelledby="assistant-title" onClick={backdrop}
      onClose={() => { if (open && !dialog.current?.open) onClose(); }}>
      <div className="assistant-panel">
        <header className="assistant-header">
          <span className="assistant-mark"><Leaf size={21} aria-hidden="true" /></span>
          <div className="assistant-heading">
            <h2 id="assistant-title">Ask GreenBasket</h2>
            {lastResult?.mode === 'assistant' && <p className="assistant-provider">{assistantReplyLabel(lastResult.reply)}</p>}
          </div>
          <button type="button" className="cart-close" aria-label="Close assistant" onClick={onClose}><X size={21} aria-hidden="true" /></button>
        </header>
        <div className="assistant-transcript" aria-label="Conversation" tabIndex={0}>
          {!exchanges.length && <div className="assistant-intro">
            <h3>What are you shopping for?</h3>
            <p>Plan meals, work out quantities or find a more affordable ingredient.</p>
            <div className="assistant-prompts">
              {prompts.map(({ label, question }) => (
                <button key={label} type="button" onClick={() => void send(question)} disabled={Boolean(retryAt)}>{label}</button>
              ))}
            </div>
          </div>}
          {exchanges.map(({ question, result }, index) => {
            const current = index === exchanges.length - 1;
            const notice = result ? catalogueMessage(result) : '';
            const canRetry = current && !error && result && (result.mode === 'catalogue' ?
              result.reason !== 'daily-limit' && result.reason !== 'assistant-unavailable' : result.catalogue === 'unavailable');
            const canBrowse = notice && !result?.products.length;
            return (
              <div className="assistant-exchange" key={index} ref={current ? latest : undefined}>
                <p className="assistant-question"><span className="sr-only">You: </span>{question}</p>
                {result && <div className="assistant-answer">
                  {result.mode === 'assistant' && <p className="assistant-reply"><span className="sr-only">GreenBasket: </span>{result.reply}</p>}
                  {notice && <p className="assistant-notice">{notice}</p>}
                  <AssistantProducts products={result.products} onVisit={onClose} />
                  {(canRetry || canBrowse) && <div className="assistant-recovery">
                    {canRetry && <button className="assistant-text-button" type="button"
                      disabled={busy || Boolean(retryAt)} onClick={retryLatest}>
                      {result.mode === 'assistant' ? 'Check catalogue again' : 'Try assistant again'}
                    </button>}
                    {canBrowse && <Link className="assistant-text-button" to={shopPath} onClick={onClose}>Browse the shop</Link>}
                  </div>}
                </div>}
                {current && busy && <p className="assistant-notice">Working on your question…</p>}
                {current && error && <div className="assistant-error">
                  <p role="alert">{error.message}</p>
                  <div className="assistant-recovery">
                    <button className="assistant-text-button" type="button" disabled={Boolean(retryAt)} onClick={retryLatest}>Try again</button>
                    {error.code === 'catalogue-unavailable' && !result && <Link className="assistant-text-button"
                      to={shopPath} onClick={onClose}>Browse the shop</Link>}
                  </div>
                </div>}
              </div>
            );
          })}
        </div>
        <div className="sr-only" role="status">
          {busy ? 'Working on your question.' : !error && lastResult ? 'GreenBasket’s reply is ready.' : ''}
        </div>
        <form className="assistant-compose" onSubmit={submit}>
          <div className="assistant-compose-heading">
            <label htmlFor="assistant-question">Your grocery question</label>
            {exchanges.length > 0 && <button className="assistant-text-button" type="button" onClick={clear}>Clear chat</button>}
          </div>
          <div className="assistant-input">
            <textarea id="assistant-question" ref={field} value={draft} maxLength={assistantMessageLimit} rows={2}
              placeholder={exchanges.length ? 'Ask a follow-up…' : 'What can I make with lentils?'}
              aria-describedby="assistant-privacy" onKeyDown={enterToSend} onChange={(event) => setDraft(event.currentTarget.value)} />
            <button className="assistant-send" type="submit" disabled={busy || Boolean(retryAt) || !draft.trim()}>
              <span>Send</span><ArrowUp size={18} aria-hidden="true" />
            </button>
          </div>
          <p id="assistant-privacy" className="assistant-privacy">Keep account and payment details out of chat.</p>
        </form>
      </div>
    </dialog>
  );
}
