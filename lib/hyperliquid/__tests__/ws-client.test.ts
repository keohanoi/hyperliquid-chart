/**
 * Tests for lib/hyperliquid/ws-client.ts
 *
 * Tests the WebSocket client with mocked WebSocket connections.
 */

import { HyperliquidWebSocket } from '../ws-client';
import { HyperliquidCandle } from '../types';

// Mock WebSocket class
class MockWebSocket {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;

  url: string;
  readyState: number = MockWebSocket.CONNECTING;
  onopen: ((event: MessageEvent) => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  onclose: ((event: CloseEvent) => void) | null = null;

  sentMessages: string[] = [];

  constructor(url: string) {
    this.url = url;
  }

  send(data: string): void {
    this.sentMessages.push(data);
  }

  close(): void {
    this.readyState = MockWebSocket.CLOSED;
    if (this.onclose) {
      this.onclose(new CloseEvent('close'));
    }
  }

  // Helper methods for testing
  simulateOpen(): void {
    this.readyState = MockWebSocket.OPEN;
    if (this.onopen) {
      this.onopen(new MessageEvent('open'));
    }
  }

  simulateMessage(data: unknown): void {
    if (this.onmessage) {
      // The WebSocket client expects { data: [...] } format
      const message = { data, channel: 'candle' };
      this.onmessage(new MessageEvent('message', { data: JSON.stringify(message) }));
    }
  }

  simulateError(error: Error): void {
    if (this.onerror) {
      this.onerror(new ErrorEvent('error', { error }));
    }
  }

  simulateClose(): void {
    this.readyState = MockWebSocket.CLOSED;
    if (this.onclose) {
      this.onclose(new CloseEvent('close', { code: 1006 }));
    }
  }
}

// Assign mock to global
global.WebSocket = MockWebSocket as unknown as typeof WebSocket;

describe('HyperliquidWebSocket', () => {
  let ws: HyperliquidWebSocket;
  let mockWebSocketInstance: MockWebSocket;

  beforeEach(() => {
    jest.useFakeTimers();
    // Capture the created WebSocket instance for testing
    global.WebSocket = class extends MockWebSocket {
      constructor(url: string) {
        super(url);
        mockWebSocketInstance = this as unknown as MockWebSocket;
      }
    } as unknown as typeof WebSocket;

    ws = new HyperliquidWebSocket();
  });

  afterEach(() => {
    jest.useRealTimers();
    if (ws) {
      ws.disconnect();
    }
  });

  describe('connect', () => {
    it('should create a WebSocket connection', () => {
      ws.connect();

      expect(mockWebSocketInstance).toBeDefined();
      expect(mockWebSocketInstance.url).toBe('wss://api.hyperliquid.xyz/ws');
    });

    it('should set connection state to connected on open', () => {
      const connectionHandler = jest.fn();
      ws.onConnectionChange(connectionHandler);
      ws.connect();

      mockWebSocketInstance.simulateOpen();

      expect(connectionHandler).toHaveBeenCalledWith(true);
    });

    it('should not create multiple connections if already connected', () => {
      ws.connect();
      const firstInstance = mockWebSocketInstance;

      ws.connect();
      const secondInstance = mockWebSocketInstance;

      expect(firstInstance).toStrictEqual(secondInstance);
    });
  });

  describe('disconnect', () => {
    it('should close the WebSocket connection', () => {
      ws.connect();
      mockWebSocketInstance.simulateOpen(); // Open the connection first
      ws.disconnect();

      expect(mockWebSocketInstance.readyState).toBe(MockWebSocket.CLOSED);
    });

    it('should handle disconnect when not connected', () => {
      expect(() => ws.disconnect()).not.toThrow();
    });

    it('should not close WebSocket while still connecting (React Strict Mode safe)', () => {
      ws.connect();
      // Don't simulateOpen - WebSocket is still CONNECTING
      ws.disconnect();

      // With the fix, disconnect() while CONNECTING doesn't close the socket
      // It just sets isManualClose and lets the connection complete naturally
      expect(mockWebSocketInstance.readyState).toBe(MockWebSocket.CONNECTING);
    });
  });

  describe('subscribe', () => {
    beforeEach(() => {
      ws.connect();
      mockWebSocketInstance.simulateOpen();
    });

    it('should send subscription message', () => {
      ws.subscribe('BTC', '15m');

      expect(mockWebSocketInstance.sentMessages).toHaveLength(1);
      const sentMessage = JSON.parse(mockWebSocketInstance.sentMessages[0]);
      expect(sentMessage).toEqual({
        method: 'subscribe',
        subscription: {
          type: 'candle',
          coin: 'BTC',
          interval: '15m',
        },
      });
    });

    it('should uppercase coin symbol', () => {
      ws.subscribe('btc', '15m');

      const sentMessage = JSON.parse(mockWebSocketInstance.sentMessages[0]);
      expect(sentMessage.subscription.coin).toBe('BTC');
    });

    it('should handle multiple subscriptions', () => {
      ws.subscribe('BTC', '15m');
      ws.subscribe('ETH', '1h');

      expect(mockWebSocketInstance.sentMessages).toHaveLength(2);
    });
  });

  describe('unsubscribe', () => {
    beforeEach(() => {
      ws.connect();
      mockWebSocketInstance.simulateOpen();
    });

    it('should send unsubscribe message', () => {
      ws.subscribe('BTC', '15m');
      ws.unsubscribe();

      expect(mockWebSocketInstance.sentMessages).toHaveLength(2);
      const unsubscribeMessage = JSON.parse(mockWebSocketInstance.sentMessages[1]);
      expect(unsubscribeMessage.method).toBe('unsubscribe');
    });

    it('should handle unsubscribe without subscription', () => {
      expect(() => ws.unsubscribe()).not.toThrow();
    });
  });

  describe('onMessage', () => {
    it('should receive candle data messages', () => {
      ws.connect();
      mockWebSocketInstance.simulateOpen();

      const mockCandles: HyperliquidCandle[] = [
        {
          t: 1234567890000,
          T: 1234567899999,
          s: 'BTC',
          i: '15m',
          o: '50000',
          c: '50100',
          h: '50200',
          l: '49900',
          v: '100',
          n: '1000',
        },
      ];

      const messageHandler = jest.fn();
      ws.onMessage(messageHandler);

      mockWebSocketInstance.simulateMessage(mockCandles);

      expect(messageHandler).toHaveBeenCalledWith(mockCandles);
    });

    it('should handle multiple message handlers', () => {
      ws.connect();
      mockWebSocketInstance.simulateOpen();

      const handler1 = jest.fn();
      const handler2 = jest.fn();

      ws.onMessage(handler1);
      ws.onMessage(handler2);

      const mockCandles: HyperliquidCandle[] = [
        {
          t: 1234567890000,
          T: 1234567899999,
          s: 'BTC',
          i: '15m',
          o: '50000',
          c: '50100',
          h: '50200',
          l: '49900',
          v: '100',
          n: '1000',
        },
      ];

      mockWebSocketInstance.simulateMessage(mockCandles);

      expect(handler1).toHaveBeenCalledWith(mockCandles);
      expect(handler2).toHaveBeenCalledWith(mockCandles);
    });

    it('should return unsubscribe function', () => {
      const handler = jest.fn();
      const unsubscribe = ws.onMessage(handler);

      expect(typeof unsubscribe).toBe('function');
    });

    it('should unsubscribe handler when calling unsubscribe function', () => {
      ws.connect();
      mockWebSocketInstance.simulateOpen();

      const handler1 = jest.fn();
      const handler2 = jest.fn();

      const unsubscribe1 = ws.onMessage(handler1);
      ws.onMessage(handler2);

      unsubscribe1();

      const mockCandles: HyperliquidCandle[] = [
        {
          t: 1234567890000,
          T: 1234567899999,
          s: 'BTC',
          i: '15m',
          o: '50000',
          c: '50100',
          h: '50200',
          l: '49900',
          v: '100',
          n: '1000',
        },
      ];

      mockWebSocketInstance.simulateMessage(mockCandles);

      expect(handler1).not.toHaveBeenCalled();
      expect(handler2).toHaveBeenCalledWith(mockCandles);
    });

    it('should handle empty candle arrays', () => {
      ws.connect();
      mockWebSocketInstance.simulateOpen();

      const handler = jest.fn();
      ws.onMessage(handler);

      mockWebSocketInstance.simulateMessage([]);

      // Empty arrays are filtered out in handleMessage (message.data.length > 0 check)
      // So the handler should not be called for empty arrays
      expect(handler).not.toHaveBeenCalled();
    });
  });

  describe('onConnectionChange', () => {
    it('should call handler on connection established', () => {
      const handler = jest.fn();
      ws.onConnectionChange(handler);
      ws.connect();

      mockWebSocketInstance.simulateOpen();

      expect(handler).toHaveBeenCalledWith(true);
    });

    it('should call handler on disconnection', () => {
      const handler = jest.fn();
      ws.onConnectionChange(handler);
      ws.connect();

      mockWebSocketInstance.simulateOpen();
      handler.mockClear();

      mockWebSocketInstance.simulateClose();

      expect(handler).toHaveBeenCalledWith(false);
    });

    it('should return unsubscribe function', () => {
      const handler = jest.fn();
      const unsubscribe = ws.onConnectionChange(handler);

      expect(typeof unsubscribe).toBe('function');
    });

    it('should unsubscribe handler when calling unsubscribe function', () => {
      const handler = jest.fn();
      const unsubscribe = ws.onConnectionChange(handler);

      unsubscribe();

      ws.connect();
      mockWebSocketInstance.simulateOpen();

      expect(handler).not.toHaveBeenCalled();
    });
  });

  describe('onError', () => {
    beforeEach(() => {
      ws.connect();
      mockWebSocketInstance.simulateOpen();
    });

    it('should call handler on WebSocket error', () => {
      const handler = jest.fn();
      ws.onError(handler);

      const error = new Error('WebSocket error');
      mockWebSocketInstance.simulateError(error);

      // The WebSocket client wraps errors in ChartError
      expect(handler).toHaveBeenCalled();
      const calledError = handler.mock.calls[0][0];
      expect(calledError).toBeInstanceOf(Error);
      expect(calledError.message).toBe('WebSocket connection error');
      expect(calledError.code).toBe('WS_CONNECTION_ERROR');
    });

    it('should return unsubscribe function', () => {
      const handler = jest.fn();
      const unsubscribe = ws.onError(handler);

      expect(typeof unsubscribe).toBe('function');
    });

    it('should unsubscribe handler when calling unsubscribe function', () => {
      const handler1 = jest.fn();
      const handler2 = jest.fn();

      const unsubscribe1 = ws.onError(handler1);
      ws.onError(handler2);

      unsubscribe1();

      const error = new Error('WebSocket error');
      mockWebSocketInstance.simulateError(error);

      expect(handler1).not.toHaveBeenCalled();
      // handler2 should be called with ChartError, not the raw error
      expect(handler2).toHaveBeenCalled();
      const calledError = handler2.mock.calls[0][0];
      expect(calledError.message).toBe('WebSocket connection error');
      expect(calledError.code).toBe('WS_CONNECTION_ERROR');
    });
  });

  describe('edge cases', () => {
    it('should handle operations before connection', () => {
      const handler = jest.fn();
      ws.onMessage(handler);

      expect(() => ws.subscribe('BTC', '15m')).not.toThrow();
      expect(() => ws.unsubscribe()).not.toThrow();
    });

    it('should handle multiple disconnect calls', () => {
      ws.connect();
      ws.disconnect();
      expect(() => ws.disconnect()).not.toThrow();
    });

    it('should handle multiple connect calls', () => {
      ws.connect();
      expect(() => ws.connect()).not.toThrow();
    });
  });

  describe('connection state', () => {
    it('should return connected state when connected', () => {
      ws.connect();
      mockWebSocketInstance.simulateOpen();

      expect(ws.isConnected()).toBe(true);
      expect(ws.getConnectionState()).toBe('connected');
    });

    it('should return disconnected state when not connected', () => {
      expect(ws.isConnected()).toBe(false);
      expect(ws.getConnectionState()).toBe('disconnected');
    });

    it('should return connecting state when connecting', () => {
      ws.connect();
      // Before open is called
      expect(ws.getConnectionState()).toBe('connecting');
    });
  });

  describe('singleton functions', () => {
    // Import after mocks are set up
    const { getGlobalWebSocket, resetGlobalWebSocket } = require('../ws-client');

    it('should create singleton instance with getGlobalWebSocket', () => {
      const instance1 = getGlobalWebSocket();
      const instance2 = getGlobalWebSocket();

      expect(instance1).toBe(instance2);
      expect(instance1).toBeInstanceOf(HyperliquidWebSocket);
    });

    it('should reset global instance with resetGlobalWebSocket', () => {
      const instance1 = getGlobalWebSocket();

      resetGlobalWebSocket();

      const instance2 = getGlobalWebSocket();

      expect(instance1).not.toBe(instance2);
    });
  });
});
