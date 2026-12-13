import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { TripProvider } from './context/TripProvider.jsx';
import './index.css';

// Start the Mock Service Worker first, so the very first fetch is intercepted.
async function start() {
  try {
    const { worker } = await import('./mocks/browser.js');
    await worker.start({ onUnhandledRequest: 'bypass', quiet: true });
  } catch (error) {
    // e.g. opened offline: the app still works, changes are queued.
    console.warn('Mock server could not start:', error);
  }

  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <TripProvider>
        <App />
      </TripProvider>
    </StrictMode>,
  );
}

start();
