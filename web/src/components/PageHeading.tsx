import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { useLocation } from 'react-router';

/**
 * Sets the page title and moves focus to the heading after navigation.
 * A single-page app does not reload, so without this a screen reader stays silent.
 */
export function PageHeading({ title, children }: { title: string; children?: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const { pathname, key } = useLocation();
  const isFirstPage = key === 'default';

  useEffect(() => {
    document.title = `${title} | Battery Fleet Monitor`;
  }, [title]);

  useEffect(() => {
    if (!isFirstPage) ref.current?.focus();
    // Only a new path is a new page. Filters change the URL too, and must not steal focus.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  return (
    <div className="page-heading">
      <h1 ref={ref} tabIndex={-1}>
        {title}
      </h1>
      {children}
    </div>
  );
}
