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
import BillPrint from './BillPrint';
import ManualBillingPanel from './ManualBillingPanel';
import '../css/BillSidebar.css';

const BillSidebar = ({ table, order, onStatusChange, refreshKey = 0, isMobileView = false, onMobileClose }) => {
  const [orderDetails, setOrderDetails] = useState({ items: [], total: 0, orders: [], batches: [] });
  const [phoneNumber, setPhoneNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [contentCollapsed, setContentCollapsed] = useState(false);
  const [showBillPrint, setShowBillPrint] = useState({ visible: false, data: null });
  const [restaurantInfo, setRestaurantInfo] = useState({ cafeName: '', address: '', gstNumber: '', gstType: 'none' });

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
      fetchRestaurantInfo();
    } else {
      setOrderDetails({ items: [], total: 0, orders: [], batches: [] });
    }
  }, [order?.sessionId, refreshKey]);

  const fetchRestaurantInfo = async () => {
    try {
      const token = localStorage.getItem('accessToken');
      const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/profile`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await response.json();
      setRestaurantInfo({
        cafeName: data.cafename || '',
        address: data.address || '',
        gstNumber: data.gst_number || '',
        gstType: data.gst_type || 'none'
      });
    } catch (err) {
      console.error('Error fetching restaurant info:', err);
    }
  };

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

  const handlePrintBill = () => {
    if (!order?.sessionId) {
      setError('No active session for this table');
      return;
    }

    try {
      // Calculate totals from all batch items
      let subtotal = 0;
      const itemMap = new Map();

      orderDetails.batches.forEach(batch => {
        subtotal += batch.batchTotal || 0;
        
        // Collect and merge same items from all batches for bill
        if (batch.items && batch.items.length > 0) {
          batch.items.forEach(item => {
            const halfQty = Number(item.halfQuantity || 0);
            const fullQty = Number(item.fullQuantity || 0);
            const halfPrice = Number(item.halfPrice || 0);
            const fullPrice = Number(item.fullPrice || 0);
            const lineTotal = item.lineTotal || ((halfQty * halfPrice) + (fullQty * fullPrice));
            const itemName = item.name || 'Item';
            const qty = halfQty + fullQty;
            const mergeKey = `${itemName}__${fullPrice}`;
            const variantText = `${halfQty > 0 ? `Half:${halfQty}` : ''}${halfQty > 0 && fullQty > 0 ? ' ' : ''}${fullQty > 0 ? `Full:${fullQty}` : ''}`;
            
            if (itemMap.has(mergeKey)) {
              const existing = itemMap.get(mergeKey);
              existing.quantity += qty;
              existing.amount += lineTotal;
              if (variantText) {
                existing.variants = existing.variants
                  ? `${existing.variants}, ${variantText}`
                  : variantText;
              }
            } else {
              itemMap.set(mergeKey, {
                name: itemName,
                quantity: qty,
                price: fullPrice,
                amount: lineTotal,
                variants: variantText
              });
            }
          });
        }
      });

      const allItems = Array.from(itemMap.values());

      // Calculate tax based on GST type
      let tax = 0;
      const gstPercentage = restaurantInfo.gstType === '5' ? 5 : restaurantInfo.gstType === '18' ? 18 : 0;
      tax = (subtotal * gstPercentage) / 100;
      
      const finalAmount = subtotal + tax;

      setShowBillPrint({
        visible: true,
        data: {
          tableNumber: table?.tableNumber || 'Table',
          cafeName: restaurantInfo.cafeName || 'Restaurant',
          address: restaurantInfo.address || '',
          gstNumber: restaurantInfo.gstNumber,
          gstType: restaurantInfo.gstType,
          items: allItems,
          subtotal,
          tax,
          finalAmount,
          timestamp: new Date().toLocaleString('en-IN')
        }
      });

      // Trigger print after DOM updates and force bill-only print mode
      setTimeout(() => {
        let handled = false;

        const finalizeAfterPrint = async () => {
          if (handled) return;
          handled = true;

          document.body.classList.remove('bill-printing');

          try {
            await DashboardService.freeTableSession(order.sessionId);
            setShowBillPrint({ visible: false, data: null });
            setContentCollapsed(true);
            onStatusChange();
          } catch (freeErr) {
            console.error('Error freeing table after print:', freeErr);
            setError('Bill printed but failed to free table. Please free table manually.');
          }
        };

        window.addEventListener('afterprint', finalizeAfterPrint, { once: true });
        document.body.classList.add('bill-printing');
        window.print();

        // Fallback for browsers that may not fire afterprint reliably
        setTimeout(finalizeAfterPrint, 2000);
      }, 350);
    } catch (err) {
      setError('Error generating bill: ' + err.message);
      console.error('Error printing bill:', err);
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
        <h2>{hasSelectedTable ? `Table ${table.tableNumber}` : 'Manual Billing'}</h2>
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
          <ManualBillingPanel />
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

      {/* Bill Print Modal */}
      {showBillPrint?.visible && (
        <div className="bill-modal-overlay">
          <div className="bill-modal">
            <button 
              className="bill-modal-close"
              onClick={() => setShowBillPrint({ visible: false, data: null })}
            >
              ✕
            </button>
            <BillPrint
              table={showBillPrint.data?.tableNumber}
              cafeName={showBillPrint.data?.cafeName}
              address={showBillPrint.data?.address}
              items={showBillPrint.data?.items}
              subtotal={showBillPrint.data?.subtotal}
              tax={showBillPrint.data?.tax}
              finalAmount={showBillPrint.data?.finalAmount}
              gstNumber={showBillPrint.data?.gstNumber}
              gstType={showBillPrint.data?.gstType}
              timestamp={showBillPrint.data?.timestamp}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default BillSidebar;
