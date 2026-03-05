import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import menuservice from '../services/menuservice';

/**
 * Hook to monitor session status when page becomes visible
 * Detects if session expired while user was away (in recent tabs)
 * Redirects to SessionExpired page if needed
 */
const useSessionVisibilityCheck = () => {
  const navigate = useNavigate();
  const checkTimeoutRef = useRef(null);

  useEffect(() => {
    const getSessionIdFromStorage = (rawValue) => {
      if (!rawValue) return null;

      try {
        const parsed = JSON.parse(rawValue);
        if (typeof parsed === 'string') {
          return parsed;
        }
        return parsed?.session_id || null;
      } catch (parseError) {
        // Backward compatibility: some older flows stored plain session_id string
        return rawValue;
      }
    };

    /**
     * Handle visibility change event
     * Runs when user switches back to this tab/app
     */
    const handleVisibilityChange = async () => {
      // Only check when page becomes visible again
      if (document.visibilityState === 'visible') {
        console.log('📱 Page became visible, checking session...');

        try {
          // Get session ID from localStorage (any table session)
          const sessionKey = Object.keys(localStorage).find(key => 
            key.startsWith('session_')
          );

          if (!sessionKey) {
            // No active session stored
            return;
          }

          const sessionId = getSessionIdFromStorage(localStorage.getItem(sessionKey));

          if (!sessionId) {
            return;
          }

          // Check session status via API
          const response = await menuservice.getActivityStatus(sessionId);
          const { is_valid, status } = response?.data || {};

          console.log('🔍 Session status check:', { is_valid, status });

          // If session is invalid (expired)
          if (!is_valid) {
            console.warn('❌ Session has expired');
            
            // Clear session from localStorage
            localStorage.removeItem(sessionKey);
            
            // Redirect to session expired page
            navigate('/session-expired', { 
              state: { 
                reason: 'Session expired',
                message: 'Please scan the QR code again to continue ordering.' 
              } 
            });
          }
        } catch (error) {
          // If API call fails, still try to validate
          console.error('Error checking session visibility:', error);
          
          // If 404 or 410, session is definitely gone
          if (error?.response?.status === 404 || error?.response?.status === 410) {
            const sessionKey = Object.keys(localStorage).find(key => 
              key.startsWith('session_')
            );
            if (sessionKey) {
              localStorage.removeItem(sessionKey);
            }
            navigate('/session-expired', { 
              state: { 
                reason: 'Session not found',
                message: 'Your session has ended. Please scan the QR code again.' 
              } 
            });
          }
        }
      }
    };

    // Add visibility change listener
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (checkTimeoutRef.current) {
        clearTimeout(checkTimeoutRef.current);
      }
    };
  }, [navigate]);

  return null;
};

export default useSessionVisibilityCheck;
