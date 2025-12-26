/**
 * Client-side WebSocket client for Hyperliquid real-time candle updates
 * This file can only be imported in Client Components ('use client')
 */

'use client';

import {
  CandleSubscription,
  CandleUnsubscribe,
  WebSocketMessage,
  HyperliquidCandle,
  MessageHandler,
  ConnectionHandler,
  ErrorHandler,
  ConnectionState,
} from './types';
import { HYPERLIQUID_CONFIG, WS_RECONNECT_CONFIG } from './constants';
import { ChartError, ErrorType } from '@/types/chart';

/**
 * Check if we're in a browser environment with WebSocket support
 */
function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof WebSocket !== 'undefined';
}

/**
 * WebSocket client for Hyperliquid real-time data
 * Handles connection, reconnection, and message parsing
 */
export class HyperliquidWebSocket {
  private ws: WebSocket | null;
  private url: string;
  private reconnectAttempts: number;
  private reconnectTimeout: NodeJS.Timeout | null;
  private heartbeatInterval: NodeJS.Timeout | null;
  private isManualClose: boolean;
  private currentSubscription: CandleSubscription['subscription'] | null;
  private isConnecting: boolean; // Track if connection is in progress

  // Event handlers
  private messageHandlers: Set<MessageHandler>;
  private connectionHandlers: Set<ConnectionHandler>;
  private errorHandlers: Set<ErrorHandler>;

  constructor(url: string = HYPERLIQUID_CONFIG.WS_API_URL) {
    this.url = url;
    this.messageHandlers = new Set();
    this.connectionHandlers = new Set();
    this.errorHandlers = new Set();
    this.ws = null;
    this.reconnectAttempts = 0;
    this.reconnectTimeout = null;
    this.heartbeatInterval = null;
    this.isManualClose = false;
    this.currentSubscription = null;
    this.isConnecting = false;
  }

  /**
   * Connect to WebSocket server
   */
  connect(): void {
    // Don't attempt connection if not in browser environment
    if (!isBrowser()) {
      console.warn('WebSocket: Cannot connect - not in browser environment');
      return;
    }

    // Don't attempt if WebSocket is not available
    if (typeof WebSocket === 'undefined') {
      console.warn('WebSocket: WebSocket API not available');
      return;
    }

    // Prevent multiple simultaneous connection attempts
    if (this.isConnecting) {
      return;
    }

    // If already connected or connecting, don't reconnect
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    this.isManualClose = false;
    this.isConnecting = true;

    try {
      // Clean up any existing WebSocket before creating a new one
      if (this.ws) {
        this.removeEventListeners(this.ws);
        try {
          this.ws.close();
        } catch {
          // Ignore errors when closing an already closed WebSocket
        }
        this.ws = null;
      }

      this.ws = new WebSocket(this.url);

      // Store references to bound methods for cleanup
      this.ws.onopen = this.handleOpen;
      this.ws.onmessage = this.handleMessage;
      this.ws.onerror = this.handleError;
      this.ws.onclose = this.handleClose;
    } catch (error) {
      this.isConnecting = false;
      this.notifyError(
        new ChartError(
          `Failed to create WebSocket: ${error instanceof Error ? error.message : 'Unknown error'}`,
          ErrorType.WS_CONNECTION_ERROR,
          true
        )
      );
    }
  }

  /**
   * Disconnect from WebSocket server
   */
  disconnect(): void {
    this.isManualClose = true;
    this.isConnecting = false;
    this.clearReconnectTimeout();
    this.clearHeartbeat();

    if (this.ws) {
      // Only close if the WebSocket is actually OPEN
      // If it's still CONNECTING, let it complete naturally and handleClose will handle cleanup
      if (this.ws.readyState === WebSocket.OPEN) {
        try {
          this.ws.close(1000, 'Client disconnect'); // Use proper close code
        } catch (error) {
          // WebSocket might already be closed or in an invalid state
          console.debug('WebSocket close error (can be ignored):', error);
        }
        this.removeEventListeners(this.ws);
      } else if (this.ws.readyState === WebSocket.CONNECTING) {
        // If still connecting, set isManualClose so handleClose won't reconnect
        // Don't close the WebSocket - let it finish connecting naturally
        // handleClose will see isManualClose is true and won't reconnect
      }

      this.ws = null;
    }

    this.currentSubscription = null;
    this.notifyConnectionChange(false);
  }

