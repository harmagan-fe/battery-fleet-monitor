import { useLive } from '../api/live-context';

export function ConnectionStatus() {
  const { connection, paused, setPaused } = useLive();
  const state = paused ? 'paused' : connection;
  const label = {
    connecting: 'Connecting',
    live: 'Live',
    reconnecting: 'Connection lost, reconnecting',
    paused: 'Updates paused',
  }[state];

  return (
    <div className="connection">
      <span className="connection__state" role="status">
        <span className={`connection__dot connection__dot--${state}`} aria-hidden="true" />
        {label}
      </span>
      <button type="button" className="button button--header" onClick={() => setPaused(!paused)}>
        {paused ? 'Resume updates' : 'Pause updates'}
      </button>
    </div>
  );
}
