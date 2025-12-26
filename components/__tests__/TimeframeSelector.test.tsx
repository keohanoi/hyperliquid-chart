/**
 * Tests for TimeframeSelector component
 */

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { TimeframeSelector } from '../TimeframeSelector';

describe('TimeframeSelector', () => {
  const defaultProps = {
    value: '15m',
    onChange: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should render timeframe buttons', () => {
    render(<TimeframeSelector {...defaultProps} />);

    // Check that buttons are rendered
    const buttons = screen.getAllByRole('button');
    expect(buttons.length).toBeGreaterThan(0);
  });

  it('should call onChange when clicking a timeframe button', () => {
    const onChange = jest.fn();
    render(<TimeframeSelector {...defaultProps} onChange={onChange} />);

    // Find all buttons
    const buttons = screen.getAllByRole('button');
    const button1h = buttons.find((btn) => btn.textContent === '1h');

    if (button1h) {
      fireEvent.click(button1h);
      expect(onChange).toHaveBeenCalledWith('1h');
    }
  });

  it('should disable all buttons when disabled prop is true', () => {
    render(<TimeframeSelector {...defaultProps} disabled={true} />);

    const buttons = screen.getAllByRole('button');
    buttons.forEach((button) => {
      expect(button).toBeDisabled();
    });
  });

  it('should apply custom className', () => {
    const { container } = render(<TimeframeSelector {...defaultProps} className="custom-class" />);

    const containerDiv = container.firstChild;
    expect(containerDiv).toHaveClass('custom-class');
  });
});
