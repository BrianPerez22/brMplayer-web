'use client';

import dynamic from 'next/dynamic';

const App = dynamic(() => import('../App'), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-[100dvh] items-center justify-center p-6 text-sm text-mut">
      Cargando brMplayer…
    </div>
  ),
});

export function ClientApp() {
  return <App />;
}
