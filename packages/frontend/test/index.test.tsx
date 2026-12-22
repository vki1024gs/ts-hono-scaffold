import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { HomePage } from '../src/pages/HomePage';
import { App } from '../src/App';
import { api, ApiError } from '../src/api';
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '/');
});
const empty = { items: [], total: 0, page: 1, limit: 100, hasMore: false };
test('load failure offers retry and then shows the empty state', async () => {
  vi.spyOn(api.items, 'list')
    .mockRejectedValueOnce(
      new ApiError(500, 'INTERNAL_ERROR', 'Failed', 'test-id'),
    )
    .mockResolvedValue(empty);
  render(<HomePage />);
  expect(screen.getByRole('status').textContent).toContain('Loading');
  expect((await screen.findByRole('alert')).textContent).toContain('test-id');
  fireEvent.click(screen.getByText('Retry loading'));
  await screen.findByText(/No items yet/);
});
test('write failure preserves input and permits a successful second submission', async () => {
  vi.spyOn(api.items, 'list').mockResolvedValue(empty);
  const create = vi
    .spyOn(api.items, 'create')
    .mockRejectedValueOnce(new Error('Write failed'))
    .mockResolvedValue({
      id: 'one',
      name: 'Alpha',
      createdAt: '2026-01-01T00:00:00.000Z',
    });
  render(<HomePage />);
  await screen.findByText(/No items yet/);
  fireEvent.change(screen.getByLabelText('New item'), {
    target: { value: 'Alpha' },
  });
  fireEvent.click(screen.getByText('Add item'));
  await screen.findByText('Add item failed');
  expect(screen.getByRole('alert').textContent).not.toContain('Write failed');
  expect((screen.getByLabelText('New item') as HTMLInputElement).value).toBe(
    'Alpha',
  );
  fireEvent.click(screen.getByText('Add item'));
  await waitFor(() => expect(create).toHaveBeenCalledTimes(2));
  await waitFor(() =>
    expect((screen.getByLabelText('New item') as HTMLInputElement).value).toBe(
      '',
    ),
  );
});
test('unknown page has a recovery link', () => {
  window.history.replaceState(null, '', '/missing');
  render(<App />);
  expect(screen.getByRole('heading').textContent).toBe('Page not found');
  expect(screen.getByText('Return home').getAttribute('href')).toBe('/');
});

test('failed writes can be investigated and refreshed without replaying the action', async () => {
  const clipboard = vi.fn().mockResolvedValue(undefined);
  const old = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: clipboard },
  });
  try {
    vi.spyOn(api.items, 'list').mockResolvedValue(empty);
    const create = vi
      .spyOn(api.items, 'create')
      .mockRejectedValue(
        new ApiError(
          500,
          'INTERNAL_ERROR',
          'private-value',
          'trace-42',
          'EACCES',
        ),
      );
    render(<HomePage />);
    await screen.findByText(/No items yet/);
    fireEvent.change(screen.getByLabelText('New item'), {
      target: { value: 'private-input' },
    });
    fireEvent.click(screen.getByText('Add item'));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('may have taken effect');
    expect(alert.textContent).toContain('Access denied');
    fireEvent.click(screen.getByText('Diagnostic details'));
    fireEvent.click(screen.getByText('Copy diagnostics'));
    await screen.findByText('Diagnostics copied.');
    const text = clipboard.mock.calls[0][0];
    expect(text).toContain('POST /api/items');
    expect(text).toContain('trace-42');
    expect(text).not.toContain('private');
    fireEvent.click(screen.getByText('Refresh list'));
    await screen.findByText(/Recent errors/);
    expect(screen.getByText(/trace-42/, { selector: 'pre' })).toBeTruthy();
    expect(create).toHaveBeenCalledTimes(1);
  } finally {
    if (old) Object.defineProperty(navigator, 'clipboard', old);
    else Reflect.deleteProperty(navigator, 'clipboard');
  }
});
