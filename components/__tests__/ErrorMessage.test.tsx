/**
 * Tests for ErrorMessage component
 */

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { ErrorMessage } from '../ErrorMessage';
import { ChartError, ErrorType } from '@/types/chart';

describe('ErrorMessage', () => {
  const mockError = new ChartError('Test error message', ErrorType.NETWORK_ERROR, true);

  it('should render error message', () => {
    render(<ErrorMessage error={mockError} />);

    expect(screen.getByText('Test error message')).toBeInTheDocument();
  });

  it('should render retry button when onRetry is provided', () => {
    const onRetry = jest.fn();
    render(<ErrorMessage error={mockError} onRetry={onRetry} />);

    expect(screen.getByRole('button')).toBeInTheDocument();
  });

  it('should not render retry button when onRetry is not provided', () => {
    render(<ErrorMessage error={mockError} />);

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('should call onRetry when retry button is clicked', () => {
    const onRetry = jest.fn();
    render(<ErrorMessage error={mockError} onRetry={onRetry} />);

    const retryButton = screen.getByRole('button');
    fireEvent.click(retryButton);

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('should show retrying state when isRetrying is true', () => {
    render(<ErrorMessage error={mockError} onRetry={jest.fn()} isRetrying={true} />);

    expect(screen.getByText(/retrying/i)).toBeInTheDocument();
  });

  it('should apply custom className', () => {
    const { container } = render(<ErrorMessage error={mockError} className="custom-class" />);

    const errorElement = container.querySelector('.custom-class');
    expect(errorElement).toBeInTheDocument();
  });

  it('should return null when error is null', () => {
    const { container } = render(<ErrorMessage error={null} />);

    expect(container.firstChild).toBe(null);
  });

  it('should handle string error messages', () => {
    render(<ErrorMessage error="String error message" />);

    expect(screen.getByText('String error message')).toBeInTheDocument();
  });

  it('should not show retry button for non-retryable errors', () => {
    const nonRetryableError = new ChartError('Non-retryable error', ErrorType.UNKNOWN, false);

    render(<ErrorMessage error={nonRetryableError} onRetry={jest.fn()} />);

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
