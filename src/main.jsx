import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { TripProvider } from './context/TripProvider.jsx';
import './index.css';

// Starts the mock server, then renders the app.
async function start() {
  try {
    const { worker } = await import('./mocks/browser.js');
    await worker.start({ onUnhandledRequest: 'bypass', quiet: true });
  } catch (error) {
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
