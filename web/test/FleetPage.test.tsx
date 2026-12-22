import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createQueryClient } from '../src/api/queries';
import { FleetPage } from '../src/pages/FleetPage';
import { battery } from './fixtures';

const fleet = [
  battery({ id: 'BAT-001' }),
  battery({ id: 'BAT-002', site: 'Harbor Yard', status: 'critical' }),
];

function renderPage(respond: () => Response) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => respond()),
  );
  render(
    <QueryClientProvider client={createQueryClient()}>
      <MemoryRouter>
        <FleetPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const batteryIds = () =>
  screen.getAllByRole('rowheader').map((cell) => within(cell).getByRole('link').textContent);

afterEach(() => vi.unstubAllGlobals());

describe('FleetPage', () => {
  it('shows a loading state, then the batteries with the worst first', async () => {
    renderPage(() => Response.json({ items: fleet }));
    expect(screen.getByText(/Loading batteries/)).toBeTruthy();
    await screen.findByRole('table');
    expect(batteryIds()).toEqual(['BAT-002', 'BAT-001']);
  });

  it('filters by status, and offers a way out when nothing matches', async () => {
    const user = userEvent.setup();
    renderPage(() => Response.json({ items: fleet }));

    await user.click(await screen.findByRole('button', { name: /Critical/ }));
    expect(batteryIds()).toEqual(['BAT-002']);
    expect(screen.getByText('Showing 1 of 2 batteries')).toBeTruthy();

    await user.type(screen.getByRole('searchbox'), 'zzz');
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(batteryIds()).toHaveLength(2);
  });

  it('announces the sort direction', async () => {
    const user = userEvent.setup();
    renderPage(() => Response.json({ items: fleet }));
    await user.click(await screen.findByRole('button', { name: 'Battery' }));
    const header = screen.getByRole('columnheader', { name: 'Battery' });
    expect(header.getAttribute('aria-sort')).toBe('ascending');
    expect(batteryIds()).toEqual(['BAT-001', 'BAT-002']);
  });

  it('shows the server message on failure and recovers on retry', async () => {
    let failing = true;
    renderPage(() =>
      failing
        ? Response.json({ error: { code: 'x', message: 'Not allowed' } }, { status: 403 })
        : Response.json({ items: fleet }),
    );
    expect((await screen.findByRole('alert')).textContent).toContain('Not allowed');

    failing = false;
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('table')).toBeTruthy();
  });
});
