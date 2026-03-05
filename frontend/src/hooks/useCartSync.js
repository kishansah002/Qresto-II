import { useEffect, useCallback, useRef } from 'react';
import socketService from '../services/socketService';

/**
 * Custom hook for real-time cart synchronization
 * Manages Socket.IO connection lifecycle and prevents duplicate listeners
 * 
 * @param {string} sessionId - Current session ID
 * @param {Function} onCartUpdate - Callback when cart is updated
 * @param {Function} onCartCleared - Callback when cart is cleared
 * @returns {Object} - Socket status
 */
export const useCartSync = (sessionId, onCartUpdate, onCartCleared) => {
    const cleanupFunctionsRef = useRef([]);
    const lastUpdateTimeRef = useRef(0);
    const socketConnectedRef = useRef(false);
    const currentSessionRef = useRef(null);

    // Memoize callbacks to prevent unnecessary re-renders
    const handleCartUpdate = useCallback((data) => {
        // Prevent duplicate updates within 50ms
        const now = Date.now();
        if (now - lastUpdateTimeRef.current < 50) {
            console.log('⏭️ Skipping duplicate cart update (too soon)');
            return;
        }
        lastUpdateTimeRef.current = now;

        if (onCartUpdate) {
            try {
                onCartUpdate(data);
            } catch (error) {
                console.error('❌ Error in onCartUpdate callback:', error);
            }
        }
    }, [onCartUpdate]);

    const handleCartCleared = useCallback((data) => {
        if (onCartCleared) {
            try {
                onCartCleared(data);
            } catch (error) {
                console.error('❌ Error in onCartCleared callback:', error);
            }
        }
    }, [onCartCleared]);

    useEffect(() => {
        // Skip if no sessionId
        if (!sessionId) {
            console.warn('⚠️ useCartSync: No sessionId provided, skipping setup');
            return;
        }

        // Skip if already set up for this session
        if (currentSessionRef.current === sessionId && socketConnectedRef.current) {
            console.log('✅ useCartSync: Already connected to session:', sessionId);
            return;
        }

        console.log('🔄 useCartSync: Setting up for session:', sessionId);

        let isMounted = true;
        let setupComplete = false;

        // Setup connection and listeners
        const setupCartSync = async () => {
            try {
                // Connect to socket (singleton - won't create duplicates)
                console.log('📡 useCartSync: Connecting socket...');
                await socketService.connect();
                
                if (!isMounted) return;

                // Join the session room
                socketService.joinSession(sessionId);
                currentSessionRef.current = sessionId;
                socketConnectedRef.current = true;

                if (!isMounted) return;

                // Set up listeners - these return cleanup functions
                console.log('👂 useCartSync: Setting up listeners...');
                const cleanupCartUpdate = socketService.onCartUpdate(handleCartUpdate);
                const cleanupCartCleared = socketService.onCartCleared(handleCartCleared);

                if (!isMounted) return;

                // Store cleanup functions
                cleanupFunctionsRef.current = [cleanupCartUpdate, cleanupCartCleared];
                setupComplete = true;

                console.log('✅ useCartSync: Setup complete for session:', sessionId);
            } catch (error) {
                console.error('❌ useCartSync: Setup error:', error);
                if (isMounted) {
                    socketConnectedRef.current = false;
                }
            }
        };

        // Execute setup
        setupCartSync();

        // Cleanup function - runs on unmount or sessionId change
        return () => {
            console.log('🧹 useCartSync: Cleaning up for session:', sessionId);
            isMounted = false;

            // Remove all listeners
            cleanupFunctionsRef.current.forEach((cleanup) => {
                try {
                    cleanup();
                } catch (error) {
                    console.error('❌ Error during cleanup:', error);
                }
            });
            cleanupFunctionsRef.current = [];

            // Leave session room but keep socket connected
            // (other components might still need it)
            socketService.leaveSession(sessionId);
            socketConnectedRef.current = false;
            currentSessionRef.current = null;
        };
    }, [sessionId, handleCartUpdate, handleCartCleared]);

    return {
        isConnected: socketConnectedRef.current,
        sessionId: currentSessionRef.current
    };
};

export default useCartSync;
