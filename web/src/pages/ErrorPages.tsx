import { Link, useRouteError } from 'react-router';
import { PageHeading } from '../components/PageHeading';

export function NotFoundPage() {
  return (
    <>
      <PageHeading title="Page not found" />
      <p>
        There is nothing at this address. <Link to="/">Go to the fleet overview</Link>.
      </p>
    </>
  );
}

/** Shown when a page throws while rendering, or its code fails to download. */
export function CrashPage() {
  const error = useRouteError();
  return (
    <main id="main">
      <h1>This page could not be shown</h1>
      <p>{error instanceof Error ? error.message : 'An unexpected error occurred.'}</p>
      <button type="button" className="button" onClick={() => window.location.reload()}>
        Reload the page
      </button>
    </main>
  );
}
