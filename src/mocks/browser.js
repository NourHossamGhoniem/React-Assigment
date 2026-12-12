// Sets up the Mock Service Worker in the browser using our handlers.
import { setupWorker } from 'msw/browser';
import { handlers } from './handlers.js';

export const worker = setupWorker(...handlers);
