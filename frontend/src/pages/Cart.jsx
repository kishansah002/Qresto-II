import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import menuservice from '../services/menuservice';
import useCartSync from '../hooks/useCartSync';
import '../css/Cart.css';

const Cart = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const sessionId = location.state?.sessionId;
  const userRole = location.state?.userRole;
  const controllerToken = location.state?.controllerToken || (sessionId ? localStorage.getItem(`controller_token_${sessionId}`) : null);

  const [cartItems, setCartItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [total, setTotal] = useState(0);
  const [itemCount, setItemCount] = useState(0);
  const [updatingItem, setUpdatingItem] = useState({});
  const [placingOrder, setPlacingOrder] = useState(false);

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

      // Reconcile immediately for current device; sockets will sync others.
      await fetchCart();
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
        <div className="cart-error">Session not found. Please scan the QR code again.</div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="cart-page">
        <div className="cart-loading">Loading cart...</div>
      </div>
    );
  }

  if (cartItems.length === 0) {
    return (
      <div className="cart-page">
        <header className="cart-header">
          <button className="back-btn" onClick={() => navigate(-1)}>
            ← Back
          </button>
          <h1>Your Cart</h1>
          <div className="header-spacer"></div>
        </header>

        <div className="empty-cart">
          <div className="empty-icon">🛒</div>
          <p>Your cart is empty</p>
          <button className="continue-shopping-btn" onClick={() => navigate(-1)}>
            Continue Shopping
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="cart-page">
      <header className="cart-header">
        <button className="back-btn" onClick={() => navigate(-1)}>
          ← Back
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
                  <span className="item-price">₹{Math.floor(item.price || 0)}</span>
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
    </div>
  );
};

export default Cart;
