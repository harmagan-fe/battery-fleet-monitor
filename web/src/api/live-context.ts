import { createContext, useContext } from 'react';
import type { ConnectionState } from './live-connection';

interface LiveContextValue {
  connection: ConnectionState;
  paused: boolean;
  setPaused: (paused: boolean) => void;
}

export const LiveContext = createContext<LiveContextValue>({
  connection: 'connecting',
  paused: false,
  setPaused: () => {},
});

export const useLive = () => useContext(LiveContext);
