import type { ReactNode } from 'react';

export function PageLoading({ label = 'Loading' }: { label?: string }) {
  return (
    <p className="state-message" role="status">
      <span className="spinner" aria-hidden="true" />
      {label}…
    </p>
  );
}

export function EmptyMessage({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="state-message">
      <p className="state-message__title">{title}</p>
      {children}
    </div>
  );
}

interface ErrorMessageProps {
  title: string;
  error: Error;
  onRetry?: () => void;
}

export function ErrorMessage({ title, error, onRetry }: ErrorMessageProps) {
  return (
    <div className="state-message" role="alert">
      <p className="state-message__title">{title}</p>
      <p>{error.message}</p>
      {onRetry && (
        <button type="button" className="button" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
