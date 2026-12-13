// Small notifications in the bottom-right corner (errors, sync results...).
import { useEffect } from 'react';
import { useTrip } from '../context/TripProvider.jsx';

const STYLES = {
  info: 'bg-accent text-cream',
  success: 'bg-accent text-cream border-l-8 border-primary',
  error: 'bg-secondary text-white',
};

function ToastItem({ toast, onDismiss }) {
  // Auto-hide after 5 seconds; the cleanup cancels the timer if dismissed earlier.
  useEffect(() => {
    const timer = setTimeout(() => onDismiss(toast.id), 5000);
    return () => clearTimeout(timer);
  }, [toast.id, onDismiss]);

  return (
    <div
      role={toast.type === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-3 rounded-lg px-4 py-3 shadow-lg ${STYLES[toast.type]}`}
    >
      <p className="flex-1 text-sm">{toast.message}</p>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Dismiss notification"
        className="rounded px-1 font-bold"
      >
        ×
      </button>
    </div>
  );
}

export default function Toast() {
  const { toasts, dismissToast } = useTrip();
  return (
    <section
      aria-label="Notifications"
      className="fixed right-4 bottom-4 z-[60] flex w-80 flex-col gap-2"
    >
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={dismissToast} />
      ))}
    </section>
  );
}
