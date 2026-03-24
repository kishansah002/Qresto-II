import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation } from 'react-router';
import menuservice from '../services/menuservice';
import BottomNavBar from '../components/BottomNavBar';
import socketService from '../services/socketService';
import '../css/Orders.css';

const Orders = () => {
  const navigate = useNavigate();
  const location = useLocation();
  
  // Try to get session data from location state first, then from localStorage
  let sessionId = location.state?.sessionId;
  let userRole = location.state?.userRole;
  let controllerToken = location.state?.controllerToken;
  let email = location.state?.email || sessionStorage.getItem('restaurantEmail');
  
  // If no session data in location.state, try to restore from localStorage
  if (!sessionId && email) {
    // Try to find a session for this restaurant
    const keys = Object.keys(localStorage);
    for (const key of keys) {
      if (key.startsWith('session_') && key.includes(email.replace('@', '_'))) {
        try {
          const sessionData = JSON.parse(localStorage.getItem(key));
          if (sessionData && sessionData.session_id) {
            sessionId = sessionData.session_id;
            userRole = sessionData.role;
            controllerToken = sessionData.controller_token;
            break;
          }
        } catch (e) {
          // Invalid session data, skip
        }
      }
    }
  }
  
  // Also check for controller token in localStorage if not found
  if (sessionId && !controllerToken) {
    controllerToken = localStorage.getItem(`controller_token_${sessionId}`);
  }

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusToast, setStatusToast] = useState({ show: false, message: '' });
  const isMountedRef = useRef(true);
  const knownOrderStatusesRef = useRef({});
  const toastTimeoutRef = useRef(null);

  useEffect(() => {
    isMountedRef.current = true;

    if (!sessionId) {
      navigate('/');
      return;
    }

    const setupOrderSync = async () => {
      await fetchOrders(false);

      try {
        await socketService.connect();
        socketService.joinSession(sessionId);
      } catch (err) {
        console.error('Socket setup failed on Orders page:', err);
      }
    };

    setupOrderSync();

    const pollingInterval = setInterval(() => {
      fetchOrders(true);
    }, 5000);

    const cleanupOrderPlaced = socketService.onOrderPlaced(() => {
      fetchOrders(true);
    });

    const cleanupOrderStatusUpdated = socketService.onOrderStatusUpdated(() => {
      fetchOrders(true);
    });

    return () => {
      isMountedRef.current = false;
      clearInterval(pollingInterval);
      cleanupOrderPlaced();
      cleanupOrderStatusUpdated();
      socketService.leaveSession(sessionId);
      if (toastTimeoutRef.current) {
        clearTimeout(toastTimeoutRef.current);
      }
    };
  }, [sessionId]);

  const fetchOrders = async (silent = false) => {
    try {
      if (!silent) {
        setLoading(true);
      }

      const response = await menuservice.getOrders(sessionId);
      
      if (!isMountedRef.current) return;

      const fetchedOrders = response?.data?.orders || [];

      const nextStatuses = {};
      fetchedOrders.forEach((order) => {
        if (order?.id != null && order?.status) {
          nextStatuses[String(order.id)] = order.status;
        }
      });

      const previousStatuses = knownOrderStatusesRef.current;
      let latestChange = null;

      Object.entries(nextStatuses).forEach(([orderId, status]) => {
        const previousStatus = previousStatuses[orderId];
        if (previousStatus && previousStatus !== status) {
          latestChange = { orderId, status };
        }
      });

      knownOrderStatusesRef.current = nextStatuses;
      setOrders(fetchedOrders);

      if (latestChange) {
        if (toastTimeoutRef.current) {
          clearTimeout(toastTimeoutRef.current);
        }
        const normalizedStatus = latestChange.status.charAt(0).toUpperCase() + latestChange.status.slice(1);
        setStatusToast({ show: true, message: `Order status is now ${normalizedStatus}` });
        toastTimeoutRef.current = setTimeout(() => {
          setStatusToast({ show: false, message: '' });
        }, 2500);
      }

      setError(null);
    } catch (err) {
      if (!isMountedRef.current) return;
      console.error('Error fetching orders:', err);
      setError('Failed to load orders.');
    } finally {
      if (!silent && isMountedRef.current) {
        setLoading(false);
      }
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'placed':
        return '#ffc107'; // Amber
      case 'accepted':
        return '#2196f3'; // Blue
      case 'preparing':
        return '#ff9800'; // Orange
      case 'ready':
        return '#4caf50'; // Green
      default:
        return '#999';
    }
  };

  const getStatusLabel = (status) => {
    return status.charAt(0).toUpperCase() + status.slice(1);
  };

  const getProgressPercentage = (status) => {
    switch (status) {
      case 'placed':
        return 10;
      case 'accepted':
        return 35;
      case 'preparing':
        return 64;
      case 'ready':
        return 100;
      default:
        return 0;
    }
  };

  const isStepActive = (orderStatus, stepStatus) => {
    const statusOrder = ['placed', 'accepted', 'preparing', 'ready'];
    const orderIndex = statusOrder.indexOf(orderStatus);
    const stepIndex = statusOrder.indexOf(stepStatus);
    return orderIndex >= stepIndex;
  };

  const isStepCurrent = (orderStatus, stepStatus) => {
    return orderStatus === stepStatus;
  };

  if (!sessionId) {
    return (
      <div className="orders-page">
        {statusToast.show && <div className="orders-status-toast">{statusToast.message}</div>}
        <header className="orders-header">
          <button className="back-btn" onClick={() => {
            if (email) {
              navigate(`/menu/${email}`);
            } else {
              navigate('/');
            }
          }}>
            ← Back
          </button>
          <h1>Orders</h1>
          <div className="header-spacer"></div>
        </header>
        <div className="orders-error">
          Session not found. Please scan the QR code again or return to the menu.
        </div>
        <BottomNavBar sessionId={null} userRole={null} controllerToken={null} email={email} />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="orders-page">
        {statusToast.show && <div className="orders-status-toast">{statusToast.message}</div>}
        <header className="orders-header">
          <button className="back-btn" onClick={() => navigate(-1)}>
            ← Back
          </button>
          <h1>Orders</h1>
          <div className="header-spacer"></div>
        </header>
        <div className="orders-loading">Loading orders...</div>
        <BottomNavBar sessionId={sessionId} userRole={userRole} controllerToken={controllerToken} email={email} />
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="orders-page">
        {statusToast.show && <div className="orders-status-toast">{statusToast.message}</div>}
        <header className="orders-header">
          <button className="back-btn" onClick={() => navigate(-1)}>
            ←
          </button>
          <h1>Orders</h1>
          <div className="header-spacer"></div>
        </header>

        <div className="no-orders">
          <div className="no-orders-icon">📋</div>
          <p>No orders yet</p>
          <button className="back-to-menu-btn" onClick={() => {
            if (email) {
              navigate(`/menu/${email}`, { state: { sessionId, userRole, controllerToken, email } });
            } else {
              navigate(-1);
            }
          }}>
            Back to Menu
          </button>
        </div>

        <BottomNavBar sessionId={sessionId} userRole={userRole} controllerToken={controllerToken} email={email} />
      </div>
    );
  }

  return (
    <div className="orders-page">
      {statusToast.show && <div className="orders-status-toast">{statusToast.message}</div>}
      <header className="orders-header">
        <button className="back-btn" onClick={() => navigate(-1)}>
          ← Back
        </button>
        <h1>Orders</h1>
        <div className="header-spacer"></div>
      </header>

      {error && <div className="orders-error">{error}</div>}

      <div className="orders-container">
        {orders.map((order, index) => (
          <div key={order.id} className="order-batch">
            <div className="order-header">
              <div className="order-id">Order {index + 1}</div>
              <div 
                className="order-status" 
                style={{ backgroundColor: getStatusColor(order.status) }}
              >
                {getStatusLabel(order.status)}
              </div>
            </div>

            {/* Progress Bar */}
            <div className="order-progress">
              <div className="progress-steps">
                <div className="progress-line">
                  <div 
                    className="progress-line-fill" 
                    style={{ width: `${getProgressPercentage(order.status)}%` }}
                  ></div>
                </div>
                
                <div className={`progress-step ${isStepActive(order.status, 'placed') ? 'completed' : ''} ${isStepCurrent(order.status, 'placed') ? 'active' : ''}`}>
                  <div className="step-circle"></div>
                  <div className="step-label">Placed</div>
                </div>
                
                <div className={`progress-step ${isStepActive(order.status, 'accepted') ? 'completed' : ''} ${isStepCurrent(order.status, 'accepted') ? 'active' : ''}`}>
                  <div className="step-circle"></div>
                  <div className="step-label">Accepted</div>
                </div>
                
                <div className={`progress-step ${isStepActive(order.status, 'preparing') ? 'completed' : ''} ${isStepCurrent(order.status, 'preparing') ? 'active' : ''}`}>
                  <div className="step-circle"></div>
                  <div className="step-label">Preparing</div>
                </div>
                
                <div className={`progress-step ${isStepActive(order.status, 'ready') ? 'completed' : ''} ${isStepCurrent(order.status, 'ready') ? 'active' : ''}`}>
                  <div className="step-circle"></div>
                  <div className="step-label">Ready</div>
                </div>
              </div>
            </div>

            <div className="order-items">
              {order.items && order.items.length > 0 ? (
                order.items.map((item, itemIndex) => {
                  const halfQty = Number(item.half_quantity || 0);
                  const fullQty = Number(item.full_quantity || 0);
                  const fullPrice = Number(item.price || 0);
                  const halfPrice = Number(item.half_price || fullPrice || 0);

                  return (
                    <div key={itemIndex} className="order-item">
                      <span className="item-name">{item.item_name}</span>
                      <div className="order-item-lines">
                        {halfQty > 0 && (
                          <div className="item-quantity-text">
                            <span className="portion-tag">Half</span>
                            {halfQty} × ₹{Math.floor(halfPrice)} = ₹{Math.floor(halfQty * halfPrice)}
                          </div>
                        )}
                        {fullQty > 0 && (
                          <div className="item-quantity-text">
                            <span className="portion-tag">Full</span>
                            {fullQty} × ₹{Math.floor(fullPrice)} = ₹{Math.floor(fullQty * fullPrice)}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="order-item">
                  <span className="item-name">No items</span>
                </div>
              )}
            </div>

            <div className="order-total">
              Total: ₹{Math.floor(order.total_amount || 0)}
            </div>

            <div className="order-time">
              {new Date(order.created_at).toLocaleDateString()} {new Date(order.created_at).toLocaleTimeString()}
            </div>
          </div>
        ))}
      </div>

      <BottomNavBar sessionId={sessionId} userRole={userRole} controllerToken={controllerToken} email={email} />
    </div>
  );
};

export default Orders;
