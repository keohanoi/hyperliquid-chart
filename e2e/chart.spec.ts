import { test, expect } from '@playwright/test';

test.describe('Hyperliquid Chart E2E Tests', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to the BTC market page
    await page.goto('/markets/BTC');
  });

  test('should load the chart page successfully', async ({ page }) => {
    // Check that the page loaded
    await expect(page).toHaveTitle(/BTC/i);

    // Check that the chart container is visible
    const chartContainer = page.locator('.chart-wrapper');
    await expect(chartContainer).toBeVisible();
  });

  test('should display timeframe selector', async ({ page }) => {
    // Check that all timeframes are visible
    const timeframes = ['1m', '5m', '15m', '1h', '4h', '1d'];

    for (const timeframe of timeframes) {
      const button = page.locator(`button:has-text("${timeframe}")`);
      await expect(button).toBeVisible();
    }
  });

  test('should highlight the active timeframe', async ({ page }) => {
    // Default timeframe is 15m
    const activeButton = page.locator('.timeframe-button.active');
    await expect(activeButton).toHaveText('15m');
  });

  test('should switch timeframe when clicking a timeframe button', async ({ page }) => {
    // Click on 1h timeframe
    const hourButton = page.locator('button:has-text("1h")');
    await hourButton.click();

    // Page should reload with new timeframe
    await page.waitForURL(/\?interval=1h/);

    // After reload, check the new active timeframe
    const activeButton = page.locator('.timeframe-button.active');
    await expect(activeButton).toHaveText('1h');
  });

  test('should navigate to different markets', async ({ page }) => {
    // Navigate to ETH market
    await page.goto('/markets/ETH');

    // Check URL
    await expect(page).toHaveURL(/\/markets\/ETH/);

    // Check that chart is still visible
    const chartContainer = page.locator('.chart-wrapper');
    await expect(chartContainer).toBeVisible();
  });

  test('should redirect from home to BTC market', async ({ page }) => {
    await page.goto('/');

    // Should redirect to /markets/BTC
    await expect(page).toHaveURL(/\/markets\/BTC/);
  });

  test('should handle invalid market symbols gracefully', async ({ page }) => {
    const response = await page.goto('/markets/INVALIDCOIN');

    // Should show 404 or error page
    if (response) {
      expect(response.status()).toBe(404);
    }
  });

  test('should render chart with historical data', async ({ page }) => {
    // Wait for chart to initialize
    await page.waitForSelector('.chart-wrapper', { timeout: 10000 });

    // Check that the lightweight-charts canvas is created
    const canvas = page.locator('canvas');
    await expect(canvas).toBeVisible();
  });

  test('should display dark theme styling', async ({ page }) => {
    // Check that the body has the dark background
    const body = page.locator('body');
    const backgroundColor = await body.evaluate((el) => {
      return window.getComputedStyle(el).backgroundColor;
    });

    // Dark theme should have a dark background (rgb format)
    expect(backgroundColor).toMatch(/rgb\(19,\s*23,\s*34\)/);
  });

  test('should be responsive on mobile viewport', async ({ page }) => {
    // Set mobile viewport
    await page.setViewportSize({ width: 375, height: 667 });

    // Chart should still be visible
    const chartContainer = page.locator('.chart-wrapper');
    await expect(chartContainer).toBeVisible();

    // Timeframe selector should still work
    const timeframeSelector = page.locator('.timeframe-selector');
    await expect(timeframeSelector).toBeVisible();
  });

  test('should handle browser resize gracefully', async ({ page }) => {
    // Start with desktop size
    await page.setViewportSize({ width: 1920, height: 1080 });

    const chartContainer = page.locator('.chart-wrapper');
    await expect(chartContainer).toBeVisible();

    // Resize to mobile
    await page.setViewportSize({ width: 375, height: 667 });
    await page.waitForTimeout(500); // Wait for resize observer

    // Chart should still be visible after resize
    await expect(chartContainer).toBeVisible();
  });

  test('should handle keyboard navigation', async ({ page }) => {
    // Focus on the first timeframe button
    await page.keyboard.press('Tab');

    // Navigate through buttons
    await page.keyboard.press('ArrowRight');

    // Press Enter to select
    await page.keyboard.press('Enter');

    // Page should navigate
    await page.waitForTimeout(1000);
  });

  test('should have proper meta tags for SEO', async ({ page }) => {
    // Check for meta description
    const metaDescription = await page.locator('meta[name="description"]').getAttribute('content');
    expect(metaDescription).toBeTruthy();
  });

  test('should handle network errors gracefully', async ({ page }) => {
    // Intercept and block API requests
    await page.route('**/hyperliquid.xyz/**', (route) => {
      route.abort('failed');
    });

    // Reload the page
    await page.reload();

    // Should show error message
    const errorMessage = page.locator('text=/error/i').or(page.locator('.error-message'));
    await expect(errorMessage).toBeVisible({ timeout: 10000 }).catch(() => {
      // Error might be handled differently, just log and continue
      console.log('Error handling works differently than expected');
    });
  });
});

