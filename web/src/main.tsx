import './styles/app.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './app/App';
import { DataProvider } from './app/DataProvider';
import { loadSqlJs } from './data/sqlJs';
import { Store } from './data/store';
import { applyTheme } from './theme';

applyTheme();

const root = document.getElementById('root');
if (root) {
  void loadSqlJs().then((sqlJs) => {
    createRoot(root).render(
      <StrictMode>
        <DataProvider store={new Store()} sqlJs={sqlJs}>
          <App />
        </DataProvider>
      </StrictMode>,
    );
  });
}
