import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3000';

class SocketService {
    constructor() {
        this.socket = null;
        this.currentSessionId = null;
        this.listeners = new Map();
        this.isConnecting = false;
        this.connectionPromise = null;
    }

    /**
     * Initialize socket connection
     * Prevents multiple connection attempts
     */
    connect() {
        // Already connected
        if (this.socket?.connected) {
            console.log('✅ Socket already connected:', this.socket.id);
            return Promise.resolve(this.socket);
        }

        // Connection in progress
        if (this.isConnecting && this.connectionPromise) {
            console.log('⏳ Socket connection already in progress...');
            return this.connectionPromise;
        }

        // Socket exists but disconnected - try to reconnect
        if (this.socket && !this.socket.connected && !this.socket.disconnected) {
            console.log('🔄 Reconnecting existing socket...');
            this.socket.connect();
            return Promise.resolve(this.socket);
        }

        // Create new connection
        this.isConnecting = true;
        this.connectionPromise = new Promise((resolve, reject) => {
            try {
                console.log('📡 Creating new Socket.IO connection to:', SOCKET_URL);
                
                this.socket = io(SOCKET_URL, {
                    path: '/socket.io',
                    withCredentials: true,
                    reconnection: true,
                    reconnectionDelay: 1000,
                    reconnectionDelayMax: 5000,
                    reconnectionAttempts: 10,
                    // Prefer polling first for strict proxies, then upgrade to websocket
                    transports: ['polling', 'websocket'],
                    timeout: 20000,
                    // Prevent multiple connections
                    forceNew: false,
                    multiplex: true
                });

                this.socket.on('connect', () => {
                    console.log('🔌 Socket connected successfully:', this.socket.id);
                    this.isConnecting = false;
                    
                    // Rejoin session if we were in one
                    if (this.currentSessionId) {
                        console.log('🔄 Rejoining previous session:', this.currentSessionId);
                        this.joinSession(this.currentSessionId);
                    }
                    
                    resolve(this.socket);
                });

                this.socket.on('disconnect', (reason) => {
                    console.log('👋 Socket disconnected. Reason:', reason);
                });

                this.socket.on('connect_error', (error) => {
                    console.error('❌ Socket connection error:', error.message);
                    console.error('   details:', {
                        description: error?.description,
                        context: error?.context,
                        type: error?.type,
                        url: SOCKET_URL
                    });
                    if (this.isConnecting) {
                        this.isConnecting = false;
                        reject(error);
                    }
                });

                this.socket.on('error', (error) => {
                    console.error('❌ Socket error:', error);
                });

                this.socket.on('session_joined', (data) => {
                    console.log('✅ Successfully joined session room:', data.sessionId);
                });

                // Timeout fallback
                setTimeout(() => {
                    if (this.isConnecting) {
                        this.isConnecting = false;
                        reject(new Error('Socket connection timeout'));
                    }
                }, 20000);

            } catch (error) {
                console.error('❌ Error creating socket connection:', error);
                this.isConnecting = false;
                reject(error);
            }
        });

        return this.connectionPromise;
    }

    /**
     * Join a session room
     * @param {string} sessionId - Session ID to join
     */
    joinSession(sessionId) {
        if (!sessionId) {
            console.error('❌ Cannot join session: sessionId is required');
            return;
        }

        if (!this.socket) {
            console.log('⏳ Socket not initialized, initializing first...');
            this.connect().then(() => {
                this._joinSessionRoom(sessionId);
            });
            return;
        }

        this._joinSessionRoom(sessionId);
    }

    /**
     * Internal method to join room (ensures socket exists)
     */
    _joinSessionRoom(sessionId) {
        // Leave previous session if different
        if (this.currentSessionId && this.currentSessionId !== sessionId) {
            console.log('👋 Leaving previous session:', this.currentSessionId);
            this.socket.emit('leave_session', this.currentSessionId);
        }

        this.currentSessionId = sessionId;
        
        if (this.socket.connected) {
            console.log('📡 Joining session room:', sessionId);
            this.socket.emit('join_session', sessionId);
        } else {
            console.log('⏳ Socket not connected, will join after connection:', sessionId);
            // Will rejoin on reconnect
        }
    }

