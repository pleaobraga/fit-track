import { BrowserRouter, Navigate, Route, Routes } from 'react-router';

import { FirstPage } from '../pages/FirstPage';
import { HomePage } from '../pages/HomePage';
import { WorkoutsPage } from '../pages/WorkoutsPage';
import { useData } from './DataProvider';

/** The first page until a phone's data are here; then Início and Treinos. */
export function Pages() {
  const { current, db } = useData();
  if (!current || !db) return <FirstPage />;
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/treinos" element={<WorkoutsPage />} />
      <Route path="/treinos/:id" element={<WorkoutsPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <Pages />
    </BrowserRouter>
  );
}
