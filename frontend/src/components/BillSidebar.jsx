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

const BillSidebar = ({ table, order, onStatusChange, refreshKey = 0, isMobileView = false, onMobileClose }) => {
  const [orderDetails, setOrderDetails] = useState({ items: [], total: 0, orders: [], batches: [] });
  const [phoneNumber, setPhoneNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [contentCollapsed, setContentCollapsed] = useState(false);

  const normalizeStatus = (status) => String(status || '').toLowerCase();
  const canEditBatch = (status) => {
    const s = normalizeStatus(status);
    return !['preparing', 'prepared', 'ready', 'served', 'cancelled', 'paid'].includes(s);
  };
  const canCancelBatch = (status) => {
    const s = normalizeStatus(status);
    return !['prepared', 'ready', 'served', 'cancelled', 'paid'].includes(s);
  };

  useEffect(() => {
    if (order?.sessionId) {
      fetchSessionOrders();
    } else {
      setOrderDetails({ items: [], total: 0, orders: [], batches: [] });
    }
  }, [order?.sessionId, refreshKey]);

  useEffect(() => {
    if (table) {
      setContentCollapsed(false);
    }
  }, [table?.tableNumber]);

  const fetchSessionOrders = async () => {
    try {
      const details = await DashboardService.getSessionOrders(order.sessionId);
      setOrderDetails(details || { items: [], total: 0, orders: [], batches: [] });
    } catch (err) {
      console.error('Error fetching session orders:', err);
      setError('Failed to load order details');
    }
  };

  const handlePrintBill = async () => {
    if (!order?.sessionId) {
      setError('No active session for this table');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // TODO: Integrate with actual print/bill system
      // For now, just close the table session
      await DashboardService.closeTableSession(order.sessionId);
      onStatusChange();
    } catch (err) {
      setError('Failed to print bill');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSendBill = async () => {
    if (!order?.sessionId) {
      setError('No active session for this table');
      return;
    }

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
    } catch (err) {
      setError('Failed to send bill');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCancelBatch = async (batchOrderId, batchStatus) => {
    if (!canCancelBatch(batchStatus)) {
      setError('Cancel is not allowed in this status');
      return;
    }

    if (!window.confirm('Are you sure you want to cancel this batch?')) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await DashboardService.updateOrderStatus(batchOrderId, 'cancel');
      await fetchSessionOrders();
      onStatusChange();
    } catch (err) {
      setError('Failed to cancel batch');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleFreeTable = async () => {
    if (!order?.sessionId) {
      setError('No active session for this table');
      return;
    }

    if (!window.confirm('Free this table now? This will expire the table session.')) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await DashboardService.freeTableSession(order.sessionId);
      onStatusChange();
      setContentCollapsed(true);
    } catch (err) {
      setError('Failed to free table');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleItemQuantityChange = async (batchOrderId, batchStatus, item, variant, delta) => {
    if (!canEditBatch(batchStatus)) {
      setError('Editing is not allowed in this status');
      return;
    }

    const currentHalf = Number(item.halfQuantity || 0);
    const currentFull = Number(item.fullQuantity || 0);

    const nextHalf = variant === 'half'
      ? Math.max(0, currentHalf + delta)
      : currentHalf;
    const nextFull = variant === 'full'
      ? Math.max(0, currentFull + delta)
      : currentFull;

    setLoading(true);
    setError(null);

    try {
      await DashboardService.updateOrderItem(batchOrderId, item.itemId, nextHalf, nextFull);
      await fetchSessionOrders();
      onStatusChange();
    } catch (err) {
      setError('Failed to update item quantity');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const hasSelectedTable = Boolean(table);
  const hasOrders = Boolean(orderDetails?.batches && orderDetails.batches.length > 0);

  return (
    <div className="bill-sidebar">
      <div className="sidebar-header">
        <h2>{hasSelectedTable ? `Table ${table.tableNumber}` : 'Select a table'}</h2>
        <button
          className="close-btn"
          onClick={() => {
            if (isMobileView) {
              if (typeof onMobileClose === 'function') onMobileClose();
              return;
            }
            setContentCollapsed((prev) => !prev);
          }}
          title={isMobileView ? 'Close panel' : (contentCollapsed ? 'Expand panel' : 'Collapse panel')}
        >
          {isMobileView ? '×' : (contentCollapsed ? '▸' : '×')}
        </button>
      </div>

      {!contentCollapsed && (
      <div className="sidebar-content">
        {!hasSelectedTable ? (
          <p className="no-items">No table selected</p>
        ) : (
          <>
        {/* Order Items */}
        <div className="order-items-section">
          <h3>Order Batches</h3>
          {hasOrders ? (
            <div className="batch-list">
              {orderDetails.batches.map((batch, batchIndex) => (
                <div key={batch.orderId} className="batch-card">
                  <div className="batch-header">
                    <div>
                      <div className="batch-title">Batch {batchIndex + 1} • Order #{batch.orderId}</div>
                      <div className="batch-meta">
                        {new Date(batch.createdAt).toLocaleTimeString()} • {batch.status}
                      </div>
                    </div>
                    <button
                      className="btn btn-cancel-batch"
                      onClick={() => handleCancelBatch(batch.orderId, batch.status)}
                      disabled={loading || !canCancelBatch(batch.status)}
                    >
                      Cancel Batch
                    </button>
                  </div>

                  <div className="items-list">
                    {batch.items.map((item, index) => {
                      const halfQty = Number(item.halfQuantity || 0);
                      const fullQty = Number(item.fullQuantity || 0);
                      const halfPrice = Number(item.halfPrice || 0);
                      const fullPrice = Number(item.fullPrice || item.price || 0);
                      const showHalfControls = halfPrice > 0;
                      const itemTotal = (halfQty * halfPrice) + (fullQty * fullPrice);

                      return (
                        <div key={`${batch.orderId}-${item.itemId || item.name}-${index}`} className="item-row">
                          <div className="item-details">
                            <div className="item-name">{item.name}</div>
                            <div className="item-qty-editors">
                              {showHalfControls && (
                                <div className="qty-editor-row">
                                  <span className="variant-label">Half (₹{Math.floor(halfPrice)})</span>
                                  <button
                                    className="qty-btn"
                                    onClick={() => handleItemQuantityChange(batch.orderId, batch.status, item, 'half', -1)}
                                    disabled={loading || halfQty <= 0 || !canEditBatch(batch.status)}
                                  >
                                    -
                                  </button>
                                  <span className="qty-value">{halfQty}</span>
                                  <button
                                    className="qty-btn"
                                    onClick={() => handleItemQuantityChange(batch.orderId, batch.status, item, 'half', 1)}
                                    disabled={loading || !canEditBatch(batch.status)}
                                  >
                                    +
                                  </button>
                                </div>
                              )}

                              <div className="qty-editor-row">
                                <span className="variant-label">Full (₹{Math.floor(fullPrice)})</span>
                                <button
                                  className="qty-btn"
                                  onClick={() => handleItemQuantityChange(batch.orderId, batch.status, item, 'full', -1)}
                                  disabled={loading || fullQty <= 0 || !canEditBatch(batch.status)}
                                >
                                  -
                                </button>
                                <span className="qty-value">{fullQty}</span>
                                <button
                                  className="qty-btn"
                                  onClick={() => handleItemQuantityChange(batch.orderId, batch.status, item, 'full', 1)}
                                  disabled={loading || !canEditBatch(batch.status)}
                                >
                                  +
                                </button>
                              </div>
                            </div>
                          </div>
                          <div className="item-price">₹{Math.floor(itemTotal)}</div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="batch-total">Batch Total: ₹{Math.floor(batch.batchTotal || 0)}</div>
                </div>
              ))}
            </div>
          ) : (
            <p className="no-items">No orders yet</p>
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
            disabled={loading || !order?.sessionId || !hasOrders}
          >
            {loading ? 'Processing...' : '🖨️ Print Bill'}
          </button>
          <button
            className="btn btn-send"
            onClick={handleSendBill}
            disabled={loading || !order?.sessionId || !hasOrders}
          >
            {loading ? 'Sending...' : '📧 Send Bill'}
          </button>
        </div>

        {/* Free Table */}
        <button
          className="btn btn-cancel-order"
          onClick={handleFreeTable}
          disabled={loading || !order?.sessionId}
        >
          🧹 Free This Table
        </button>
          </>
        )}
      </div>
      )}
    </div>
  );
};

export default BillSidebar;
