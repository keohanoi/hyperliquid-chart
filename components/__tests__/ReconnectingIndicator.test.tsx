/**
 * Tests for ReconnectingIndicator component
 */

import React from 'react';
import { render, screen } from '@testing-library/react';
import { ReconnectingIndicator } from '../ReconnectingIndicator';

describe('ReconnectingIndicator', () => {
  it('should render reconnecting message', () => {
    render(<ReconnectingIndicator />);

    expect(screen.getByText(/reconnecting/i)).toBeInTheDocument();
  });

  it('should render default text', () => {
    render(<ReconnectingIndicator />);

    expect(screen.getByText('Reconnecting...')).toBeInTheDocument();
  });

  it('should apply default className', () => {
    const { container } = render(<ReconnectingIndicator />);

    const indicator = container.querySelector('.reconnecting-indicator');
    expect(indicator).toBeInTheDocument();
  });

  it('should apply custom className', () => {
    const { container } = render(<ReconnectingIndicator className="custom-class" />);

    const indicator = container.querySelector('.custom-class');
    expect(indicator).toBeInTheDocument();
  });
});
