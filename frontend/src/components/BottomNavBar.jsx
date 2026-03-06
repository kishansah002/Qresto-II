import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import '../css/BottomNavBar.css';

const BottomNavBar = ({ sessionId, userRole, controllerToken, email }) => {
  const navigate = useNavigate();
  const location = useLocation();

  const navigateTo = (path, state = {}) => {
    navigate(path, { 
      state: { 
        sessionId, 
        userRole, 
        controllerToken,
        ...state 
      } 
    });
  };

  const isActive = (path) => {
    if (path === '/menu' || path === '/menu/:email') {
      return location.pathname.includes('/menu');
    }
    return location.pathname === path;
  };

  const handleMenuClick = () => {
    if (email) {
      // Get the table code from sessionStorage
      const tableCode = sessionStorage.getItem('tableCode');
      const menuUrl = tableCode ? `/menu/${email}?table=${tableCode}` : `/menu/${email}`;
      navigateTo(menuUrl);
    } else {
      // Try to get email from sessionStorage or localStorage
      const storedEmail = sessionStorage.getItem('restaurantEmail') || localStorage.getItem('restaurantEmail');
      if (storedEmail) {
        const tableCode = sessionStorage.getItem('tableCode');
        const menuUrl = tableCode ? `/menu/${storedEmail}?table=${tableCode}` : `/menu/${storedEmail}`;
        navigateTo(menuUrl);
      } else {
        // Fallback: go back
        navigate(-1);
      }
    }
  };

  return (
    <nav className="bottom-nav-bar">
      <button 
        className={`nav-button ${isActive('/menu') ? 'active' : ''}`}
        onClick={handleMenuClick}
      >
        <span className="nav-icon">🍽️</span>
        <span className="nav-label">Menu</span>
      </button>
      
      <button 
        className={`nav-button ${isActive('/cart') ? 'active' : ''}`}
        onClick={() => navigateTo('/cart')}
      >
        <span className="nav-icon">🛒</span>
        <span className="nav-label">Cart</span>
      </button>
      
      <button 
        className={`nav-button ${isActive('/orders') ? 'active' : ''}`}
        onClick={() => navigateTo('/orders')}
      >
        <span className="nav-icon">📋</span>
        <span className="nav-label">Orders</span>
      </button>
    </nav>
  );
};

export default BottomNavBar;
