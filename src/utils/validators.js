// Form validation. Each function returns an object of { fieldName: errorMessage }.
// An empty object means the data is valid.

export function validateActivity(form) {
  const errors = {};
  const duration = Number(form.duration);
  const cost = Number(form.cost);

  if (form.title.trim() === '') errors.title = 'Title is required.';
  else if (form.title.length > 80) errors.title = 'Title must be 80 characters or less.';

  if (form.notes.length > 500) errors.notes = 'Notes must be 500 characters or less.';

  if (form.duration === '' || !Number.isInteger(duration) || duration < 0) {
    errors.duration = 'Duration must be a whole number of minutes (0 or more).';
  } else if (duration > 1440) {
    errors.duration = 'Duration cannot be more than 24 hours (1440 minutes).';
  }

  if (form.cost === '' || Number.isNaN(cost) || cost < 0) {
    errors.cost = 'Cost must be a number (0 or more).';
  }

  return errors;
}

export function validateDayTitle(title) {
  if (title.trim() === '') return 'Day name is required.';
  if (title.length > 40) return 'Day name must be 40 characters or less.';
  return '';
}

export function validateBudget(value) {
  const n = Number(value);
  if (value === '' || Number.isNaN(n) || n < 0) return 'Budget must be a number (0 or more).';
  return '';
}
