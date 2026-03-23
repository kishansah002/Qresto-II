import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import menuservice from '../services/menuservice';
import useCartSync from '../hooks/useCartSync';
import BottomNavBar from '../components/BottomNavBar';
import '../css/Cart.css';

const Cart = () => {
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

  const [cartItems, setCartItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [total, setTotal] = useState(0);
  const [itemCount, setItemCount] = useState(0);
  const [updatingItem, setUpdatingItem] = useState({});
  const [placingOrder, setPlacingOrder] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [statusToast, setStatusToast] = useState({ show: false, message: '' });
  const knownOrderStatusesRef = useRef({});
  const orderStatusInitializedRef = useRef(false);
  const toastTimeoutRef = useRef(null);

  // Real-time cart synchronization
  useCartSync(
    sessionId,
    // On cart update
    (data) => {
      console.log('🔄 Real-time cart update received');
      if (data.cart) {
        updateCartDisplay(data.cart);
      }
    },
    // On cart cleared
    () => {
      console.log('🗑️ Cart cleared event received');
      setCartItems([]);
      setTotal(0);
      setItemCount(0);
    }
  );

  useEffect(() => {
    if (!sessionId) {
      navigate('/');
      return;
    }

    fetchCart();
  }, [sessionId]);

  useEffect(() => {
    if (!sessionId) return;

    let isMounted = true;

    const normalizeStatus = (status) => {
      if (!status || typeof status !== 'string') return 'Updated';
      return status.charAt(0).toUpperCase() + status.slice(1);
    };

    const showStatusToast = (message) => {
      if (toastTimeoutRef.current) {
        clearTimeout(toastTimeoutRef.current);
      }
      setStatusToast({ show: true, message });
      toastTimeoutRef.current = setTimeout(() => {
        setStatusToast({ show: false, message: '' });
      }, 2500);
    };

    const checkOrderStatusChanges = async (isInitial = false) => {
      try {
        const response = await menuservice.getOrders(sessionId);
        if (!isMounted) return;

        const fetchedOrders = response?.data?.orders || [];
        const nextStatuses = {};

        fetchedOrders.forEach((order) => {
          if (order?.id != null && order?.status) {
            nextStatuses[String(order.id)] = order.status;
          }
        });

        if (!orderStatusInitializedRef.current || isInitial) {
          knownOrderStatusesRef.current = nextStatuses;
          orderStatusInitializedRef.current = true;
          return;
        }

        let latestChange = null;
        Object.entries(nextStatuses).forEach(([orderId, status]) => {
          const previousStatus = knownOrderStatusesRef.current[orderId];
          if (previousStatus && previousStatus !== status) {
            latestChange = { orderId, status };
          }
        });

        knownOrderStatusesRef.current = nextStatuses;

        if (latestChange) {
          showStatusToast(`Order #${latestChange.orderId} is now ${normalizeStatus(latestChange.status)}`);
        }
      } catch (err) {
        // Silent retry via interval
      }
    };

    checkOrderStatusChanges(true);
    const intervalId = setInterval(() => checkOrderStatusChanges(false), 5000);

    return () => {
      isMounted = false;
      clearInterval(intervalId);
    };
  }, [sessionId]);

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current) {
        clearTimeout(toastTimeoutRef.current);
      }
    };
  }, []);

  const updateCartDisplay = (cartData) => {
    if (cartData.items) {
      // Transform items to include both half and full as separate entries
      const expandedItems = [];
      let totalPrice = 0;
      let totalItems = 0;

      cartData.items.forEach((item) => {
        if (item.half_quantity > 0) {
          const halfPrice = item.half_price || item.price;
          expandedItems.push({
            item_id: item.item_id,
            name: item.name,
            price: halfPrice,
            quantity: item.half_quantity,
            price_type: 'half',
            display_name: `${item.name} (Half)`
          });
          totalPrice += item.half_quantity * halfPrice;
          totalItems += item.half_quantity;
        }

        if (item.full_quantity > 0) {
          expandedItems.push({
            item_id: item.item_id,
            name: item.name,
            price: item.price,
            quantity: item.full_quantity,
            price_type: 'full',
            display_name: `${item.name} (Full)`
          });
          totalPrice += item.full_quantity * item.price;
          totalItems += item.full_quantity;
        }
      });

      setCartItems(expandedItems);
      setTotal(totalPrice);
      setItemCount(totalItems);
    }

    if (cartData.summary) {
      setTotal(cartData.summary.total || 0);
      setItemCount(cartData.summary.items || 0);
    }
  };

  const fetchCart = async () => {
    try {
      setLoading(true);
      const response = await menuservice.getCart(sessionId);

      if (response?.data) {
        updateCartDisplay(response.data);
      }

      setError(null);
    } catch (err) {
      console.error('Error fetching cart:', err);
      setError('Failed to load cart items.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuantityChange = async (itemId, priceType, newQuantity) => {
    if (newQuantity < 0) return;

    const cartKey = `${itemId}-${priceType}`;
    setUpdatingItem((prev) => ({ ...prev, [cartKey]: true }));

    try {
      if (newQuantity === 0) {
        await menuservice.removeFromCart(sessionId, itemId, priceType);
      } else {
        await menuservice.updateCartQuantity(sessionId, itemId, newQuantity, priceType);
      }

      // Reconcile immediately for current device; socket keeps other devices in sync
      fetchCart();
    } catch (err) {
      console.error('Error updating quantity:', err);
      setError('Failed to update quantity.');
    } finally {
      setUpdatingItem((prev) => ({ ...prev, [cartKey]: false }));
    }
  };

  const handleRemoveItem = async (itemId, priceType) => {
    const cartKey = `${itemId}-${priceType}`;
    setUpdatingItem((prev) => ({ ...prev, [cartKey]: true }));

    try {
      await menuservice.removeFromCart(sessionId, itemId, priceType);
      // Reconcile immediately for current device; socket keeps other devices in sync
      fetchCart();
    } catch (err) {
      console.error('Error removing item:', err);
      setError('Failed to remove item.');
    } finally {
      setUpdatingItem((prev) => ({ ...prev, [cartKey]: false }));
    }
  };

  const handlePlaceOrder = async () => {
    if (!sessionId || !controllerToken) {
      setError('Controller token missing. Please return to menu and try again.');
      return;
    }

    if (placingOrder) return;

    try {
      setPlacingOrder(true);
      setError(null);

      await menuservice.placeOrder(sessionId, controllerToken);

      // Show success state
      setOrderPlaced(true);
      setCartItems([]);
      setTotal(0);
      setItemCount(0);
    } catch (err) {
      console.error('Error placing order:', err);
      const apiMessage = err?.response?.data?.message;
      setError(apiMessage || 'Failed to place order. Please try again.');
    } finally {
      setPlacingOrder(false);
    }
  };

  if (!sessionId) {
    return (
      <div className="cart-page">
        {statusToast.show && (
          <div className="cart-status-toast">{statusToast.message}</div>
        )}
        <header className="cart-header">
          <button className="back-btn" onClick={() => {
            if (email) {
              navigate(`/menu/${email}`);
            } else {
              navigate('/');
            }
          }}>
            ← Back
          </button>
          <h1>Your Cart</h1>
          <div className="header-spacer"></div>
        </header>
        <div className="cart-error">
          Session not found. Please scan the QR code again or return to the menu.
        </div>
        <BottomNavBar sessionId={null} userRole={null} controllerToken={null} email={email} />
      </div>
    );
  }

  // Show order placed success state
  if (orderPlaced) {
    return (
      <div className="cart-page">
        {statusToast.show && (
          <div className="cart-status-toast">{statusToast.message}</div>
        )}
        <header className="cart-header">
          <button className="back-btn" onClick={() => navigate(-1)}>
            ← Back
          </button>
          <h1>Your Cart</h1>
          <div className="header-spacer"></div>
        </header>

        <div className="order-success-container">
          <div className="success-badge">Order Confirmed</div>
          <h2>Order Placed Successfully</h2>
          <p>Your order has been sent to the kitchen and is being prepared.</p>
          <div className="success-meta">
            Track status updates in real-time from the orders page.
          </div>
          
          <button 
            className="check-order-btn"
            onClick={() => navigate('/orders', { state: { sessionId, userRole, controllerToken, email } })}
          >
            View Order Status
          </button>

          <button 
            className="continue-shopping-btn success-secondary-btn"
            onClick={() => {
              setOrderPlaced(false);
              if (email) {
                navigate(`/menu/${email}`, { state: { sessionId, userRole, controllerToken, email } });
              } else {
                navigate(-1);
              }
            }}
          >
            Place New Order
          </button>
        </div>

        <BottomNavBar sessionId={sessionId} userRole={userRole} controllerToken={controllerToken} email={email} />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="cart-page">
        {statusToast.show && (
          <div className="cart-status-toast">{statusToast.message}</div>
        )}
        <div className="cart-loading">Loading cart...</div>
      </div>
    );
  }

  if (cartItems.length === 0) {
    return (
      <div className="cart-page">
        {statusToast.show && (
          <div className="cart-status-toast">{statusToast.message}</div>
        )}
        <header className="cart-header">
          <button className="back-btn" onClick={() => navigate(-1)}>
            ←
          </button>
          <h1>Your Cart</h1>
          <div className="header-spacer"></div>
        </header>

        <div className="empty-cart">
          <div className="empty-icon">🛒</div>
          <p>Your cart is empty</p>
          <button className="continue-shopping-btn" onClick={() => navigate(-1)}>
            Continue Ordering
          </button>
        </div>

        <BottomNavBar sessionId={sessionId} userRole={userRole} controllerToken={controllerToken} email={email} />
      </div>
    );
  }

  return (
    <div className="cart-page">
      {statusToast.show && (
        <div className="cart-status-toast">{statusToast.message}</div>
      )}
      <header className="cart-header">
        <button className="back-btn" onClick={() => navigate(-1)}>
          ←
        </button>
        <h1>Your Cart</h1>
        <div className="header-spacer"></div>
      </header>

      {error && <div className="cart-error">{error}</div>}

      <div className="cart-items-container">
        {cartItems.map((item) => {
          const cartKey = `${item.item_id}-${item.price_type}`;
          const portionClass = item.price_type === 'half' ? 'half-portion' : 'full-portion';
          
          return (
            <div key={cartKey} className={`cart-item ${portionClass}`}>
              <div className="item-details">
                <div className="item-name">{item.display_name}</div>
                <div className="item-meta">
                  {/* <span className="item-price">₹{Math.floor(item.price || 0)}</span> */}
                  <span className="item-quantity-text">
                    {item.quantity} × ₹{Math.floor(item.price || 0)} = ₹{Math.floor((item.quantity * (item.price || 0)))}
                  </span>
                </div>
              </div>

              <div className="item-controls">
                <div className={`quantity-selector ${portionClass}`}>
                  <button
                    className="qty-btn"
                    onClick={() => handleQuantityChange(item.item_id, item.price_type, item.quantity - 1)}
                    disabled={updatingItem[cartKey]}
                  >
                    −
                  </button>
                  <span className="qty-display">{item.quantity}</span>
                  <button
                    className="qty-btn"
                    onClick={() => handleQuantityChange(item.item_id, item.price_type, item.quantity + 1)}
                    disabled={updatingItem[cartKey]}
                  >
                    +
                  </button>
                </div>
                <button
                  className="remove-btn"
                  onClick={() => handleRemoveItem(item.item_id, item.price_type)}
                  disabled={updatingItem[cartKey]}
                >
                  Remove
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="cart-summary">
        <div className="summary-row">
          <span>Items:</span>
          <span>{itemCount}</span>
        </div>
        <div className="summary-row">
          <span>Subtotal:</span>
          <span>₹{Math.floor(total)}</span>
        </div>
        <div className="summary-row total-row">
          <span>Total:</span>
          <span>₹{Math.floor(total)}</span>
        </div>
      </div>

      {userRole === 'controller' && (
        <div className="cart-actions">
          <button
            className="checkout-btn"
            onClick={handlePlaceOrder}
            disabled={placingOrder || itemCount === 0}
          >
            {placingOrder ? 'Placing Order...' : 'Place Your Order'}
          </button>
        </div>
      )}

      <BottomNavBar sessionId={sessionId} userRole={userRole} controllerToken={controllerToken} email={email} />
    </div>
  );
};

export default Cart;
