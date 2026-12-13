// Catches errors thrown while rendering its children and shows a recovery screen
// instead of a blank page. Error boundaries must be class components in React.
import { Component } from 'react';
import { clearTripData } from '../services/storage.js';

export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Workspace crashed:', error, info.componentStack);
  }

  handleRetry = () => this.setState({ error: null });

  handleReset = () => {
    clearTripData();
    window.location.reload();
  };

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div
        role="alert"
        className="mx-auto mt-10 max-w-lg rounded-xl bg-white p-6 shadow dark:bg-plum"
      >
        <h2 className="text-xl font-bold">Something went wrong in the planner.</h2>
        <p className="mt-2 text-sm">{this.state.error.message}</p>
        <p className="mt-2 text-sm">
          Your data is saved. You can try again, or reset to the demo trip.
        </p>
        <div className="mt-4 flex gap-2">
          <button type="button" className="btn-primary" onClick={this.handleRetry}>
            Try again
          </button>
          <button type="button" className="btn-danger" onClick={this.handleReset}>
            Reset saved data
          </button>
        </div>
      </div>
    );
  }
}