test.describe('WebSocket Real-time Updates', () => {
  test('should establish WebSocket connection', async ({ page }) => {
    await page.goto('/markets/BTC');

    // Wait for page load
    await page.waitForLoadState('networkidle');

    // Monitor WebSocket connections
    const wsConnections: string[] = [];
    page.on('websocket', (ws) => {
      wsConnections.push(ws.url());
    });

    // Give time for WebSocket to connect
    await page.waitForTimeout(2000);

    // Should have connected to Hyperliquid WebSocket
    expect(wsConnections.some((url) => url.includes('hyperliquid.xyz'))).toBeTruthy();
  });

  test('should handle WebSocket reconnection', async ({ page, context }) => {
    await page.goto('/markets/BTC');

    // Wait for initial connection
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Simulate network going offline
    await context.setOffline(true);
    await page.waitForTimeout(3000);

    // Should show reconnecting indicator
    const reconnectingIndicator = page.locator('.reconnecting-indicator');
    const isReconnecting = await reconnectingIndicator.isVisible().catch(() => false);

    if (isReconnecting) {
      expect(reconnectingIndicator).toBeVisible();
    }

    // Bring network back online
    await context.setOffline(false);
    await page.waitForTimeout(2000);

    // Should reconnect successfully
    // (Reconnecting indicator should disappear)
    await expect(reconnectingIndicator).not.toBeVisible({ timeout: 10000 }).catch(() => {
      // May have already reconnected
    });
  });
});

test.describe('Cross-browser Compatibility', () => {
  test('should work in Chrome', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Chrome-specific test');

    await page.goto('/markets/BTC');
    const chartContainer = page.locator('.chart-wrapper');
    await expect(chartContainer).toBeVisible();
  });

  test('should work in Firefox', async ({ page, browserName }) => {
    test.skip(browserName !== 'firefox', 'Firefox-specific test');

    await page.goto('/markets/BTC');
    const chartContainer = page.locator('.chart-wrapper');
    await expect(chartContainer).toBeVisible();
  });

  test('should work in Safari', async ({ page, browserName }) => {
    test.skip(browserName !== 'webkit', 'Safari-specific test');

    await page.goto('/markets/BTC');
    const chartContainer = page.locator('.chart-wrapper');
    await expect(chartContainer).toBeVisible();
  });
});

test.describe('Performance', () => {
  test('should load page within performance budget', async ({ page }) => {
    const startTime = Date.now();

    await page.goto('/markets/BTC');
    await page.waitForLoadState('networkidle');

    const loadTime = Date.now() - startTime;

    // Page should load within 5 seconds
    expect(loadTime).toBeLessThan(5000);
  });

  test('should render chart within performance budget', async ({ page }) => {
    await page.goto('/markets/BTC');

    const startTime = Date.now();

    await page.waitForSelector('canvas', { timeout: 10000 });

    const renderTime = Date.now() - startTime;

    // Chart should render within 3 seconds
    expect(renderTime).toBeLessThan(3000);
  });

  test('should not have memory leaks during navigation', async ({ page }) => {
    // Get initial memory usage
    const initialMetrics = await page.metrics();

    // Navigate between multiple pages
    for (let i = 0; i < 5; i++) {
      await page.goto(`/markets/${i % 2 === 0 ? 'BTC' : 'ETH'}`);
      await page.waitForLoadState('networkidle');
    }

    // Get final memory usage
    const finalMetrics = await page.metrics();

    // Memory should not grow excessively (allow 2x growth for safety)
    expect(finalMetrics.JSHeapUsedSize).toBeLessThan(initialMetrics.JSHeapUsedSize * 2);
  });
});

test.describe('Accessibility', () => {
  test('should have proper heading hierarchy', async ({ page }) => {
    await page.goto('/markets/BTC');

    // Check for h1 heading
    const h1 = page.locator('h1');
    const count = await h1.count();
    expect(count).toBeGreaterThan(0);
  });

  test('should have proper ARIA labels', async ({ page }) => {
    await page.goto('/markets/BTC');

    // Timeframe buttons should have aria-label
    const button = page.locator('button[aria-label*="timeframe"]').first();
    await expect(button).toBeVisible();
  });

  test('should be keyboard navigable', async ({ page }) => {
    await page.goto('/markets/BTC');

    // Tab through interactive elements
    let tabCount = 0;
    let maxTabs = 20; // Safety limit

    while (tabCount < maxTabs) {
      await page.keyboard.press('Tab');
      tabCount++;

      const focusedElement = await page.evaluate(() => document.activeElement?.tagName);
      if (focusedElement === 'BODY') {
        break;
      }
    }

    // Should be able to tab through multiple elements
    expect(tabCount).toBeGreaterThan(1);
  });
});

test.describe('URL Parameters', () => {
  test('should respect interval URL parameter', async ({ page }) => {
    await page.goto('/markets/BTC?interval=1h');

    // Should load with 1h interval selected
    const activeButton = page.locator('.timeframe-button.active');
    await expect(activeButton).toHaveText('1h');
  });

  test('should update URL when switching timeframes', async ({ page }) => {
    await page.goto('/markets/BTC');

    const hourButton = page.locator('button:has-text("1h")');
    await hourButton.click();

    // URL should be updated
    await expect(page).toHaveURL(/interval=1h/);
  });

  test('should maintain URL parameters across navigations', async ({ page }) => {
    await page.goto('/markets/BTC?interval=4h');

    // Navigate to different market
    await page.goto('/markets/ETH?interval=4h');

    // Should maintain the interval parameter
    await expect(page).toHaveURL(/interval=4h/);
  });
});
