import {
  CandlestickSeriesPartialOptions,
  ColorType,
} from 'lightweight-charts';
import { HYPERLIQUID_COLORS } from '@/lib/hyperliquid/constants';

/**
 * TradingView Lightweight Charts configuration
 * Hyperliquid-style dark theme
 */

/**
 * Dark theme chart options matching Hyperliquid UI
 * Uses type assertion to handle the complex ChartOptions type
 */
export const DARK_CHART_OPTIONS = {
  layout: {
    background: {
      type: ColorType.Solid,
      color: HYPERLIQUID_COLORS.bgPrimary,
    },
    textColor: HYPERLIQUID_COLORS.textPrimary,
    fontSize: 12,
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen, Ubuntu, Cantarell, sans-serif',
    attributionLogo: false,
  },
  grid: {
    vertLines: {
      color: HYPERLIQUID_COLORS.gridLine,
      style: 2, // Dashed
      visible: true,
    },
    horzLines: {
      color: HYPERLIQUID_COLORS.gridLine,
      style: 2, // Dashed
      visible: true,
    },
  },
  crosshair: {
    mode: 1, // Magnet mode
    vertLine: {
      width: 1,
      color: HYPERLIQUID_COLORS.textSecondary,
      style: 3, // Dotted
      visible: true,
      labelVisible: true,
      labelBackgroundColor: HYPERLIQUID_COLORS.bgSecondary,
    },
    horzLine: {
      width: 1,
      color: HYPERLIQUID_COLORS.textSecondary,
      style: 3, // Dotted
      visible: true,
      labelVisible: true,
      labelBackgroundColor: HYPERLIQUID_COLORS.bgSecondary,
    },
  },
  rightPriceScale: {
    borderColor: HYPERLIQUID_COLORS.borderLight,
    scaleMargins: {
      top: 0.1,
      bottom: 0.2,
    },
    autoScale: true,
    mode: 0,
    invertScale: false,
    alignLabels: true,
    borderVisible: true,
    entireTextOnly: false,
    visible: true,
    ticksVisible: true,
    minimumWidth: 0,
  },
  timeScale: {
    borderColor: HYPERLIQUID_COLORS.borderLight,
    timeVisible: true,
    secondsVisible: false,
    shiftVisibleRangeOnNewBar: true,
    rightOffset: 5,
    barSpacing: 10,
    minBarSpacing: 3,
    fixLeftEdge: true,
    fixRightEdge: false,
    lockVisibleTimeRangeOnResize: false,
    rightBarStaysOnScroll: false,
    borderVisible: true,
    visible: true,
    allowShiftVisibleRangeOnWhitespaceReplacement: false,
    ticksVisible: true,
    uniformDistribution: true,
    minimumHeight: 0,
    allowBoldLabels: true,
  },
  handleScroll: {
    mouseWheel: true,
    pressedMouseMove: true,
    horzTouchDrag: true,
    vertTouchDrag: false,
  },
  handleScale: {
    axisPressedMouseMove: true,
    axisDoubleClickReset: true,
    mouseWheel: true,
    pinch: true,
  },
} as const;

/**
 * Candlestick series options (Hyperliquid colors)
 */
export const CANDLESTICK_SERIES_OPTIONS: CandlestickSeriesPartialOptions = {
  upColor: HYPERLIQUID_COLORS.upColor,
  downColor: HYPERLIQUID_COLORS.downColor,
  borderVisible: false,
  borderUpColor: HYPERLIQUID_COLORS.upColor,
  borderDownColor: HYPERLIQUID_COLORS.downColor,
  wickUpColor: HYPERLIQUID_COLORS.upColor,
  wickDownColor: HYPERLIQUID_COLORS.downColor,
};

/**
 * Light theme chart options
 */
export const LIGHT_CHART_OPTIONS = {
  ...DARK_CHART_OPTIONS,
  layout: {
    ...DARK_CHART_OPTIONS.layout,
    background: {
      type: ColorType.Solid,
      color: '#ffffff',
    },
    textColor: '#000000',
  },
  grid: {
    vertLines: {
      color: 'rgba(200, 200, 200, 0.3)',
      style: 2,
      visible: true,
    },
    horzLines: {
      color: 'rgba(200, 200, 200, 0.3)',
      style: 2,
      visible: true,
    },
  },
} as const;

/**
 * Get chart options by theme
 */
export function getChartOptions(theme: 'dark' | 'light' = 'dark') {
  return theme === 'dark' ? DARK_CHART_OPTIONS : LIGHT_CHART_OPTIONS;
}

/**
 * Responsive chart options
 */
export const RESPONSIVE_CHART_OPTIONS = {
  width: 0, // Will be set by ResizeObserver
  height: 0, // Will be set by container
  autoSize: false, // We use ResizeObserver instead
} as const;
