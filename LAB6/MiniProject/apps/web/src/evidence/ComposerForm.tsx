import { MEDIA_RULES } from '@s3t/contracts';
import { createContext, use, useEffect, useId, useMemo, useReducer, useRef } from 'react';
import type { FormEvent, ReactNode } from 'react';

import { useAuth } from '../auth/AuthProvider.tsx';
import { errorMessage } from '../lib/http.ts';
import { useLiveActions } from '../state/LiveProvider.tsx';
import { composerReducer, describeFileProblem, emptyComposer, isFinalRefusal, publish } from './composer.ts';
import type { Attempt, ComposerAction, ComposerConfig, ComposerState } from './composer.ts';

interface FormContextValue {
  id: string;
  config: ComposerConfig;
  state: ComposerState;
  dispatch: (action: ComposerAction) => void;
}

/** Every field reads and writes the one form state, so the fields need no props for it. */
const FormContext = createContext<FormContextValue | null>(null);

function useComposer(): FormContextValue {
  const value = use(FormContext);
  if (!value) throw new Error('Composer fields must be inside a ComposerForm.');
  return value;
}

function useField(name: string) {
  const { id, state } = useComposer();
  const error = state.errors[name];
  return {
    error,
    errorId: `${id}-${name}-error`,
    isBusy: state.phase !== 'editing',
    props: { id: `${id}-${name}`, name, 'aria-invalid': Boolean(error), 'aria-describedby': error && `${id}-${name}-error` },
  };
}

function FieldError({ id, error }: { id: string; error: string | undefined }) {
  return error ? (
    <p id={id} className="error">
      {error}
    </p>
  ) : null;
}

export function TextField({ name, label, rows = 1, maxLength }: { name: string; label: string; rows?: number; maxLength: number }) {
  const { state, dispatch } = useComposer();
  const { props, error, errorId, isBusy } = useField(name);
  const Control = rows > 1 ? 'textarea' : 'input';

  return (
    <>
      <label htmlFor={props.id}>{label}</label>
      <Control
        {...props}
        {...(rows > 1 ? { rows } : {})}
        required
        maxLength={maxLength}
        readOnly={isBusy}
        value={state.values[name] ?? ''}
        onChange={(event) => dispatch({ type: 'value-changed', name, value: event.currentTarget.value })}
      />
      <FieldError id={errorId} error={error} />
    </>
  );
}

export function SelectField({ name, label, children }: { name: string; label: string; children: ReactNode }) {
  const { state, dispatch } = useComposer();
  const { props, isBusy } = useField(name);

  return (
    <>
      <label htmlFor={props.id}>{label}</label>
      <select
        {...props}
        disabled={isBusy}
        value={state.values[name] ?? ''}
        onChange={(event) => dispatch({ type: 'value-changed', name, value: event.currentTarget.value })}
      >
        {children}
      </select>
    </>
  );
}

function MediaField() {
  const { config, state, dispatch } = useComposer();
  const { props, error, errorId, isBusy } = useField('file');
  const { file } = state;
  const { mimeTypes, formats, maxBytes } = MEDIA_RULES[config.kind];
  const inputRef = useRef<HTMLInputElement>(null);
  const previewUrl = useMemo(() => (file && !error ? URL.createObjectURL(file) : null), [file, error]);

  useEffect(() => () => void (previewUrl && URL.revokeObjectURL(previewUrl)), [previewUrl]);
  useEffect(() => {
    if (!file && inputRef.current) inputRef.current.value = '';
  }, [file]);

  return (
    <>
      <label htmlFor={props.id}>{config.kind === 'image' ? 'Image' : 'Video'}</label>
      <input
        {...props}
        ref={inputRef}
        type="file"
        required
        accept={mimeTypes.join(',')}
        disabled={isBusy}
        aria-describedby={error ? `${errorId} ${props.id}-hint` : `${props.id}-hint`}
        onChange={(event) => {
          const chosen = event.currentTarget.files?.[0] ?? null;
          dispatch({ type: 'file-chosen', file: chosen, error: chosen ? describeFileProblem(config.kind, chosen) : undefined });
        }}
      />
      <p id={`${props.id}-hint`} className="hint">
        {formats.join(', ').toUpperCase()}, up to {maxBytes / 1024 / 1024} MiB.
      </p>
      <FieldError id={errorId} error={error} />
      {previewUrl && (
        <figure className="preview">
          {config.kind === 'image' ? <img src={previewUrl} alt="Your selected file" /> : <video src={previewUrl} muted controls />}
          <figcaption className="hint">Preview. Not published yet.</figcaption>
        </figure>
      )}
    </>
  );
}