    /**
     * Leave a session room
     * @param {string} sessionId - Session ID to leave
     */
    leaveSession(sessionId) {
        if (!sessionId) return;

        if (this.socket?.connected) {
            this.socket.emit('leave_session', sessionId);
            console.log('👋 Left session:', sessionId);
        }

        if (this.currentSessionId === sessionId) {
            this.currentSessionId = null;
        }
    }

    /**
     * Listen for cart updates
     * @param {Function} callback - Callback function to handle cart updates
     * @returns {Function} Cleanup function to remove listener
     */
    onCartUpdate(callback) {
        if (!this.socket) {
            console.warn('⚠️ Socket not initialized, skipping cart update listener');
            return () => {};
        }

        const handler = (data) => {
            console.log('📦 Cart updated event received:', data);
            callback(data);
        };

        this.socket.on('cart_updated', handler);
        
        // Store handler for cleanup
        const listenerId = `cart_updated_${Math.random()}`;
        this.listeners.set(listenerId, { event: 'cart_updated', handler });

        // Return cleanup function
        return () => {
            if (this.socket) {
                this.socket.off('cart_updated', handler);
            }
            this.listeners.delete(listenerId);
        };
    }

    /**
     * Listen for cart cleared events
     * @param {Function} callback - Callback function to handle cart cleared
     * @returns {Function} Cleanup function to remove listener
     */
    onCartCleared(callback) {
        if (!this.socket) {
            console.warn('⚠️ Socket not initialized, skipping cart cleared listener');
            return () => {};
        }

        const handler = (data) => {
            console.log('🗑️ Cart cleared event received:', data);
            callback(data);
        };

        this.socket.on('cart_cleared', handler);
        
        // Store handler for cleanup
        const listenerId = `cart_cleared_${Math.random()}`;
        this.listeners.set(listenerId, { event: 'cart_cleared', handler });

        // Return cleanup function
        return () => {
            if (this.socket) {
                this.socket.off('cart_cleared', handler);
            }
            this.listeners.delete(listenerId);
        };
    }

    /**
     * Listen for order placed events
     * @param {Function} callback - Callback for order_placed event
     * @returns {Function} Cleanup function
     */
    onOrderPlaced(callback) {
        if (!this.socket) {
            console.warn('⚠️ Socket not initialized, skipping order placed listener');
            return () => {};
        }

        const handler = (data) => {
            console.log('🧾 Order placed event received:', data);
            callback(data);
        };

        this.socket.on('order_placed', handler);

        const listenerId = `order_placed_${Math.random()}`;
        this.listeners.set(listenerId, { event: 'order_placed', handler });

        return () => {
            if (this.socket) {
                this.socket.off('order_placed', handler);
            }
            this.listeners.delete(listenerId);
        };
    }

    /**
     * Listen for order status update events
     * @param {Function} callback - Callback for order_status_updated event
     * @returns {Function} Cleanup function
     */
    onOrderStatusUpdated(callback) {
        if (!this.socket) {
            console.warn('⚠️ Socket not initialized, skipping order status listener');
            return () => {};
        }

        const handler = (data) => {
            console.log('🔔 Order status updated event received:', data);
            callback(data);
        };

        this.socket.on('order_status_updated', handler);

        const listenerId = `order_status_updated_${Math.random()}`;
        this.listeners.set(listenerId, { event: 'order_status_updated', handler });

        return () => {
            if (this.socket) {
                this.socket.off('order_status_updated', handler);
            }
            this.listeners.delete(listenerId);
        };
    }

    /**
     * Remove all listeners
     */
    removeAllListeners() {
        this.listeners.forEach((listener) => {
            this.socket?.off(listener.event, listener.handler);
        });
        this.listeners.clear();
    }

    /**
     * Disconnect socket completely
     */
    disconnect() {
        console.log('🔌 Disconnecting socket...');
        
        if (this.currentSessionId && this.socket?.connected) {
            this.socket.emit('leave_session', this.currentSessionId);
        }

        this.removeAllListeners();

        if (this.socket) {
            this.socket.disconnect();
            this.socket = null;
            this.currentSessionId = null;
            this.isConnecting = false;
            this.connectionPromise = null;
            console.log('✅ Socket disconnected and cleaned up');
        }
    }

    /**
     * Get current session ID
     */
    getCurrentSessionId() {
        return this.currentSessionId;
    }

    /**
     * Check if socket is connected
     */
    isConnected() {
        return this.socket?.connected || false;
    }
}

// Create singleton instance
const socketService = new SocketService();

export default socketService;
