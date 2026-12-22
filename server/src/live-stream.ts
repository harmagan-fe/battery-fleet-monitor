import type { ServerResponse } from 'node:http';

const PING_INTERVAL_MS = 10_000;
/** A client this far behind is dropped; it reconnects and gets fresh data. */
const MAX_BUFFERED_BYTES = 1_000_000;

/** Keeps the open Server-Sent Events responses and writes each event to all of them. */
export class LiveStream {
  readonly #clients = new Set<ServerResponse>();
  readonly #pingTimer: NodeJS.Timeout;

  constructor() {
    // Lets clients notice a dead connection even when there is no other traffic.
    this.#pingTimer = setInterval(() => this.send('ping', {}), PING_INTERVAL_MS);
    this.#pingTimer.unref();
  }

  get clientCount(): number {
    return this.#clients.size;
  }

  add(response: ServerResponse): void {
    response.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    });
    response.write('event: ping\ndata: {}\n\n');
    this.#clients.add(response);
    response.on('close', () => this.#clients.delete(response));
  }

  send(event: string, data: unknown): void {
    const message = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const client of this.#clients) {
      client.write(message);
      if (client.writableLength > MAX_BUFFERED_BYTES) client.destroy();
    }
  }

  close(): void {
    clearInterval(this.#pingTimer);
    for (const client of this.#clients) client.end();
  }
}
