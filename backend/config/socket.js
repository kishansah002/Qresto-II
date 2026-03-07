const { Server } = require('socket.io');

let io = null;

const normalizeSessionId = (sessionId) => {
    if (sessionId === undefined || sessionId === null) return '';
    return String(sessionId).trim();
};

/**
 * Initialize Socket.IO server
 * @param {http.Server} server - HTTP server instance from http.createServer()
 * @returns {Server} Socket.IO server instance
 */
function initializeSocket(server) {
    if (io) {
        console.warn('⚠️ Socket.IO already initialized, returning existing instance');
        return io;
    }

    try {
        const allowedSocketOrigins = [
            process.env.FRONTEND_URL,
            'https://web.qresto.in',
            'https://app.qresto.in',
            'http://localhost:5173'
        ].filter(Boolean);

        io = new Server(server, {
            cors: {
                origin: (origin, callback) => {
                    const isLocalhost = /^http:\/\/localhost:\d+$/.test(origin || '');
                    if (!origin || allowedSocketOrigins.includes(origin) || isLocalhost) {
                        callback(null, true);
                        return;
                    }
                    callback(new Error(`Socket CORS blocked origin: ${origin}`));
                },
                methods: ['GET', 'POST', 'OPTIONS'],
                credentials: true,
                allowEIO3: true
            },
            pingTimeout: 60000,
            pingInterval: 25000,
            maxHttpBufferSize: 1e6,
            transports: ['websocket', 'polling']
        });

        io.on('connection', (socket) => {
            console.log('🔌 New client connected:', socket.id);
            const clientIp = socket.handshake.address;
            const origin = socket.handshake.headers?.origin;
            console.log('   IP:', clientIp);
            console.log('   Origin:', origin || 'unknown');

            /**
             * Event: Client joins a session room
             * Data: sessionId (string)
             * 
             * After this, all events emitted to this sessionId room
             * will be received by all clients in that room
             */
            socket.on('join_session', (sessionId) => {
                const normalizedSessionId = normalizeSessionId(sessionId);

                if (!normalizedSessionId) {
                    console.error('❌ Invalid sessionId provided to join_session:', sessionId);
                    socket.emit('error', { message: 'Invalid session_id' });
                    return;
                }

                // Leave any previous rooms (except default socket.id room)
                const previousRooms = Array.from(socket.rooms).filter(room => room !== socket.id);
                if (previousRooms.length > 0) {
                    console.log(`   Leaving previous rooms:`, previousRooms);
                    previousRooms.forEach(room => socket.leave(room));
                }

                // Join new session room
                socket.join(normalizedSessionId);
                const clientsInRoom = getClientsInRoom(normalizedSessionId);
                console.log(`✅ Socket ${socket.id} joined session room: ${normalizedSessionId}`);
                console.log(`   Room ${normalizedSessionId} clients: ${clientsInRoom.length}`);
                
                // Notify the client they've joined
                socket.emit('session_joined', { 
                    sessionId: normalizedSessionId,
                    socketId: socket.id,
                    message: 'Successfully joined session'
                });

                // Optionally notify others in the room
                socket.to(normalizedSessionId).emit('user_joined', {
                    socketId: socket.id,
                    message: `Another user joined session ${normalizedSessionId}`
                });
            });

            /**
             * Event: Client leaves a session room
             */
            socket.on('leave_session', (sessionId) => {
                const normalizedSessionId = normalizeSessionId(sessionId);
                if (!normalizedSessionId) return;

                socket.leave(normalizedSessionId);
                console.log(`👋 Socket ${socket.id} left session: ${normalizedSessionId}`);

                // Notify others that user left
                socket.to(normalizedSessionId).emit('user_left', {
                    socketId: socket.id,
                    message: `User left session ${normalizedSessionId}`
                });
            });

            /**
             * Event: Dashboard user joins dashboard room
             * Data: { restaurantId }
             */
            socket.on('join_dashboard', (data) => {
                const restaurantId = data?.restaurantId;
                if (!restaurantId) {
                    console.error('❌ Invalid restaurantId provided to join_dashboard');
                    socket.emit('error', { message: 'Invalid restaurant_id' });
                    return;
                }

                const roomName = `dashboard-${restaurantId}`;
                socket.join(roomName);
                const clientsInRoom = getClientsInRoom(roomName);
                console.log(`📊 Socket ${socket.id} joined dashboard room: ${roomName}`);
                console.log(`   Dashboard clients: ${clientsInRoom.length}`);
                
                socket.emit('dashboard_joined', {
                    restaurantId,
                    roomName,
                    message: 'Successfully joined dashboard'
                });
            });

            /**
             * Event: Dashboard user leaves dashboard room
             */
            socket.on('leave_dashboard', (data) => {
                const restaurantId = data?.restaurantId;
                if (!restaurantId) return;

                const roomName = `dashboard-${restaurantId}`;
                socket.leave(roomName);
                console.log(`👋 Socket ${socket.id} left dashboard room: ${roomName}`);
            });

            /**
             * Event: Client disconnection
             */
            socket.on('disconnect', (reason) => {
                console.log(`🔌 Socket ${socket.id} disconnected. Reason: ${reason}`);
            });

            /**
             * Event: Socket errors
             */
            socket.on('error', (error) => {
                console.error(`❌ Socket ${socket.id} error:`, error);
            });
        });

        console.log('✅ Socket.IO server initialized successfully');
        console.log('   CORS Origin:', process.env.FRONTEND_URL || 'http://localhost:5173');
        
        return io;
    } catch (error) {
        console.error('❌ Failed to initialize Socket.IO:', error);
        throw error;
    }
}