function Progress() {
  const { id, state } = useComposer();
  const { phase, progress, result } = state;
  return (
    <>
      {phase === 'uploading' && (
        <>
          <label htmlFor={`${id}-progress`}>Upload progress</label>
          <progress id={`${id}-progress`} max={100} value={progress}>
            {progress}%
          </progress>
        </>
      )}
      <p role="status" className="hint">
        {phase === 'uploading' && 'Uploading the file…'}
        {phase === 'saving' && 'Saving…'}
        {phase === 'editing' && result?.ok && result.message}
      </p>
      {result && !result.ok && (
        <p role="alert" className="error">
          {result.message}
        </p>
      )}
    </>
  );
}

export function ComposerForm({ config, children }: { config: ComposerConfig; children: ReactNode }) {
  const id = useId();
  const auth = useAuth();
  const { apply } = useLiveActions();
  const [state, dispatch] = useReducer(composerReducer, emptyComposer);
  const attemptRef = useRef<Attempt | null>(null);
  // Blocks a second submit fired before React renders the busy state.
  const busyRef = useRef(false);
  const unmountRef = useRef<AbortController | null>(null);
  const isBusy = state.phase !== 'editing';

  useEffect(() => {
    const controller = (unmountRef.current = new AbortController());
    return () => controller.abort();
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const signal = unmountRef.current?.signal;
    if (busyRef.current || !signal) return;

    const form = event.currentTarget;
    const { file } = state;
    // A field that was never touched counts as empty, not as missing.
    const names = [...new FormData(form).keys()].filter((name) => name !== 'file');
    const values = Object.fromEntries(names.map((name) => [name, state.values[name] ?? '']));
    const fields = config.fields.safeParse(values);
    const fileProblem = describeFileProblem(config.kind, file);
    if (!file || fileProblem || !fields.success) {
      const errors: Record<string, string> = fileProblem ? { file: fileProblem } : {};
      for (const issue of fields.error?.issues ?? []) errors[String(issue.path[0])] ??= issue.message;
      dispatch({ type: 'rejected', errors });
      form.querySelector<HTMLElement>(Object.keys(errors).map((name) => `[name="${name}"]`).join(','))?.focus();
      return;
    }

    busyRef.current = true;
    if (attemptRef.current?.file !== file) attemptRef.current = { clientRequestId: crypto.randomUUID(), file, publicId: null };
    try {
      apply([await publish(config, attemptRef.current, fields.data, dispatch, signal)]);
      attemptRef.current = null;
      dispatch({ type: 'published', message: config.successMessage });
    } catch (error: unknown) {
      if (isFinalRefusal(error)) attemptRef.current = null;
      dispatch({ type: 'failed', message: errorMessage(error) });
    } finally {
      busyRef.current = false;
    }
  }

  if (auth.status !== 'signed-in') {
    return (
      <section className="panel" aria-labelledby={`${id}-title`}>
        <h2 id={`${id}-title`}>{config.title}</h2>
        <p>Sign in at the top of the page to publish.</p>
      </section>
    );
  }

  return (
    <FormContext value={{ id, config, state, dispatch }}>
      <form className="panel form" onSubmit={handleSubmit} aria-labelledby={`${id}-title`} aria-busy={isBusy} noValidate>
        <h2 id={`${id}-title`}>{config.title}</h2>
        <MediaField />
        {children}
        <Progress />
        {/* aria-disabled instead of disabled keeps keyboard focus on the button while it works. */}
        <button type="submit" className="primary" aria-disabled={isBusy}>
          {isBusy ? 'Publishing…' : config.submitLabel}
        </button>
      </form>
    </FormContext>
  );
}
