import { BrowserRouter, Navigate, Route, Routes } from 'react-router';

import { FirstPage } from '../pages/FirstPage';
import { HomePage } from '../pages/HomePage';
import { WorkoutsPage } from '../pages/WorkoutsPage';
import { ExercisesPage } from '../pages/analysis/ExercisesPage';
import { SimulatorPage } from '../pages/analysis/SimulatorPage';
import { GroupsPage, RoutinesPage } from '../pages/analysis/StackPages';
import { SummaryPage } from '../pages/analysis/SummaryPage';
import { SmallScreen } from './SmallScreen';
import { CalendarPage } from '../pages/CalendarPage';
import { ExercisesCatalogPage, PlacesPage } from '../pages/CatalogPages';
import { HealthPage } from '../pages/HealthPage';
import { RoutinesCatalogPage } from '../pages/RoutinesCatalogPage';
import { useData } from './DataProvider';

/** The first page until a phone's data are here; then the pages of the side bar. */
export function Pages() {
  const { current, db } = useData();
  if (!current || !db) return <FirstPage />;
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/treinos" element={<WorkoutsPage />} />
      <Route path="/treinos/:id" element={<WorkoutsPage />} />
      <Route path="/analises" element={<SummaryPage />} />
      <Route path="/analises/exercicios" element={<ExercisesPage />} />
      <Route path="/analises/exercicios/:id" element={<ExercisesPage />} />
      <Route path="/analises/grupos" element={<GroupsPage />} />
      <Route path="/analises/grupos/:id" element={<GroupsPage />} />
      <Route path="/analises/fichas" element={<RoutinesPage />} />
      <Route path="/analises/fichas/:id" element={<RoutinesPage />} />
      <Route path="/analises/simulador" element={<SimulatorPage />} />
      <Route path="/calendario" element={<CalendarPage />} />
      <Route path="/fichas" element={<RoutinesCatalogPage />} />
      <Route path="/fichas/:id" element={<RoutinesCatalogPage />} />
      <Route path="/exercicios" element={<ExercisesCatalogPage />} />
      <Route path="/exercicios/:id" element={<ExercisesCatalogPage />} />
      <Route path="/locais" element={<PlacesPage />} />
      <Route path="/locais/:id" element={<PlacesPage />} />
      <Route path="/saude" element={<HealthPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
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
