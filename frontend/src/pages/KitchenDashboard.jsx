import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, ChefHat, Clock, AlertCircle } from 'lucide-react';
import '../css/kitchenDashboard.css';

const KitchenDashboard = () => {
  const navigate = useNavigate();
  const [kitchenUser, setKitchenUser] = useState(null);

  useEffect(() => {
    // Check if kitchen user is logged in
    const storedKitchenUser = localStorage.getItem('kitchenUser');
    
    // If not a kitchen user, redirect to login
    if (!storedKitchenUser) {
      navigate('/login');
      return;
    }

    try {
      const user = JSON.parse(storedKitchenUser);
      setKitchenUser(user);
    } catch (err) {
      console.error('Error parsing kitchen user:', err);
      handleLogout();
    }
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem('kitchenUser');
    navigate('/login');
  };

  if (!kitchenUser) {
    return (
      <div className="kitchen-dashboard-loading">
        <div className="loading-spinner"></div>
        <p>Loading...</p>
      </div>
    );
  }

  return (
    <div className="kitchen-dashboard-container">
      {/* Header */}
      <header className="kitchen-header">
        <div className="kitchen-header-left">
          <div className="kitchen-logo">
            <ChefHat size={28} />
            <span>Kitchen Dashboard</span>
          </div>
        </div>
        <div className="kitchen-header-right">
          <div className="kitchen-user-info">
            <span className="kitchen-username">{kitchenUser.username}</span>
            <button className="kitchen-logout-btn" onClick={handleLogout} title="Logout">
              <LogOut size={20} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="kitchen-main-content">
        {/* Status Section */}
        <div className="kitchen-status-card">
          <div className="status-card-header">
            <Clock size={24} />
            <h2>Your Status</h2>
          </div>
          <div className="status-card-body">
            <div className="status-info">
              <p className="status-label">Current Status</p>
              <p className={`status-value ${kitchenUser.status}`}>
                {kitchenUser.status === 'active' ? '🟢 Active' : '🔴 Disabled'}
              </p>
            </div>
          </div>
        </div>

        {/* Welcome Section */}
        <div className="kitchen-welcome-card">
          <div className="welcome-icon">
            <ChefHat size={40} />
          </div>
          <h1>Welcome to Kitchen Dashboard</h1>
          <p>You have read-only access to order management and kitchen operations.</p>
        </div>

        {/* Features Grid */}
        <div className="kitchen-features-grid">
          <div className="feature-card">
            <div className="feature-icon">📋</div>
            <h3>View Orders</h3>
            <p>Check incoming orders and manage kitchen workflow</p>
          </div>

          <div className="feature-card">
            <div className="feature-icon">⏱️</div>
            <h3>Real-time Updates</h3>
            <p>Get instant notifications for new orders</p>
          </div>

          <div className="feature-card">
            <div className="feature-icon">✅</div>
            <h3>Status Updates</h3>
            <p>Update order preparation status in real-time</p>
          </div>
        </div>

        {/* Info Box */}
        <div className="kitchen-info-box">
          <div className="info-header">
            <AlertCircle size={20} />
            <h3>Important Information</h3>
          </div>
          <ul className="info-list">
            <li>You have access to orders only</li>
            <li>Your session will expire after inactivity</li>
            <li>All actions are logged for security purposes</li>
            <li>Do not share your login credentials</li>
          </ul>
        </div>
      </main>

      {/* Footer */}
      <footer className="kitchen-footer">
        <p>&copy; 2024 QResto Kitchen System. All rights reserved.</p>
      </footer>
    </div>
  );
};

export default KitchenDashboard;