  /**
   * Remove event listeners from a WebSocket instance
   */
  private removeEventListeners(ws: WebSocket): void {
    try {
      ws.onopen = null;
      ws.onmessage = null;
      ws.onerror = null;
      ws.onclose = null;
    } catch {
      // Ignore errors when clearing event listeners
    }
  }

  /**
   * Subscribe to candle updates for a specific coin and interval
   */
  subscribe(coin: string, interval: string): void {
    const subscription: CandleSubscription = {
      method: 'subscribe',
      subscription: {
        type: 'candle',
        coin: coin.toUpperCase(),
        interval,
      },
    };

    // Store subscription (will be sent in handleOpen if not connected yet)
    this.currentSubscription = subscription.subscription;

    // Only send if immediately connected, otherwise handleOpen will send it
    if (this.ws?.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify(subscription));
      } catch (error) {
        console.warn('Failed to send subscription message:', error);
        // Subscription is already stored in currentSubscription, will retry on reconnect
      }
    }
    // Note: If not connected, the subscription is queued and will be sent
    // when the connection is established (in handleOpen).
    // We don't call connect() here to avoid race conditions.
  }

  /**
   * Unsubscribe from current candle updates
   */
  unsubscribe(): void {
    if (!this.currentSubscription) {
      return;
    }

    const unsubscribe: CandleUnsubscribe = {
      method: 'unsubscribe',
      subscription: {
        type: 'candle',
        coin: this.currentSubscription.coin,
        interval: this.currentSubscription.interval,
      },
    };

    if (this.ws?.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify(unsubscribe));
      } catch (error) {
        console.warn('Failed to send unsubscribe message:', error);
        // Continue with cleanup anyway
      }
    }

    this.currentSubscription = null;
  }

  /**
   * Register a message handler
   * @returns Unsubscribe function
   */
  onMessage(handler: MessageHandler): () => void {
    this.messageHandlers.add(handler);
    return () => this.messageHandlers.delete(handler);
  }

  /**
   * Register a connection state handler
   * @returns Unsubscribe function
   */
  onConnectionChange(handler: ConnectionHandler): () => void {
    this.connectionHandlers.add(handler);
    return () => this.connectionHandlers.delete(handler);
  }

  /**
   * Register an error handler
   * @returns Unsubscribe function
   */
  onError(handler: ErrorHandler): () => void {
    this.errorHandlers.add(handler);
    return () => this.errorHandlers.delete(handler);
  }

  /**
   * Get current connection state
   */
  getConnectionState(): ConnectionState {
    if (!this.ws) return 'disconnected';

    switch (this.ws.readyState) {
      case WebSocket.CONNECTING:
        return 'connecting';
      case WebSocket.OPEN:
        return 'connected';
      default:
        return 'disconnected';
    }
  }

  /**
   * Check if connected
   */
  isConnected(): boolean {
    return this.getConnectionState() === 'connected';
  }

  // ============ Private Methods ============

  private handleOpen = () => {
    this.isConnecting = false; // Reset connecting flag
    this.reconnectAttempts = 0;
    this.notifyConnectionChange(true);
    this.startHeartbeat();

    // Send pending subscription if there was one queued
    if (this.currentSubscription) {
      const subscription: CandleSubscription = {
        method: 'subscribe',
        subscription: this.currentSubscription,
      };
      try {
        this.ws?.send(JSON.stringify(subscription));
      } catch (error) {
        console.warn('Failed to send subscription message on connection:', error);
      }
    }
  };

  private handleMessage = (event: MessageEvent) => {
    console.log('[HyperliquidWebSocket] Raw message:', event.data.substring(0, 100));
    try {
      const message: WebSocketMessage = JSON.parse(event.data);

      // Reset heartbeat on any message
      this.startHeartbeat();

      // Handle candle data - can be single object or array
      let candles: HyperliquidCandle[] = [];

      if (message.data) {
        if (Array.isArray(message.data)) {
          candles = message.data;
        } else if (typeof message.data === 'object' && 't' in message.data) {
          // Single candle object - wrap in array
          candles = [message.data as HyperliquidCandle];
        }
      }

      // Filter to only candle data with required fields
      const validCandles = candles.filter((item) => {
        return (
          item &&
          typeof item === 'object' &&
          't' in item &&
          'o' in item &&
          'c' in item &&
          'h' in item &&
          'l' in item
        );
      });

      console.log('[HyperliquidWebSocket] Valid candles:', validCandles.length);
      console.log('[HyperliquidWebSocket] Message handlers registered:', this.messageHandlers.size);

      if (validCandles.length > 0) {
        console.log('[HyperliquidWebSocket] Notifying', this.messageHandlers.size, 'handlers');
        this.notifyMessageHandlers(validCandles);
      }
    } catch (error) {
      console.error('Failed to parse WebSocket message:', error);
    }
  };

  private handleError = (event: Event) => {
    this.isConnecting = false; // Reset connecting flag on error
    this.notifyError(
      new ChartError(
        'WebSocket connection error',
        ErrorType.WS_CONNECTION_ERROR,
        true
      )
    );
  };

  private handleClose = (event: CloseEvent) => {
    this.isConnecting = false; // Reset connecting flag on close
    this.notifyConnectionChange(false);
    this.clearHeartbeat();

    // Check if the connection was never established (code 1006)
    const wasConnectionError = event.code === 1006;

    // Only reconnect if:
    // 1. Not a manual close
    // 2. Haven't exceeded max reconnect attempts
    // 3. Either it was a connection error OR we haven't reached max attempts yet
    if (!this.isManualClose && this.reconnectAttempts < WS_RECONNECT_CONFIG.MAX_RECONNECT_ATTEMPTS) {
      // For connection errors, increase delay more aggressively
      if (wasConnectionError && this.reconnectAttempts > 2) {
        // Too many connection errors - stop trying
        return;
      }
      this.scheduleReconnect();
    }
  };

  private scheduleReconnect(): void {
    this.clearReconnectTimeout();

    const delay = Math.min(
      WS_RECONNECT_CONFIG.RECONNECT_DELAY * Math.pow(2, this.reconnectAttempts),
      WS_RECONNECT_CONFIG.RECONNECT_DELAY_MAX
    );

    this.reconnectAttempts++;

    this.reconnectTimeout = setTimeout(() => {
      this.connect();
    }, delay);
  }

  private clearReconnectTimeout(): void {
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
  }

  private startHeartbeat(): void {
    this.clearHeartbeat();

    this.heartbeatInterval = setTimeout(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        // Send a ping (empty message) to keep connection alive
        // Hyperliquid doesn't require a specific ping format
      } else {
        // Connection lost, trigger reconnection
        this.notifyConnectionChange(false);
      }
    }, WS_RECONNECT_CONFIG.HEARTBEAT_INTERVAL);
  }

  private clearHeartbeat(): void {
    if (this.heartbeatInterval) {
      clearTimeout(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  private notifyMessageHandlers(data: HyperliquidCandle[]): void {
    this.messageHandlers.forEach((handler) => {
      try {
        handler(data);
      } catch (error) {
        console.error('Error in message handler:', error);
      }
    });
  }

  private notifyConnectionChange(connected: boolean): void {
    this.connectionHandlers.forEach((handler) => {
      try {
        handler(connected);
      } catch (error) {
        console.error('Error in connection handler:', error);
      }
    });
  }

  private notifyError(error: ChartError): void {
    this.errorHandlers.forEach((handler) => {
      try {
        handler(error);
      } catch (error) {
        console.error('Error in error handler:', error);
      }
    });
  }
}

/**
 * Create a singleton WebSocket instance for the app
 * This can be used to share a single connection across components
 */
let globalWsInstance: HyperliquidWebSocket | null = null;

export function getGlobalWebSocket(): HyperliquidWebSocket {
  if (!globalWsInstance) {
    globalWsInstance = new HyperliquidWebSocket();
  }
  return globalWsInstance;
}

export function resetGlobalWebSocket(): void {
  if (globalWsInstance) {
    globalWsInstance.disconnect();
    globalWsInstance = null;
  }
}
