import type {
  Alert,
  AlertState,
  BatteryDetail,
  BatterySummary,
  History,
  HistoryRange,
  ListResponse,
} from '@bfm/shared';
import { QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RequestError, request } from './client';
import { useLive } from './live-context';

export const queryKeys = {
  batteries: ['batteries'] as const,
  battery: (id: string) => ['battery', id] as const,
  history: (id: string, range: HistoryRange) => ['history', id, range] as const,
  alerts: ['alerts'] as const,
};

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // Retrying a 4xx cannot help: the same request gets the same answer.
        retry: (failures, error) =>
          failures < 2 && !(error instanceof RequestError && error.status < 500),
      },
    },
  });
}

export function useBatteries() {
  return useQuery({
    queryKey: queryKeys.batteries,
    queryFn: async () => (await request<ListResponse<BatterySummary>>('/batteries')).items,
  });
}

export function useBattery(id: string) {
  return useQuery({
    queryKey: queryKeys.battery(id),
    queryFn: () => request<BatteryDetail>(`/batteries/${encodeURIComponent(id)}`),
  });
}

export function useHistory(id: string, range: HistoryRange) {
  const { paused } = useLive();
  return useQuery({
    queryKey: queryKeys.history(id, range),
    queryFn: () => request<History>(`/batteries/${encodeURIComponent(id)}/readings?range=${range}`),
    // A new bucket is the only thing worth refetching for; live values arrive separately.
    refetchInterval: (query) =>
      !paused && query.state.data ? query.state.data.bucketSeconds * 1000 : false,
    // While a new range loads, keep the old chart instead of flashing a spinner.
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === id ? previous : undefined,
  });
}

export function useAlerts(filter: { state?: AlertState; batteryId?: string }) {
  const params = new URLSearchParams({ limit: '200', ...filter });
  return useQuery({
    queryKey: [...queryKeys.alerts, filter],
    queryFn: async () => (await request<ListResponse<Alert>>(`/alerts?${params}`)).items,
  });
}

export function useAcknowledgeAlert() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (alert: Alert) =>
      request<Alert>(`/alerts/${alert.id}/acknowledge`, { method: 'POST' }),
    // Also after a failure: "already resolved" means this list is out of date.
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.alerts }),
  });
}
