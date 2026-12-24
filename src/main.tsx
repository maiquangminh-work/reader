import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import './shared/styles/tokens.css';
import './shared/styles/shell.css';
import './features/tasks/tasks.css';
import './features/home/home.css';
import './features/ailab/voice.css';
import './features/ailab/affect-ui.css';
import './styles.css';

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}
