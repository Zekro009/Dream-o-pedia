import { render, screen } from '@testing-library/react';
import App from './App';

beforeEach(() => {
  global.fetch = jest.fn(() =>
    Promise.resolve({
      ok: true,
      status: 200,
      json: () => Promise.resolve({ count: 0, next: null, previous: null, results: [], emotions: [], sleep_types: [], visibility: [], popular_tags: [], themes: [] }),
    })
  );
});

test('renders the explore page with navigation', async () => {
  render(<App />);
  expect(await screen.findByText(/last night, someone dreamt/i)).toBeInTheDocument();
  expect(screen.getAllByRole('link', { name: /share a dream/i }).length).toBeGreaterThan(0);
  expect(await screen.findByText(/yours could be the first/i)).toBeInTheDocument();
});
