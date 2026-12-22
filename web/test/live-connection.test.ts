import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openLiveConnection } from '../src/api/live-connection';
import type { ConnectionState } from '../src/api/live-connection';

class FakeEventSource extends EventTarget {
  static instances: FakeEventSource[] = [];
  onopen: (() => void) | null = null;
  onerror: (() => void) | null = null;
  closed = false;

  constructor() {
    super();
    FakeEventSource.instances.push(this);
  }

  emit(name: string, data: unknown) {
    this.dispatchEvent(new MessageEvent(name, { data: JSON.stringify(data) }));
  }

  close() {
    this.closed = true;
  }
}

const sources = FakeEventSource.instances;
const latest = () => sources.at(-1)!;

describe('openLiveConnection', () => {
  let states: ConnectionState[];
  let onEvent: ReturnType<typeof vi.fn<(name: string, data: unknown) => void>>;
  let close: () => void;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0);
    vi.stubGlobal('EventSource', FakeEventSource);
    sources.length = 0;
    states = [];
    onEvent = vi.fn();
    close = openLiveConnection({
      url: '/stream',
      events: ['batteries'],
      onEvent,
      onStateChange: (state) => states.push(state),
    });
  });

  afterEach(() => {
    close();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('passes parsed events on', () => {
    latest().onopen!();
    latest().emit('batteries', [1, 2]);
    expect(onEvent).toHaveBeenCalledWith('batteries', [1, 2]);
  });

  it('waits longer after each failure and starts over once connected', () => {
    latest().onerror!();
    vi.advanceTimersByTime(999);
    expect(sources).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(sources).toHaveLength(2);

    latest().onerror!();
    vi.advanceTimersByTime(1000);
    expect(sources).toHaveLength(2);
    vi.advanceTimersByTime(1000);
    expect(sources).toHaveLength(3);

    latest().onopen!();
    latest().onerror!();
    vi.advanceTimersByTime(1000);
    expect(sources).toHaveLength(4);
    expect(states).toEqual(['connecting', 'reconnecting', 'reconnecting', 'live', 'reconnecting']);
  });

  it('reconnects when an open connection goes silent', () => {
    latest().onopen!();
    vi.advanceTimersByTime(20_000);
    latest().emit('ping', {});
    vi.advanceTimersByTime(20_000);
    expect(states.at(-1)).toBe('live');
    vi.advanceTimersByTime(5_000);
    expect(states.at(-1)).toBe('reconnecting');
    expect(sources[0]!.closed).toBe(true);
  });

  it('stops for good when closed', () => {
    latest().onerror!();
    close();
    vi.advanceTimersByTime(60_000);
    expect(sources).toHaveLength(1);
  });
});
