
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ImageUpload } from './ImageUpload';
import {
  InventoryError, getProductDraft, inventoryRequest, managerLoginDestination, productPatch, productPayload,
  storePath, validateProductDraft, type InventoryProduct, type ManagerStore, type ProductDraft, type ProductPatch, type ProductPayload,
} from '../lib/inventory';

type FieldErrors = Record<string, string>;

function Field({ label, name, error, children }: {
  label: string;
  name: string;
  error?: string;
  children: (attributes: { id: string; 'aria-invalid': boolean; 'aria-describedby'?: string }) => ReactNode;
}) {
  const id = useId() + '-' + name;
  return (
    <div className="manager-field">
      <label htmlFor={id}>{label}</label>
      {children({ id, 'aria-invalid': Boolean(error), 'aria-describedby': error ? id + '-error' : undefined })}
      {error && <small className="manager-field-error" id={id + '-error'}>{error}</small>}
    </div>
  );
}

type FormProps = ManagerStore & (
  | { product?: undefined; save: (payload: ProductPayload, signal: AbortSignal) => Promise<void> }
  | { product: InventoryProduct; save: (payload: ProductPatch, signal: AbortSignal) => Promise<void>; reload: () => void }
);

export function ProductForm(props: FormProps) {
  const { store, categories, product } = props;
  const [draft, setDraft] = useState(() => getProductDraft(product));
  const [fields, setFields] = useState<FieldErrors>({});
  const [file, setFile] = useState<File>();
  const [stage, setStage] = useState<'upload' | 'save'>();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [status, setStatus] = useState<number>();
  const [conflict, setConflict] = useState(false);
  const { pathname } = useLocation();
  const uploaded = useRef<{ file: File; url: string }>(null);
  const operation = useRef<AbortController | null>(null);
  const errorSummary = useRef<HTMLParagraphElement>(null);
  const selectedCategory = product?.category;
  const categoryExists = categories.some(({ slug }) => slug === selectedCategory);

  useEffect(() => () => operation.current?.abort(), []);
  useEffect(() => { if (error) errorSummary.current?.focus(); }, [error]);

  function update<K extends keyof ProductDraft>(field: K, value: ProductDraft[K]) {
    setDraft((current) => ({ ...current, [field]: value }));
    setNotice('');
    setFields((current) => ({ ...current, [field]: '' }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (operation.current) return;

    setStatus(undefined);
    setConflict(false);
    setNotice('');
    const nextFields = validateProductDraft(draft, categories, product, Boolean(file));
    setFields(nextFields);
    if (Object.keys(nextFields).length) {
      setError('Check the highlighted fields.');
      return;
    }
    setError('');

    const controller = new AbortController();
    operation.current = controller;
    try {
      let imageUrl = product?.imageUrl ?? '';
      if (file) {
        if (uploaded.current?.file === file) imageUrl = uploaded.current.url;
        else {
          setStage('upload');
          const form = new FormData();
          form.append('image', file);
          const result = await inventoryRequest<{ imageUrl: string }>('/uploads', { method: 'POST', body: form, signal: controller.signal });
          uploaded.current = { file, url: result.imageUrl };
          imageUrl = result.imageUrl;
        }
      }
      if (controller.signal.aborted) return;
      if (props.product) {
        const patch = productPatch(draft, props.product, imageUrl);
        if (!Object.keys(patch).length) {
          setNotice('No changes to save.');
          return;
        }
        setStage('save');
        await props.save(patch, controller.signal);
      } else {
        setStage('save');
        await props.save(productPayload(draft, imageUrl), controller.signal);
      }
    } catch (failure) {
      if (controller.signal.aborted) return;
      if (failure instanceof InventoryError) {
        setFields(failure.fields);
        setStatus(failure.status);
        setConflict(failure.code === 'INVENTORY_CHANGED');
        setError(failure.message);
      } else {
        setError('The product could not be saved. Try again.');
      }
    } finally {
      if (operation.current === controller) operation.current = null;
      if (!controller.signal.aborted) setStage(undefined);
    }
  }

  return (
    <form className="manager-form" onSubmit={submit} noValidate aria-busy={Boolean(stage)}>
      {error && <div className="manager-form-error">
        <p ref={errorSummary} role="alert" tabIndex={-1}>{error}</p>
        {status === 401 && <Link className="manager-secondary" to={managerLoginDestination(pathname)}>Log in</Link>}
        {status === 403 && <Link className="manager-secondary" to="/dashboard">Back to dashboard</Link>}
        {conflict && props.product && <button className="manager-secondary" type="button" onClick={props.reload}>Reload product</button>}
      </div>}
      <fieldset className="manager-form-panel" disabled={Boolean(stage)}>
        <legend>Product details</legend>
        <p className="manager-form-note">Assigned store <strong>{store.name}</strong></p>
        <div className="manager-form-grid">
          <Field label="Product name" name="name" error={fields.name}>{(attrs) =>
            <input {...attrs} required={!product} maxLength={120} value={draft.name} onChange={(event) => update('name', event.target.value)} />}</Field>
          <Field label="Category" name="category" error={fields.category}>{(attrs) =>
            <select {...attrs} required={!product} value={draft.category} onChange={(event) => update('category', event.target.value)}>
              <option value="">Choose a category</option>
              {selectedCategory && !categoryExists && <option value={selectedCategory}>{selectedCategory}</option>}
              {categories.map(({ slug, name }) => <option key={slug} value={slug}>{name}</option>)}
            </select>}</Field>
          <div className="manager-field-wide">
            <Field label="Description" name="description" error={fields.description}>{(attrs) =>
              <textarea {...attrs} required={!product} maxLength={2000} rows={4} value={draft.description} onChange={(event) => update('description', event.target.value)} />}</Field>
          </div>
          <Field label="Unit" name="unit" error={fields.unit}>{(attrs) =>
            <input {...attrs} required={!product} maxLength={48} placeholder="e.g. 500 g or 1 loaf" value={draft.unit} onChange={(event) => update('unit', event.target.value)} />}</Field>
          <Field label="Price (BDT)" name="price" error={fields.price}>{(attrs) =>
            <input {...attrs} required={!product} type="number" min={product ? 0 : .01} max="1000000000" step={product ? 'any' : '.01'} inputMode="decimal" value={draft.price} onChange={(event) => update('price', event.target.value)} />}</Field>
          <Field label="Stock quantity" name="stock" error={fields.stock}>{(attrs) =>
            <input {...attrs} required={!product} type="number" min="0" max={Number.MAX_SAFE_INTEGER} step="1" inputMode="numeric" value={draft.stock} onChange={(event) => update('stock', event.target.value)} />}</Field>
        </div>
      </fieldset>
      <fieldset className="manager-form-panel" disabled={Boolean(stage)}>
        <legend>Product photo</legend>
        <ImageUpload current={product?.imageUrl} file={file} error={fields.imageUrl}
          onChange={(next) => {
            setFile(next);
            setNotice('');
            setFields((previous) => ({ ...previous, imageUrl: '' }));
          }}
          onError={(message) => setFields((previous) => ({ ...previous, imageUrl: message }))} />
      </fieldset>
      <fieldset className="manager-form-panel" disabled={Boolean(stage)}>
        <legend>Discount &amp; visibility</legend>
        <div className="manager-checkboxes">
          <label><input type="checkbox" checked={draft.isActive} onChange={(event) => update('isActive', event.target.checked)} /> Active listing</label>
          <label><input type="checkbox" checked={draft.isFeatured} onChange={(event) => update('isFeatured', event.target.checked)} /> Featured product</label>
          <label><input type="checkbox" checked={draft.hasDiscount} onChange={(event) => update('hasDiscount', event.target.checked)} /> Set a timed discount</label>
        </div>
        {draft.hasDiscount && (
          <div className="manager-discount">
            <p className="manager-form-note">Discount times use the time zone of this device.</p>
            {fields.discount && <small className="manager-field-error">{fields.discount}</small>}
            <div className="manager-form-grid">
              <Field label="Sale price (BDT)" name="discountPrice" error={fields.discountPrice}>{(attrs) =>
                <input {...attrs} required type="number" min="0" max="1000000000" step={product ? 'any' : '.01'} inputMode="decimal" value={draft.discountPrice} onChange={(event) => update('discountPrice', event.target.value)} />}</Field>
              <Field label="Starts on" name="discountStartsAt" error={fields.discountStartsAt}>{(attrs) =>
                <input {...attrs} required type="datetime-local" step="any" value={draft.discountStartsAt} onChange={(event) => update('discountStartsAt', event.target.value)} />}</Field>
              <Field label="Ends on" name="discountEndsAt" error={fields.discountEndsAt}>{(attrs) =>
                <input {...attrs} required type="datetime-local" step="any" value={draft.discountEndsAt} onChange={(event) => update('discountEndsAt', event.target.value)} />}</Field>
            </div>
          </div>
        )}
      </fieldset>
      <div className="manager-form-actions">
        <button className="manager-primary" type="submit" disabled={Boolean(stage)}>{product ? 'Save changes' : 'Add product'}</button>
        {!stage && <Link className="manager-secondary" to={storePath}>Cancel</Link>}
        <span role="status">{stage === 'upload' ? 'Uploading photo…' : stage === 'save' ? 'Saving product…' : notice}</span>
      </div>
    </form>
  );
}
