/**
 * Tests for LoadingState component
 */

import React from 'react';
import { render, screen } from '@testing-library/react';
import { LoadingState } from '../LoadingState';

describe('LoadingState', () => {
  it('should render loading message', () => {
    render(<LoadingState />);

    expect(screen.getByText(/loading/i)).toBeInTheDocument();
  });

  it('should render default text', () => {
    render(<LoadingState />);

    expect(screen.getByText('Loading chart data...')).toBeInTheDocument();
  });

  it('should render custom message', () => {
    render(<LoadingState message="Custom loading message" />);

    expect(screen.getByText('Custom loading message')).toBeInTheDocument();
  });

  it('should apply default className', () => {
    const { container } = render(<LoadingState />);

    const loadingElement = container.querySelector('.loading-state');
    expect(loadingElement).toBeInTheDocument();
  });

  it('should apply custom className', () => {
    const { container } = render(<LoadingState className="custom-class" />);

    const loadingElement = container.querySelector('.custom-class');
    expect(loadingElement).toBeInTheDocument();
  });

  it('should have accessible element', () => {
    render(<LoadingState />);

    // Should have some accessible content
    const textElement = screen.getByText(/loading/i);
    expect(textElement).toBeInTheDocument();
  });
});
