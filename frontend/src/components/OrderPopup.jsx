/**
 * OrderPopup Component
 * Shows when a new order is placed and user clicked "Decide Later"
 * 
 * Actions: Accept, Decline, Decide Later
 */

import React, { useEffect, useMemo, useState } from 'react';
import DashboardService from '../services/dashboardService';
import '../css/OrderPopup.css';

const OrderPopup = ({ order, onClose, onAction }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [details, setDetails] = useState(null);
  const orderTime = order?.orderCreatedAt ? new Date(order.orderCreatedAt) : null;
  const orderTimeText = orderTime && !Number.isNaN(orderTime.getTime())
    ? orderTime.toLocaleTimeString()
    : 'Just now';

  useEffect(() => {
    let mounted = true;

    const loadDetails = async () => {
      if (!order?.orderId) return;
      if (Array.isArray(order.items) && order.items.length > 0) return;

      try {
        const result = await DashboardService.getOrderDetails(order.orderId);
        if (mounted) setDetails(result);
      } catch (err) {
        console.error('Failed to load popup order details:', err);
      }
    };

    loadDetails();
    return () => {
      mounted = false;
    };
  }, [order?.orderId, order?.items]);

  const popupItems = useMemo(() => {
    const source = (Array.isArray(order?.items) && order.items.length > 0)
      ? order.items
      : (Array.isArray(details?.items) ? details.items : []);

    return source.map((item) => {
      const halfQuantity = Number(item.halfQuantity ?? item.half_quantity ?? 0);
      const fullQuantity = Number(item.fullQuantity ?? item.full_quantity ?? 0);
      const fullPrice = Number(item.fullPrice ?? item.price ?? 0);
      const halfPrice = Number(item.halfPrice ?? item.half_price ?? 0);
      
      return {
        itemId: item.itemId ?? item.item_id,
        name: item.name ?? item.item_name ?? 'Item',
        halfQuantity,
        fullQuantity,
        fullPrice,
        halfPrice
      };
    });
  }, [details?.items, order?.items]);

  const popupTotal = useMemo(() => {
    if (order?.orderTotal !== undefined && order?.orderTotal !== null) {
      return Number(order.orderTotal);
    }
    if (details?.total !== undefined && details?.total !== null) {
      return Number(details.total);
    }
    return popupItems.reduce((sum, item) => {
      const halfTotal = Number(item.halfQuantity) * Number(item.halfPrice);
      const fullTotal = Number(item.fullQuantity) * Number(item.fullPrice);
      return sum + halfTotal + fullTotal;
    }, 0);
  }, [details?.total, order?.orderTotal, popupItems]);

  const popupItemCount = useMemo(() => {
    if (order?.itemCount !== undefined && order?.itemCount !== null) {
      return Number(order.itemCount);
    }
    return popupItems.reduce((sum, item) => sum + Number(item.halfQuantity || 0) + Number(item.fullQuantity || 0), 0);
  }, [order?.itemCount, popupItems]);

  const handleAction = async (action) => {
    setLoading(true);
    setError(null);

    console.log(`🎬 OrderPopup: Handling action "${action}" for order ${order.orderId}, table ${order.tableNumber}`);

    try {
      const response = await DashboardService.updateOrderStatus(order.orderId, action);
      console.log(`✅ OrderPopup: Action "${action}" successful:`, response);
      onAction(action);
      onClose();
    } catch (err) {
      setError('Failed to process action');
      console.error('❌ OrderPopup: Action failed:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="order-popup-overlay">
      <div className="order-popup-content">
        <div className="popup-header">
          <h2>New Order</h2>
          <button className="close-btn" onClick={onClose}>×</button>
        </div>

        <div className="popup-body">
          <div className="order-info">
            <p className="table-number">
              Table <span className="number">{order.tableNumber}</span>
            </p>
            <p className="order-time">
              {orderTimeText}
            </p>
          </div>

          {popupItems.length > 0 && (
            <div className="popup-items">
              <h3>Items</h3>
              <div className="popup-items-list">
                {popupItems.map((item, index) => (
                  <div key={`${item.itemId || item.name}-${index}`} className="popup-item-container">
                    <div className="popup-item-name-main">{item.name}</div>
                    {item.halfQuantity > 0 && (
                      <div className="popup-item-row">
                        <div className="popup-item-left">
                          <span className="popup-item-variant">Half</span>
                          <span className="popup-item-qty">×{item.halfQuantity}</span>
                        </div>
                        <div className="popup-item-price">
                          ₹{Math.floor(Number(item.halfQuantity) * Number(item.halfPrice))}
                        </div>
                      </div>
                    )}
                    {item.fullQuantity > 0 && (
                      <div className="popup-item-row">
                        <div className="popup-item-left">
                          <span className="popup-item-variant">Full</span>
                          <span className="popup-item-qty">×{item.fullQuantity}</span>
                        </div>
                        <div className="popup-item-price">
                          ₹{Math.floor(Number(item.fullQuantity) * Number(item.fullPrice))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {popupItemCount > 0 && (
            <div className="order-summary">
              <p>{popupItemCount} item(s)</p>
              <p className="order-total">₹{Math.floor(popupTotal)}</p>
            </div>
          )}

          {error && <div className="error-message">{error}</div>}
        </div>

        <div className="popup-actions">
          <button
            className="btn btn-accept"
            onClick={() => handleAction('accept')}
            disabled={loading}
          >
            {loading ? 'Processing...' : '✓ Accept'}
          </button>
          <button
            className="btn btn-later"
            onClick={() => handleAction('decide-later')}
            disabled={loading}
          >
            Decide Later
          </button>
          <button
            className="btn btn-decline"
            onClick={() => handleAction('decline')}
            disabled={loading}
          >
            ✕ Decline
          </button>
        </div>
      </div>

      {/* Sound notification */}
      <audio autoPlay>
        <source src="/notification.mp3" type="audio/mpeg" />
      </audio>
    </div>
  );
};

export default OrderPopup;
