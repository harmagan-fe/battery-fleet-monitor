import type { ApiError } from '@bfm/shared';

export class RequestError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, init);
  if (!response.ok) {
    // A proxy in front of the API may answer with HTML, so the body is not guaranteed to be JSON.
    const body = (await response.json().catch(() => null)) as ApiError | null;
    throw new RequestError(response.status, body?.error?.message ?? 'The server did not respond');
  }
  return response.json() as Promise<T>;
}
