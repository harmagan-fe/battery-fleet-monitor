import type { BatteryDetail, BatterySummary } from '@bfm/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { openLiveConnection } from './live-connection';
import type { ConnectionState } from './live-connection';
import { LiveContext } from './live-context';
import { queryKeys } from './queries';

/**
 * Writes live events into the query cache.
 * Pages only read queries, so they do not know whether data came from REST or the stream.
 */
export function LiveProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [connection, setConnection] = useState<ConnectionState>('connecting');
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    // Pausing closes the stream: there is no point in receiving data nobody sees.
    if (paused) return;

    // Events sent while we were away are lost, so a new connection starts with fresh data.
    let missedEvents = false;

    return openLiveConnection({
      url: '/api/stream',
      events: ['batteries', 'alerts'],
      onStateChange(state) {
        setConnection(state);
        if (state === 'reconnecting') missedEvents = true;
        if (state === 'live' && missedEvents) {
          missedEvents = false;
          void queryClient.invalidateQueries();
        }
      },
      onEvent(name, data) {
        if (name === 'alerts') {
          void queryClient.invalidateQueries({ queryKey: queryKeys.alerts });
          return;
        }
        const batteries = data as BatterySummary[];
        queryClient.setQueryData(queryKeys.batteries, batteries);
        for (const battery of batteries) {
          // Returns undefined for batteries nobody has opened, which leaves the cache untouched.
          queryClient.setQueryData<BatteryDetail>(
            queryKeys.battery(battery.id),
            (current) => current && { ...current, ...battery },
          );
        }
      },
    });
  }, [paused, queryClient]);

  const value = useMemo(
    () => ({
      connection,
      paused,
      setPaused(next: boolean) {
        setPaused(next);
        if (!next) void queryClient.invalidateQueries();
      },
    }),
    [connection, paused, queryClient],
  );

  return <LiveContext value={value}>{children}</LiveContext>;
}
