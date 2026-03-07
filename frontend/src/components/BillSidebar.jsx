/**
 * BillSidebar Component
 * Shows order details and bill information for selected table
 * 
 * Displays:
 * - Table number
 * - Order items with prices
 * - Total
 * - Phone input
 * - Print/Send bill buttons
 * - Cancel order button
 */

import React, { useState, useEffect } from 'react';
import DashboardService from '../services/dashboardService';
import '../css/BillSidebar.css';

const BillSidebar = ({ table, order, onClose, onStatusChange }) => {
  const [orderDetails, setOrderDetails] = useState(order);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (order?.sessionId) {
      fetchSessionOrders();
    }
  }, [order?.sessionId]);

  const fetchSessionOrders = async () => {
    try {
      const details = await DashboardService.getSessionOrders(order.sessionId);
      setOrderDetails(details);
    } catch (err) {
      console.error('Error fetching session orders:', err);
      setError('Failed to load order details');
    }
  };

  const handlePrintBill = async () => {
    setLoading(true);
    setError(null);

    try {
      // TODO: Integrate with actual print/bill system
      // For now, just close the table session
      await DashboardService.closeTableSession(order.sessionId);
      onStatusChange();
      onClose();
    } catch (err) {
      setError('Failed to print bill');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSendBill = async () => {
    if (!phoneNumber.trim()) {
      setError('Please enter phone number');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // TODO: Integrate with SMS/Email service
      // For now, just close the table session
      await DashboardService.closeTableSession(order.sessionId);
      onStatusChange();
      onClose();
    } catch (err) {
      setError('Failed to send bill');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCancelOrder = async () => {
    if (!window.confirm('Are you sure you want to cancel this order?')) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await DashboardService.updateOrderStatus(order.orderId, 'cancel');
      onStatusChange();
      onClose();
    } catch (err) {
      setError('Failed to cancel order');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (!order) {
    return null;
  }

  return (
    <div className="bill-sidebar">
      <div className="sidebar-header">
        <h2>Table {table.tableNumber}</h2>
        <button className="close-btn" onClick={onClose}>×</button>
      </div>

      <div className="sidebar-content">
        {/* Order Items */}
        <div className="order-items-section">
          <h3>Order Details</h3>
          {orderDetails?.items && orderDetails.items.length > 0 ? (
            <div className="items-list">
              {orderDetails.items.map((item, index) => {
                const halfQty = item.halfQuantity || 0;
                const fullQty = item.fullQuantity || 0;
                const halfPrice = item.halfPrice || item.fullPrice / 2;
                const fullPrice = item.fullPrice || item.price;
                const itemTotal = (halfQty * halfPrice) + (fullQty * fullPrice);

                return (
                  <div key={`${item.itemId || item.name}-${index}`} className="item-row">
                    <div className="item-details">
                      <div className="item-name">{item.name}</div>
                      <div className="item-qty">
                        {halfQty > 0 && <span>Half: ×{halfQty} (₹{Math.floor(halfPrice)})</span>}
                        {halfQty > 0 && fullQty > 0 && <span> + </span>}
                        {fullQty > 0 && <span>Full: ×{fullQty} (₹{Math.floor(fullPrice)})</span>}
                      </div>
                    </div>
                    <div className="item-price">
                      ₹{Math.floor(itemTotal)}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="no-items">No items</p>
          )}
        </div>

        {/* Total */}
        <div className="order-total-section">
          <div className="total-row">
            <span>Subtotal</span>
            <span>₹{Math.floor(orderDetails?.total || 0)}</span>
          </div>
          <div className="total-row highlight">
            <span>Total</span>
            <span>₹{Math.floor(orderDetails?.total || 0)}</span>
          </div>
        </div>

        {error && <div className="error-message">{error}</div>}

        {/* Phone Input */}
        <div className="form-group">
          <label htmlFor="phone">Phone Number (for SMS)</label>
          <input
            id="phone"
            type="tel"
            placeholder="Enter phone number"
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            disabled={loading}
          />
        </div>

        {/* Action Buttons */}
        <div className="sidebar-actions">
          <button
            className="btn btn-print"
            onClick={handlePrintBill}
            disabled={loading}
          >
            {loading ? 'Processing...' : '🖨️ Print Bill'}
          </button>
          <button
            className="btn btn-send"
            onClick={handleSendBill}
            disabled={loading}
          >
            {loading ? 'Sending...' : '📧 Send Bill'}
          </button>
        </div>

        {/* Cancel Order */}
        <button
          className="btn btn-cancel-order"
          onClick={handleCancelOrder}
          disabled={loading}
        >
          ✕ Cancel Order
        </button>
      </div>
    </div>
  );
};

export default BillSidebar;
