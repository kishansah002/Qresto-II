const { Server } = require('socket.io');

let io = null;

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
        io = new Server(server, {
            cors: {
                origin: process.env.FRONTEND_URL || 'http://localhost:5173',
                methods: ['GET', 'POST'],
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
            console.log('   IP:', clientIp);

            /**
             * Event: Client joins a session room
             * Data: sessionId (string)
             * 
             * After this, all events emitted to this sessionId room
             * will be received by all clients in that room
             */
            socket.on('join_session', (sessionId) => {
                if (!sessionId || typeof sessionId !== 'string') {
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
                socket.join(sessionId);
                console.log(`✅ Socket ${socket.id} joined session room: ${sessionId}`);
                
                // Notify the client they've joined
                socket.emit('session_joined', { 
                    sessionId,
                    socketId: socket.id,
                    message: 'Successfully joined session'
                });

                // Optionally notify others in the room
                socket.to(sessionId).emit('user_joined', {
                    socketId: socket.id,
                    message: `Another user joined session ${sessionId}`
                });
            });

            /**
             * Event: Client leaves a session room
             */
            socket.on('leave_session', (sessionId) => {
                if (!sessionId) return;

                socket.leave(sessionId);
                console.log(`👋 Socket ${socket.id} left session: ${sessionId}`);

                // Notify others that user left
                socket.to(sessionId).emit('user_left', {
                    socketId: socket.id,
                    message: `User left session ${sessionId}`
                });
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

    if (!sessionId) {
        console.error('❌ Cannot emit cart update: sessionId is required');
        return;
    }

    const eventPayload = {
        session_id: sessionId,
        cart: cartData,
        timestamp: new Date().toISOString()
    };

    console.log(`📢 Broadcasting cart_updated to session room: ${sessionId}`);
    console.log(`   Items: ${cartData.items?.length || 0}, Total: ₹${cartData.summary?.total || 0}`);
    
    // Emit to all clients in the room (including sender)
    io.to(sessionId).emit('cart_updated', eventPayload);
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

    if (!sessionId) {
        console.error('❌ Cannot emit cart cleared: sessionId is required');
        return;
    }

    const eventPayload = {
        session_id: sessionId,
        timestamp: new Date().toISOString()
    };

    console.log(`🗑️ Broadcasting cart_cleared to session room: ${sessionId}`);
    
    // Emit to all clients in the room
    io.to(sessionId).emit('cart_cleared', eventPayload);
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

module.exports = {
    initializeSocket,
    getIO,
    emitCartUpdate,
    emitCartCleared,
    getConnectedClientsCount,
    getClientsInRoom
};