/**
 * Get the Socket.IO server instance
 * @returns {Server} Socket.IO server instance
 * @throws {Error} If Socket.IO not initialized
 */
function getIO() {
    if (!io) {
        throw new Error('Socket.IO not initialized. Call initializeSocket(server) first.');
    }
    return io;
}

/**
 * Emit cart update to all clients in a session room
 * 
 * @param {string} sessionId - Session ID (room name)
 * @param {Object} cartData - Updated cart data
 * @param {Array} cartData.items - Cart items array
 * @param {Object} cartData.summary - Cart summary (total, items count)
 * 
 * IMPORTANT: This function is called AFTER the database is updated
 * It broadcasts to ALL clients in the session room via Socket.IO
 */
function emitCartUpdate(sessionId, cartData) {
    if (!io) {
        console.warn('⚠️ Socket.IO not initialized, cannot emit cart update');
        return;
    }

    const normalizedSessionId = normalizeSessionId(sessionId);

    if (!normalizedSessionId) {
        console.error('❌ Cannot emit cart update: sessionId is required');
        return;
    }

    const eventPayload = {
        session_id: normalizedSessionId,
        cart: cartData,
        timestamp: new Date().toISOString()
    };

    const clientsInRoom = getClientsInRoom(normalizedSessionId);
    console.log(`📢 Broadcasting cart_updated to session room: ${normalizedSessionId}`);
    console.log(`   Clients in room: ${clientsInRoom.length}`);
    console.log(`   Items: ${cartData.items?.length || 0}, Total: ₹${cartData.summary?.total || 0}`);
    
    // Emit to all clients in the room (including sender)
    io.to(normalizedSessionId).emit('cart_updated', eventPayload);
}

/**
 * Emit cart cleared event to all clients in a session room
 * 
 * @param {string} sessionId - Session ID (room name)
 * 
 * Called when controller clears the entire cart
 */
function emitCartCleared(sessionId) {
    if (!io) {
        console.warn('⚠️ Socket.IO not initialized, cannot emit cart cleared');
        return;
    }

    const normalizedSessionId = normalizeSessionId(sessionId);

    if (!normalizedSessionId) {
        console.error('❌ Cannot emit cart cleared: sessionId is required');
        return;
    }

    const eventPayload = {
        session_id: normalizedSessionId,
        timestamp: new Date().toISOString()
    };

    const clientsInRoom = getClientsInRoom(normalizedSessionId);
    console.log(`🗑️ Broadcasting cart_cleared to session room: ${normalizedSessionId}`);
    console.log(`   Clients in room: ${clientsInRoom.length}`);
    
    // Emit to all clients in the room
    io.to(normalizedSessionId).emit('cart_cleared', eventPayload);
}

/**
 * Emit order placed event to all clients in a session room.
 */
