
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Trash2, type LucideIcon } from 'lucide-react';

type FocusTarget = Pick<HTMLElement, 'focus' | 'isConnected'>;

export function cancelConfirmation(
  pending: boolean, dialog: Pick<HTMLDialogElement, 'close'> | null,
  invoker: FocusTarget, fallback: FocusTarget | null, onCancel: () => void,
) {
  if (pending) return;
  dialog?.close();
  onCancel();
  const focusTarget = invoker.isConnected ? invoker : fallback;
  focusTarget?.focus();
}

export function ConfirmDialog({
  title, children, pending, error, invoker, fallbackFocus, onCancel, onConfirm,
  confirmLabel = 'Delete product', pendingLabel = 'Deleting…', pendingStatus = 'Deleting product…',
  cancelLabel = 'Cancel', confirmTone = 'danger', icon: Icon = Trash2,
}: {
  title: string;
  children: ReactNode;
  pending: boolean;
  error?: string;
  invoker: HTMLButtonElement;
  fallbackFocus: () => HTMLElement | null;
  onCancel: () => void;
  onConfirm: () => void;
  confirmLabel?: string;
  pendingLabel?: string;
  pendingStatus?: string;
  cancelLabel?: string;
  confirmTone?: 'danger' | 'primary';
  icon?: LucideIcon;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    cancel.current?.focus();
    return () => element?.close();
  }, []);

  function dismiss() {
    cancelConfirmation(pending, dialog.current, invoker, fallbackFocus(), onCancel);
  }

  return (
    <dialog ref={dialog} className="manager-dialog" data-confirm-tone={confirmTone} aria-labelledby={titleId} aria-describedby={descriptionId}
      onCancel={(event) => { event.preventDefault(); dismiss(); }}>
      <div className="manager-dialog-body">
        <span className="manager-dialog-icon"><Icon size={23} aria-hidden="true" /></span>
        <h2 id={titleId}>{title}</h2>
        <p id={descriptionId}>{children}</p>
        {error && <p className="manager-delete-error" role="alert">{error}</p>}
        {pending && <span className="sr-only" role="status">{pendingStatus}</span>}
        <div className="manager-dialog-actions">
          <button type="button" className="manager-secondary" ref={cancel} disabled={pending} onClick={dismiss}>{cancelLabel}</button>
          <button type="button" className={confirmTone === 'primary' ? 'manager-primary' : 'manager-danger'} aria-disabled={pending} onClick={() => { if (!pending) onConfirm(); }}>
            {pending ? pendingLabel : confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
