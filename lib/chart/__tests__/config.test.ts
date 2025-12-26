/**
 * Tests for lib/chart/config.ts utility functions
 */

import { getChartOptions } from '../config';

describe('getChartOptions', () => {
  it('should return dark chart options by default', () => {
    const options = getChartOptions();

    expect(options).toBeDefined();
    expect(options.layout?.background).toBeDefined();
    expect(options.layout?.textColor).toBeDefined();
  });

  it('should return dark chart options when theme is dark', () => {
    const options = getChartOptions('dark');

    expect(options).toBeDefined();
    expect(options.layout?.background).toBeDefined();
    expect(options.layout?.textColor).toBeDefined();
  });

  it('should return light chart options when theme is light', () => {
    const options = getChartOptions('light');

    expect(options).toBeDefined();
    expect(options.layout?.background).toBeDefined();
    expect(options.layout?.textColor).toBeDefined();
  });

  it('should have different colors for dark and light themes', () => {
    const darkOptions = getChartOptions('dark');
    const lightOptions = getChartOptions('light');

    // Background colors should be different
    expect(darkOptions.layout?.background).not.toEqual(lightOptions.layout?.background);
  });
});