function emitOrderPlaced(sessionId, orderData) {
    if (!io) {
        console.warn('⚠️ Socket.IO not initialized, cannot emit order placed');
        return;
    }

    const normalizedSessionId = normalizeSessionId(sessionId);
    if (!normalizedSessionId) {
        console.error('❌ Cannot emit order placed: sessionId is required');
        return;
    }

    const clientsInRoom = getClientsInRoom(normalizedSessionId);
    console.log(`🧾 Broadcasting order_placed to session room: ${normalizedSessionId}`);
    console.log(`   Clients in room: ${clientsInRoom.length}`);

    io.to(normalizedSessionId).emit('order_placed', {
        session_id: normalizedSessionId,
        order: orderData,
        timestamp: new Date().toISOString()
    });
}

/**
 * Get connected clients count
 */
function getConnectedClientsCount() {
    if (!io) return 0;
    return io.engine.clientsCount;
}

/**
 * Get clients in a specific room
 */
function getClientsInRoom(sessionId) {
    if (!io) return [];
    const room = io.sockets.adapter.rooms.get(sessionId);
    return room ? Array.from(room) : [];
}

/**
 * Emit new order event to dashboard
 * Called when customer places an order
 */
function emitNewOrder(restaurantId, orderData) {
    if (!io) {
        console.warn('⚠️ Socket.IO not initialized, cannot emit new order');
        return;
    }

    const roomName = `dashboard-${restaurantId}`;
    const clientsInRoom = getClientsInRoom(roomName);
    
    console.log(`🔔 Broadcasting new_order to dashboard room: ${roomName}`);
    console.log(`   Clients in room: ${clientsInRoom.length}`);
    console.log(`   Table: ${orderData.table_number}, Order ID: ${orderData.order_id}`);

    io.to(roomName).emit('new_order', {
        restaurant_id: restaurantId,
        order: orderData,
        timestamp: new Date().toISOString()
    });
}

/**
 * Emit order status update event to dashboard
 */
function emitOrderStatusUpdate(restaurantId, orderData) {
    if (!io) {
        console.warn('⚠️ Socket.IO not initialized, cannot emit order status update');
        return;
    }

    const roomName = `dashboard-${restaurantId}`;
    const clientsInRoom = getClientsInRoom(roomName);
    
    console.log(`📊 Broadcasting order_status_update to dashboard room: ${roomName}`);
    console.log(`   Clients in room: ${clientsInRoom.length}`);
    console.log(`   Order ID: ${orderData.order_id}, Status: ${orderData.status}`);

    io.to(roomName).emit('order_status_update', {
        restaurant_id: restaurantId,
        order: orderData,
        timestamp: new Date().toISOString()
    });
}

/**
 * Emit session status update event to dashboard
 */
function emitSessionStatusUpdate(restaurantId, sessionData) {
    if (!io) {
        console.warn('⚠️ Socket.IO not initialized, cannot emit session status update');
        return;
    }

    const roomName = `dashboard-${restaurantId}`;
    const clientsInRoom = getClientsInRoom(roomName);
    
    console.log(`🔄 Broadcasting session_status_update to dashboard room: ${roomName}`);
    console.log(`   Clients in room: ${clientsInRoom.length}`);
    console.log(`   Table: ${sessionData.table_number}, Status: ${sessionData.status}`);

    io.to(roomName).emit('session_status_update', {
        restaurant_id: restaurantId,
        session: sessionData,
        timestamp: new Date().toISOString()
    });
}

/**
 * Join dashboard room for a restaurant
 * Called from frontend when user opens dashboard
 */
function joinDashboardRoom(socket, restaurantId) {
    const roomName = `dashboard-${restaurantId}`;
    socket.join(roomName);
    console.log(`✅ Socket ${socket.id} joined dashboard room: ${roomName}`);
}

/**
 * Leave dashboard room
 */
function leaveDashboardRoom(socket, restaurantId) {
    const roomName = `dashboard-${restaurantId}`;
    socket.leave(roomName);
    console.log(`👋 Socket ${socket.id} left dashboard room: ${roomName}`);
}

module.exports = {
    initializeSocket,
    getIO,
    emitCartUpdate,
    emitCartCleared,
    emitOrderPlaced,
    emitNewOrder,
    emitOrderStatusUpdate,
    emitSessionStatusUpdate,
    joinDashboardRoom,
    leaveDashboardRoom,
    getConnectedClientsCount,
    getClientsInRoom
};
