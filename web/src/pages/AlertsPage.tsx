import type { Alert, AlertState } from '@bfm/shared';
import { useRef } from 'react';
import { useSearchParams } from 'react-router';
import { useAcknowledgeAlert, useAlerts } from '../api/queries';
import { AlertTable } from '../components/AlertTable';
import { ChoiceGroup } from '../components/ChoiceGroup';
import { PageHeading } from '../components/PageHeading';
import { EmptyMessage, ErrorMessage, PageLoading } from '../components/StateMessages';
import { METRICS } from '../lib/format';

const STATES: { value: AlertState; label: string; empty: string }[] = [
  { value: 'active', label: 'Active', empty: 'No active alerts. Everything has been looked at.' },
  { value: 'acknowledged', label: 'Acknowledged', empty: 'No acknowledged alerts are open' },
  { value: 'resolved', label: 'Resolved', empty: 'No alerts have been resolved yet' },
];

const describe = (alert: Alert) =>
  `${METRICS[alert.metric].label.toLowerCase()} alert for ${alert.batteryId}`;

/** The router's lazy loading looks for an export with exactly this name. */
export function Component() {
  const [params, setParams] = useSearchParams();
  const selected = STATES.find(({ value }) => value === params.get('state')) ?? STATES[0]!;
  const { data: alerts, error, refetch } = useAlerts({ state: selected.value });
  const acknowledge = useAcknowledgeAlert();
  const messageRef = useRef<HTMLParagraphElement>(null);

  function handleAcknowledge(alert: Alert) {
    // The row is about to disappear together with the focused button,
    // so focus moves to the message instead of falling back to the top of the page.
    acknowledge.mutate(alert, { onSettled: () => messageRef.current?.focus() });
  }

  return (
    <>
      <PageHeading title="Alerts" />
      <ChoiceGroup
        legend="Alert state"
        name="state"
        options={STATES}
        value={selected.value}
        onChange={(state) => {
          acknowledge.reset();
          setParams({ state }, { replace: true });
        }}
      />
      <p className="action-message" ref={messageRef} tabIndex={-1} role="status">
        {acknowledge.isSuccess && `Acknowledged ${describe(acknowledge.data)}.`}
        {acknowledge.isError &&
          `Could not acknowledge the ${describe(acknowledge.variables)}: ${acknowledge.error.message}.`}
      </p>
      {alerts ? (
        alerts.length > 0 ? (
          <AlertTable
            label={`${selected.label} alerts`}
            alerts={alerts}
            pendingId={acknowledge.isPending ? acknowledge.variables.id : undefined}
            onAcknowledge={handleAcknowledge}
          />
        ) : (
          <EmptyMessage title={selected.empty} />
        )
      ) : error ? (
        <ErrorMessage title="Could not load alerts" error={error} onRetry={() => refetch()} />
      ) : (
        <PageLoading label="Loading alerts" />
      )}
    </>
  );
}
