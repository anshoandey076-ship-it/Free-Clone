import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.jsx';
import ErrorBoundary from './components/ErrorBoundary';
import { warmUpApi } from './lib/api.js';

// Fire-and-forget: wakes a sleeping Render API in the background so the
// first play/search isn't stuck behind a cold start. Never blocks render.
warmUpApi();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);



