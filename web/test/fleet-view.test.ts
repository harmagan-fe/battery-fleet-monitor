import type { BatterySummary } from '@bfm/shared';
import { describe, expect, it } from 'vitest';
import { applyFleetView, countByStatus, readFleetView } from '../src/lib/fleet-view';
import { battery } from './fixtures';

const fleet: BatterySummary[] = [
  battery({ id: 'BAT-001', site: 'North Depot' }, { socPct: 80 }),
  battery({ id: 'BAT-002', site: 'Harbor Yard', status: 'critical' }, { socPct: 9 }),
  battery({ id: 'BAT-003', site: 'North Depot', status: 'warning' }, { socPct: 100 }),
  { ...battery({ id: 'BAT-004', site: 'Harbor Yard' }), latest: null },
];
const ids = (query: string) =>
  applyFleetView(fleet, readFleetView(new URLSearchParams(query))).map(({ id }) => id);

describe('fleet view', () => {
  it('shows the worst batteries first by default', () => {
    expect(ids('')).toEqual(['BAT-002', 'BAT-003', 'BAT-001', 'BAT-004']);
  });

  it('sorts numbers as numbers and keeps batteries without data last', () => {
    expect(ids('sort=soc')).toEqual(['BAT-002', 'BAT-001', 'BAT-003', 'BAT-004']);
    expect(ids('sort=soc&dir=desc')).toEqual(['BAT-003', 'BAT-001', 'BAT-002', 'BAT-004']);
  });

  it('combines filters', () => {
    expect(ids('site=North Depot&status=warning')).toEqual(['BAT-003']);
    expect(ids('q=bat-00&site=Harbor Yard')).toEqual(['BAT-002', 'BAT-004']);
  });

  it('ignores values in the URL that it does not know', () => {
    expect(ids('sort=color&status=purple')).toEqual(ids(''));
  });

  it('counts batteries by status', () => {
    expect(countByStatus(fleet)).toEqual({ normal: 2, warning: 1, critical: 1 });
  });
});
