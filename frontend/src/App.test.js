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
  expect(screen.getByText(/wander into the world of dreams/i)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /publish a dream/i })).toBeInTheDocument();
  expect(await screen.findByText(/be the first to share one/i)).toBeInTheDocument();
});
