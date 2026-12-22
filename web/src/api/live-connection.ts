export type ConnectionState = 'connecting' | 'live' | 'reconnecting';

const FIRST_RETRY_MS = 1_000;
const MAX_RETRY_MS = 15_000;
/** The server sends something at least every 10 s, so 25 s of silence means a dead connection. */
const SILENCE_LIMIT_MS = 25_000;

interface LiveConnectionOptions {
  url: string;
  events: string[];
  onEvent: (name: string, data: unknown) => void;
  onStateChange: (state: ConnectionState) => void;
}

/**
 * EventSource with its own reconnect logic.
 * The built-in reconnect gives up for good after an HTTP error (for example a 502 while the
 * server restarts), and it cannot see a connection that is open but silent.
 */
export function openLiveConnection(options: LiveConnectionOptions): () => void {
  let source: EventSource;
  let retryTimer: ReturnType<typeof setTimeout>;
  let silenceTimer: ReturnType<typeof setTimeout>;
  let failures = 0;

  function connect() {
    source = new EventSource(options.url);
    source.onopen = () => {
      failures = 0;
      restartSilenceTimer();
      options.onStateChange('live');
    };
    source.onerror = reconnect;
    source.addEventListener('ping', restartSilenceTimer);
    for (const name of options.events) {
      source.addEventListener(name, (event) => {
        restartSilenceTimer();
        options.onEvent(name, JSON.parse(event.data));
      });
    }
  }

  function reconnect() {
    source.close();
    clearTimeout(silenceTimer);
    options.onStateChange('reconnecting');
    const delay = Math.min(FIRST_RETRY_MS * 2 ** failures, MAX_RETRY_MS);
    failures += 1;
    // Up to 30 % extra, so many clients do not all come back in the same instant.
    retryTimer = setTimeout(connect, delay * (1 + Math.random() * 0.3));
  }

  function restartSilenceTimer() {
    clearTimeout(silenceTimer);
    silenceTimer = setTimeout(reconnect, SILENCE_LIMIT_MS);
  }

  options.onStateChange('connecting');
  connect();

  return () => {
    source.close();
    clearTimeout(retryTimer);
    clearTimeout(silenceTimer);
  };
}
