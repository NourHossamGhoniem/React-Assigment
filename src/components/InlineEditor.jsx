// Click a text to turn it into an input. Enter / blur = save, Escape = cancel.
// Used to rename day columns, the trip name and the budget.
import { useEffect, useId, useRef, useState } from 'react';

export default function InlineEditor({
  value,
  label,
  onSave,
  validate,
  type = 'text',
  display,
  className = '',
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const inputRef = useRef(null);
  const buttonRef = useRef(null);
  const wasEditing = useRef(false);
  const inputId = useId();
  const errorId = useId();

  // Move focus into the input when editing starts, and back to the button after.
  useEffect(() => {
    if (editing) inputRef.current.focus();
    else if (wasEditing.current) buttonRef.current.focus();
    wasEditing.current = editing;
  }, [editing]);

  function startEditing() {
    setDraft(String(value));
    setError('');
    setEditing(true);
  }

  function save() {
    const message = validate ? validate(draft) : '';
    if (message) {
      setError(message);
      return;
    }
    setEditing(false);
    const newValue = type === 'number' ? Number(draft) : draft.trim();
    if (newValue !== value) onSave(newValue);
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter') save();
    if (event.key === 'Escape') {
      event.stopPropagation();
      setEditing(false);
    }
  }

  if (!editing) {
    return (
      <button
        ref={buttonRef}
        type="button"
        onClick={startEditing}
        aria-label={`${label}: ${display ?? value}. Activate to edit.`}
        className={`rounded px-1 text-left hover:underline focus-visible:outline-2 ${className}`}
      >
        {display ?? value} <span aria-hidden="true">✎</span>
      </button>
    );
  }

  return (
    <span className="inline-flex flex-col">
      <label htmlFor={inputId} className="sr-only">
        {label}
      </label>
      <input
        ref={inputRef}
        id={inputId}
        type={type}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={save}
        onKeyDown={handleKeyDown}
        aria-invalid={error ? 'true' : 'false'}
        aria-describedby={error ? errorId : undefined}
        className="input w-full"
      />
      {error && (
        <span id={errorId} role="alert" className="mt-1 rounded bg-white px-1 text-xs text-red-800">
          {error}
        </span>
      )}
    </span>
  );
}
