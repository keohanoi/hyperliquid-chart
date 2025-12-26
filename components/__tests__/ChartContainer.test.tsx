/**
 * Tests for ChartContainer component
 */

import React from 'react';
import { render, screen } from '@testing-library/react';
import { ChartContainer } from '../ChartContainer';
import { IChartApi } from 'lightweight-charts';

// Mock lightweight-charts
jest.mock('lightweight-charts', () => ({
  createChart: jest.fn(),
}));

describe('ChartContainer', () => {
  it('should render children', () => {
    render(
      <ChartContainer chart={null}>
        <div>Chart Content</div>
      </ChartContainer>
    );

    expect(screen.getByText('Chart Content')).toBeInTheDocument();
  });

  it('should apply default className', () => {
    const { container } = render(
      <ChartContainer chart={null}>
        <div>Content</div>
      </ChartContainer>
    );

    const div = container.querySelector('.chart-container');
    expect(div).toBeInTheDocument();
  });

  it('should apply custom className', () => {
    const { container } = render(
      <ChartContainer chart={null} className="custom-class">
        <div>Content</div>
      </ChartContainer>
    );

    const div = container.querySelector('.chart-container');
    expect(div).toHaveClass('custom-class');
  });

  it('should handle multiple children', () => {
    render(
      <ChartContainer chart={null}>
        <div>Child 1</div>
        <div>Child 2</div>
        <div>Child 3</div>
      </ChartContainer>
    );

    expect(screen.getByText('Child 1')).toBeInTheDocument();
    expect(screen.getByText('Child 2')).toBeInTheDocument();
    expect(screen.getByText('Child 3')).toBeInTheDocument();
  });

  it('should handle null children', () => {
    const { container } = render(
      <ChartContainer chart={null}>
        {null}
      </ChartContainer>
    );

    const div = container.querySelector('.chart-container');
    expect(div).toBeInTheDocument();
  });
});
