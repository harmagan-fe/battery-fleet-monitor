import type { SortDirection } from '../lib/fleet-view';

interface SortableHeaderProps {
  label: string;
  /** null when the table is sorted by another column */
  direction: SortDirection | null;
  numeric?: boolean;
  onSort: () => void;
}

export function SortableHeader({ label, direction, numeric, onSort }: SortableHeaderProps) {
  const ariaSort = direction && (direction === 'asc' ? 'ascending' : 'descending');
  return (
    <th scope="col" aria-sort={ariaSort ?? undefined} className={numeric ? 'numeric' : undefined}>
      <button type="button" className="sort-button" onClick={onSort}>
        {label}
        <span className="sort-button__arrow" aria-hidden="true">
          {direction === 'asc' ? '▲' : direction === 'desc' ? '▼' : ''}
        </span>
      </button>
    </th>
  );
}
