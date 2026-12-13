import { lazy, Suspense } from 'react';
import { BrowserRouter } from 'react-router';

import { useData } from './DataProvider';
import { SmallScreen } from './SmallScreen';

// Each side loads in a chunk of its own: the link with the phone, and the pages of the data.
const FirstPage = lazy(() =>
  import('../pages/FirstPage').then((module) => ({ default: module.FirstPage })),
);
const DataPages = lazy(() => import('./DataPages'));

/** The first page until a phone's data are here; then the pages of the side bar. */
export function Pages() {
  const { current, db } = useData();
  return <Suspense fallback={null}>{!current || !db ? <FirstPage /> : <DataPages />}</Suspense>;
}

export function App() {
  return (
    <BrowserRouter>
      <SmallScreen />
      <div className="hidden h-full lg:block">
        <Pages />
      </div>
    </BrowserRouter>
  );
}
