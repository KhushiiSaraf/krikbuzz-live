import { useEffect, useState } from 'react';

export default function App() {
  const [health, setHealth] = useState('loading');

  useEffect(() => {
    const controller = new AbortController();

    fetch('/api/health', { signal: controller.signal })
      .then((response) => {
        if (!response.ok) {
          throw new Error('Health check failed');
        }
        return response.json();
      })
      .then((body) => {
        setHealth(body.status === 'ok' ? 'ok' : 'error');
      })
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setHealth('error');
        }
      });

    return () => controller.abort();
  }, []);

  const label =
    health === 'loading' ? 'Checking…' : health === 'ok' ? 'ok' : 'unreachable';

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 py-16">
      <p className="text-sm font-medium tracking-wide text-emerald-700">Krikbuzz Live</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-stone-900">
        Match centre
      </h1>
      <p className="mt-3 text-base leading-relaxed text-stone-600">
        The web app and the API are separate processes. This screen only checks that
        the API is reachable.
      </p>
      <p className="mt-8 text-sm text-stone-500" role="status">
        API: {label}
      </p>
    </main>
  );
}
