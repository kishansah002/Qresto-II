import React, { useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import '../css/sessionExpired.css';

const SessionExpired = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const reason = location.state?.reason || 'Session Expired';
  const message = location.state?.message || 'Please scan the QR code again to continue ordering.';

  useEffect(() => {
    // Redirect to home after 5 seconds if user doesn't click
    const redirectTimer = setTimeout(() => {
      navigate('/');
    }, 5000);

    return () => clearTimeout(redirectTimer);
  }, [navigate]);

  const handleGoHome = () => {
    navigate('/');
  };

  const handleScanQR = () => {
    // Redirect to QR scanner page (or wherever QR codes are scanned)
    navigate('/');
  };

  return (
    <div className="session-expired-container">
      <div className="session-expired-card">
        {/* Icon */}
        <div className="expired-icon">
          <span>⏰</span>
        </div>

        {/* Title */}
        <h1 className="expired-title">{reason}</h1>

        {/* Message */}
        <p className="expired-message">{message}</p>

        {/* Details */}
        <div className="expired-details">
          <p className="detail-text">
            For security reasons, inactive sessions automatically expire after <strong>10 minutes</strong>.
          </p>
        </div>

        {/* Actions */}
        <div className="expired-actions">
          <button 
            className="btn-primary"
            onClick={handleScanQR}
          >
            📱 Scan QR Code Again
          </button>
          <button 
            className="btn-secondary"
            onClick={handleGoHome}
          >
            🏠 Go to Home
          </button>
        </div>

        {/* Auto-redirect message */}
        <p className="auto-redirect-text">
          Redirecting to home in 5 seconds...
        </p>
      </div>
    </div>
  );
};

export default SessionExpired;
