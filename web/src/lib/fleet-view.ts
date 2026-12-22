import type { BatteryStatus, BatterySummary } from '@bfm/shared';

export const SORT_KEYS = ['id', 'site', 'status', 'soc', 'temperature', 'voltage', 'soh'] as const;
export type SortKey = (typeof SORT_KEYS)[number];
export type SortDirection = 'asc' | 'desc';

export interface FleetView {
  search: string;
  status: BatteryStatus | null;
  site: string | null;
  sort: SortKey;
  direction: SortDirection;
}

const SEVERITY_RANK: Record<BatteryStatus, number> = { normal: 0, warning: 1, critical: 2 };

function sortValue(battery: BatterySummary, key: SortKey): string | number | null {
  switch (key) {
    case 'id':
      return battery.id;
    case 'site':
      return battery.site;
    case 'status':
      return SEVERITY_RANK[battery.status];
    case 'soc':
      return battery.latest?.socPct ?? null;
    case 'temperature':
      return battery.latest?.temperatureC ?? null;
    case 'voltage':
      return battery.latest?.voltageV ?? null;
    case 'soh':
      return battery.latest?.sohPct ?? null;
  }
}

function compare(a: BatterySummary, b: BatterySummary, view: FleetView): number {
  const left = sortValue(a, view.sort);
  const right = sortValue(b, view.sort);
  const byId = a.id.localeCompare(b.id);

  // Batteries without data go last in both directions.
  if (left === null || right === null) {
    return Number(left === null) - Number(right === null) || byId;
  }
  const order =
    typeof left === 'number' && typeof right === 'number'
      ? left - right
      : String(left).localeCompare(String(right));
  return (view.direction === 'asc' ? order : -order) || byId;
}

export function applyFleetView(batteries: BatterySummary[], view: FleetView): BatterySummary[] {
  const search = view.search.trim().toLowerCase();
  return batteries
    .filter(
      (battery) =>
        (view.status === null || battery.status === view.status) &&
        (view.site === null || battery.site === view.site) &&
        (battery.id.toLowerCase().includes(search) || battery.model.toLowerCase().includes(search)),
    )
    .sort((a, b) => compare(a, b, view));
}

export function countByStatus(batteries: BatterySummary[]): Record<BatteryStatus, number> {
  const counts = { normal: 0, warning: 0, critical: 0 };
  for (const { status } of batteries) counts[status] += 1;
  return counts;
}

/** The view lives in the URL, so a filtered list can be bookmarked and survives a reload. */
export function readFleetView(params: URLSearchParams): FleetView {
  const status = params.get('status');
  const sort = SORT_KEYS.find((key) => key === params.get('sort')) ?? 'status';
  return {
    search: params.get('q') ?? '',
    status: status === 'normal' || status === 'warning' || status === 'critical' ? status : null,
    site: params.get('site'),
    sort,
    // Worst first by default; every other column starts ascending.
    direction:
      params.get('dir') === 'desc' || (sort === 'status' && !params.has('dir')) ? 'desc' : 'asc',
  };
}
