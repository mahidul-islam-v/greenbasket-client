
import { useEffect, useId, useState } from 'react';
import { ImagePlus, Upload } from 'lucide-react';

const photoTypes = ['image/jpeg', 'image/png', 'image/webp'];

export function ImageUpload({ current, file, onChange, error, onError }: {
  current?: string;
  file?: File;
  onChange: (file?: File) => void;
  error?: string;
  onError: (error: string) => void;
}) {
  const id = useId();
  const [preview, setPreview] = useState<{ file: File; url: string }>();
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview({ file, url });
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const source = preview && file === preview.file ? preview.url : current;
  return (
    <div className="manager-image-picker">
      <div className="manager-image-preview">
        {source ? <img src={source} alt="Product photo preview" onError={() => onError('This photo could not be previewed. Choose another photo.')} />
          : <ImagePlus size={38} strokeWidth={1.5} aria-hidden="true" />}
      </div>
      <div className="manager-image-controls">
        <label className="manager-secondary manager-file-button" htmlFor={id}>
          <Upload size={17} aria-hidden="true" />{current || file ? 'Replace photo' : 'Choose photo'}
          <input className="sr-only" id={id} type="file" accept={photoTypes.join(',')} aria-invalid={Boolean(error)}
            aria-describedby={id + '-hint' + (error ? ' ' + id + '-error' : '')}
            onChange={(event) => {
              const chosen = event.currentTarget.files?.[0];
              event.currentTarget.value = '';
              if (!chosen) return;
              if (!photoTypes.includes(chosen.type) || chosen.size === 0 || chosen.size > 5 * 1024 * 1024) {
                onError('Choose a JPG, PNG or WebP photo no larger than 5 MB.');
                return;
              }
              onChange(chosen);
            }} />
        </label>
        {file && <button type="button" className="manager-secondary" onClick={() => onChange()}>Discard new photo</button>}
        {file && <span className="manager-image-filename">{file.name}</span>}
        <small id={id + '-hint'}>JPG, PNG or WebP, up to 5 MB.</small>
        {error && <small id={id + '-error'} className="manager-field-error" role="alert">{error}</small>}
      </div>
    </div>
  );
}
