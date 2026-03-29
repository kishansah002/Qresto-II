import React, { useEffect, useMemo, useState } from 'react';
import DashboardService from '../services/dashboardService';
import api from '../services/api';
import BillPrint from './BillPrint';
import '../css/ManualBillingPanel.css';

const MANUAL_BILLING_SESSION_KEY = 'manual_billing_session_id';

const buildSessionId = () => `manual_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

const getOrCreateSessionId = () => {
  const existing = localStorage.getItem(MANUAL_BILLING_SESSION_KEY);
  if (existing) return existing;

  const next = buildSessionId();
  localStorage.setItem(MANUAL_BILLING_SESSION_KEY, next);
  return next;
};

const formatCurrency = (value) => `₹${Math.floor(Number(value || 0))}`;

const ManualBillingPanel = ({ hideSearch = false }) => {
  const [sessionId, setSessionId] = useState('');
  const [categories, setCategories] = useState([]);
  const [cart, setCart] = useState({ items: [], summary: { total_amount: 0, item_count: 0 } });
  const [searchTerm, setSearchTerm] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [selectedCategoryId, setSelectedCategoryId] = useState(null);
  const [previewOrder, setPreviewOrder] = useState(null);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const [loadingCart, setLoadingCart] = useState(false);
  const [loadingContinue, setLoadingContinue] = useState(false);
  const [loadingComplete, setLoadingComplete] = useState(false);
  const [pendingKeys, setPendingKeys] = useState({});
  const [error, setError] = useState('');
  const [printConfirmOpen, setPrintConfirmOpen] = useState(false);
  const [printConfirmBusy, setPrintConfirmBusy] = useState(false);
  const [subscriptionExpired, setSubscriptionExpired] = useState(false);
  const [restaurantInfo, setRestaurantInfo] = useState({
    cafeName: 'Restaurant',
    address: '',
    phone: '',
    gstNumber: '',
    gstType: 'none'
  });
  const [printData, setPrintData] = useState(null);

  useEffect(() => {
    setSessionId(getOrCreateSessionId());
  }, []);

  useEffect(() => {
    const loadCatalog = async () => {
      setLoadingCatalog(true);
      try {
        // Check subscription status first
        const planRes = await api.get('/api/subscription/plan');
        if (String(planRes?.data?.status || '').toLowerCase() === 'expired') {
          setSubscriptionExpired(true);
          setError('Subscription has expired. Please renew to access manual billing.');
          setCategories([]);
          setLoadingCatalog(false);
          return;
        }
        setSubscriptionExpired(false);
        
        const response = await DashboardService.getManualBillingCatalog();
        setCategories(response?.categories || []);
      } catch (err) {
        console.error('Error fetching manual billing catalog:', err);
        setError(err?.response?.data?.message || 'Failed to load menu items');
      } finally {
        setLoadingCatalog(false);
      }
    };

    const loadRestaurantInfo = async () => {
      try {
        const response = await api.get('/api/profile');
        const data = response?.data || {};
        setRestaurantInfo({
          cafeName: data.cafename || 'Restaurant',
          address: data.address || '',
          phone: data.phone_number || data.phone || '',
          gstNumber: data.gst_number || '',
          gstType: data.gst_type || 'none'
        });
      } catch (err) {
        console.error('Error fetching profile for manual billing:', err);
      }
    };

    loadCatalog();
    loadRestaurantInfo();
  }, []);

  const loadCart = async (activeSessionId) => {
    if (!activeSessionId) return;

    setLoadingCart(true);
    try {
      const response = await DashboardService.getManualBillingCart(activeSessionId);
      setCart({
        items: response?.items || [],
        summary: response?.summary || { total_amount: 0, item_count: 0 }
      });
    } catch (err) {
      console.error('Error fetching manual billing cart:', err);
      setError('Failed to load cart items');
    } finally {
      setLoadingCart(false);
    }
  };

  useEffect(() => {
    if (sessionId) {
      loadCart(sessionId);
    }
  }, [sessionId]);

  const cartByItemId = useMemo(() => {
    const map = new Map();
    (cart.items || []).forEach((item) => {
      map.set(Number(item.item_id), item);
    });
    return map;
  }, [cart.items]);

  const allItems = useMemo(
    () => categories.flatMap((category) => (category.items || []).map((item) => ({
      ...item,
      category_id: category.category_id,
      category_name: category.category_name,
      category_image: category.category_image
    }))),
    [categories]
  );

  const selectedCategory = useMemo(
    () => categories.find((category) => Number(category.category_id) === Number(selectedCategoryId)) || null,
    [categories, selectedCategoryId]
  );

  const isSearchMode = searchFocused || searchTerm.trim().length > 0;

  const filteredItems = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase();
    if (!keyword) return allItems;
    return allItems.filter((item) => String(item.item_name || '').toLowerCase().includes(keyword));
  }, [allItems, searchTerm]);

  const hasCartItems = Number(cart?.summary?.item_count || 0) > 0;

  const getQuantities = (itemId) => {
    const existing = cartByItemId.get(Number(itemId));
    return {
      half: Number(existing?.half_quantity || 0),
      full: Number(existing?.full_quantity || 0)
    };
  };

  const updateQuantity = async (itemId, priceType, action) => {
    if (!sessionId) return;

    const key = `${itemId}-${priceType}-${action}`;
    if (pendingKeys[key]) return;

    setError('');
    setPendingKeys((prev) => ({ ...prev, [key]: true }));

    try {
      const response = await DashboardService.updateManualBillingCartItem(sessionId, itemId, priceType, action);
      setCart({
        items: response?.items || [],
        summary: response?.summary || { total_amount: 0, item_count: 0 }
      });
    } catch (err) {
      console.error('Error updating manual billing quantity:', err);
      setError('Failed to update quantity');
    } finally {
      setPendingKeys((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleContinue = async () => {
    if (!sessionId || !hasCartItems || loadingContinue) return;

    setError('');
    setLoadingContinue(true);
    try {
      const order = await DashboardService.createManualOrder(sessionId);
      setPreviewOrder(order);
    } catch (err) {
      console.error('Error creating manual order:', err);
      setError(err?.response?.data?.message || 'Failed to generate preview');
    } finally {
      setLoadingContinue(false);
    }
  };

  const handleEmptyCart = async () => {
    if (!sessionId || loadingContinue || loadingComplete) return;

    try {
      await DashboardService.clearManualBillingCart(sessionId);
      await loadCart(sessionId);
      setError('');
    } catch (err) {
      console.error('Error emptying cart:', err);
      setError('Failed to empty cart');
    }
  };

  const handleBackToBilling = async () => {
    setPreviewOrder(null);
    await loadCart(sessionId);
  };

  const buildPrintPayload = (sourceOrder) => {
    const printItems = [];

    (sourceOrder?.items || []).forEach((item) => {
      const itemName = item.item_name || 'Item';
      const halfQty = Number(item.half_quantity || 0);
      const fullQty = Number(item.full_quantity || 0);
      const halfPrice = Number(item.half_price || 0);
      const fullPrice = Number(item.full_price || 0);

      if (halfQty > 0) {
        printItems.push({
          name: `${itemName} (Half)`,
          quantity: halfQty,
          price: halfPrice,
          amount: halfQty * halfPrice
        });
      }

      if (fullQty > 0) {
        printItems.push({
          name: `${itemName} (Full)`,
          quantity: fullQty,
          price: fullPrice,
          amount: fullQty * fullPrice
        });
      }
    });

    const payload = {
      ...sourceOrder,
      session_id: sessionId,
      cafeName: restaurantInfo.cafeName || 'Restaurant',
      address: restaurantInfo.address || '',
      phone: restaurantInfo.phone || '',
      gstNumber: restaurantInfo.gstNumber || '',
      gstType: restaurantInfo.gstType || 'none',
      timestamp: new Date().toLocaleString('en-IN'),
      billNumber: sourceOrder?.order_id,
      table: 'Manual Billing',
      items: printItems
    };

    return payload;
  };

  const resetManualBillingState = async () => {
    document.body.classList.remove('manual-billing-printing');
    setPrintData(null);
    setPrintConfirmOpen(false);
    setPrintConfirmBusy(false);
    setLoadingComplete(false);

    localStorage.removeItem(MANUAL_BILLING_SESSION_KEY);
    const newSessionId = getOrCreateSessionId();
    setSessionId(newSessionId);

    setPreviewOrder(null);
    setSearchTerm('');
    await loadCart(newSessionId);
  };

  const handlePrintConfirmSuccess = async () => {
    if (!previewOrder?.order_id || !sessionId || printConfirmBusy) return;

    setPrintConfirmBusy(true);
    setError('');

    try {
      await DashboardService.completeManualOrder(previewOrder.order_id, sessionId);
      await resetManualBillingState();
    } catch (err) {
      console.error('Error completing manual order after print confirmation:', err);
      setError(err?.response?.data?.message || 'Failed to complete order');
      setPrintConfirmBusy(false);
      setLoadingComplete(false);
    }
  };

  const handlePrintConfirmCancel = () => {
    document.body.classList.remove('manual-billing-printing');
    setPrintData(null);
    setPrintConfirmOpen(false);
    setLoadingComplete(false);
  };

  const handlePrintAndComplete = async () => {
    if (!previewOrder?.order_id || !sessionId || loadingComplete) return;

    setError('');
    setLoadingComplete(true);

    try {
      const payload = buildPrintPayload(previewOrder);
      setPrintData(payload);

      setTimeout(() => {
        const previousAfterPrint = window.onafterprint;

        window.onafterprint = () => {
          window.onafterprint = previousAfterPrint || null;
          document.body.classList.remove('manual-billing-printing');
          setPrintConfirmOpen(true);
        };

        document.body.classList.add('manual-billing-printing');
        window.print();
      }, 250);
    } catch (err) {
      console.error('Error preparing manual print:', err);
      setError('Failed to open print dialog');
      setLoadingComplete(false);
    }
  };

  const renderMenuItem = (item) => {
    const quantities = getQuantities(item.item_id);
    const halfPrice = Number(item.half_price || 0);
    const fullPrice = Number(item.full_price || 0);
    const hasHalfPrice = halfPrice > 0;
    const itemBusy = Object.keys(pendingKeys).some((key) => key.startsWith(`${item.item_id}-`));

    return (
      <div className="manual-menu-item-new" key={`${item.item_id}-${item.category_name || 'search'}`}>
        <div className="manual-item-left">
          <div className="manual-item-name">{item.item_name}</div>
          <div className="manual-item-price">
            {hasHalfPrice ? `Half: ${formatCurrency(halfPrice)} | ` : ''}
            Full: {formatCurrency(fullPrice)}
          </div>
        </div>

        <div className="manual-add-buttons-container">
          {hasHalfPrice && (
            <div className="manual-quantity-selector half-portion">
              <button
                className="manual-qty-btn"
                onClick={() => updateQuantity(item.item_id, 'half', 'decrement')}
                disabled={quantities.half <= 0 || loadingContinue || loadingComplete || itemBusy}
              >
                −
              </button>
              <span className="manual-qty-count">{quantities.half}</span>
              <button
                className="manual-qty-btn"
                onClick={() => updateQuantity(item.item_id, 'half', 'increment')}
                disabled={loadingContinue || loadingComplete || itemBusy}
              >
                +
              </button>
              <span className="manual-portion-label">Half</span>
            </div>
          )}

          <div className="manual-quantity-selector full-portion">
            <button
              className="manual-qty-btn"
              onClick={() => updateQuantity(item.item_id, 'full', 'decrement')}
              disabled={quantities.full <= 0 || loadingContinue || loadingComplete || itemBusy}
            >
              −
            </button>
            <span className="manual-qty-count">{quantities.full}</span>
            <button
              className="manual-qty-btn"
              onClick={() => updateQuantity(item.item_id, 'full', 'increment')}
              disabled={loadingContinue || loadingComplete || itemBusy}
            >
              +
            </button>
            <span className="manual-portion-label">Full</span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="manual-billing-root">
      {previewOrder ? (
        <div className="manual-preview-wrap">
          <h3>Manual Bill Preview</h3>

          <div className="manual-preview-items">
            {(previewOrder.items || []).map((item, index) => {
              const halfQty = Number(item.half_quantity || 0);
              const fullQty = Number(item.full_quantity || 0);
              const halfPrice = Number(item.half_price || 0);
              const fullPrice = Number(item.full_price || 0);
              const lineTotal = (halfQty * halfPrice) + (fullQty * fullPrice);

              return (
                <div className="manual-preview-item" key={`${item.item_id}-${index}`}>
                  <div className="manual-preview-line-1">
                    <span>{item.item_name}</span>
                    <span>{formatCurrency(lineTotal)}</span>
                  </div>
                  <div className="manual-preview-line-2">
                    {halfQty > 0 ? `Half x ${halfQty}` : ''}
                    {halfQty > 0 && fullQty > 0 ? ' • ' : ''}
                    {fullQty > 0 ? `Full x ${fullQty}` : ''}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="manual-preview-total-row"><span>Total</span><span>{formatCurrency(previewOrder.total_amount)}</span></div>
          <div className="manual-preview-total-row"><span>Tax</span><span>{formatCurrency(previewOrder.tax)}</span></div>
          <div className="manual-preview-total-row manual-preview-final"><span>Final</span><span>{formatCurrency(previewOrder.final_amount)}</span></div>

          {error && <div className="error-message">{error}</div>}

          <div className="manual-preview-actions">
            <button className="btn btn-send" onClick={handleBackToBilling} disabled={loadingComplete || printConfirmOpen || printConfirmBusy}>Back</button>
            <button className="btn btn-print" onClick={handlePrintAndComplete} disabled={loadingComplete}>
              {loadingComplete ? 'Printing...' : 'Print & Complete'}
            </button>
          </div>
        </div>
      ) : (
        <>
          {!hideSearch && !subscriptionExpired && (
            <div className="manual-search-wrap">
              <input
                type="text"
                placeholder="Search items..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setSearchFocused(false)}
                className="manual-search-input"
                disabled={loadingCatalog || loadingCart || loadingContinue || loadingComplete}
              />
            </div>
          )}

          <div className="manual-catalog-wrap">
            {(loadingCatalog || loadingCart) && <p className="no-items">Loading...</p>}

            {subscriptionExpired && (
              <p className="no-items">Subscription has expired. Please renew to access manual billing.</p>
            )}

            {!subscriptionExpired && !loadingCatalog && !loadingCart && isSearchMode && (
              <>
                {filteredItems.length === 0 ? (
                  <p className="no-items">No items found</p>
                ) : (
                  filteredItems.map(renderMenuItem)
                )}
              </>
            )}

            {!subscriptionExpired && !loadingCatalog && !loadingCart && !isSearchMode && (
              <>
                {categories.length === 0 ? (
                  <p className="no-items">No categories found</p>
                ) : !selectedCategory ? (
                  <div className="manual-categories-grid">
                    {categories.map((category) => (
                      <div
                        key={category.category_id}
                        className="manual-category-card"
                        onClick={() => setSelectedCategoryId(category.category_id)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            setSelectedCategoryId(category.category_id);
                          }
                        }}
                      >
                        {category.category_image ? (
                          <img
                            src={`${import.meta.env.VITE_BACKEND_URL}/uploads/categories/${category.category_image}`}
                            alt={category.category_name}
                            className="manual-category-image"
                          />
                        ) : (
                          <div className="manual-category-placeholder">No Image</div>
                        )}
                        <div className="manual-category-name">{category.category_name}</div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <>
                    <div className="manual-selected-category" onClick={() => setSelectedCategoryId(null)}>
                      {selectedCategory.category_image ? (
                        <img
                          src={`${import.meta.env.VITE_BACKEND_URL}/uploads/categories/${selectedCategory.category_image}`}
                          alt={selectedCategory.category_name}
                          className="manual-category-image"
                        />
                      ) : (
                        <div className="manual-category-placeholder">No Image</div>
                      )}
                      <div className="manual-category-name">{selectedCategory.category_name}</div>
                      <button
                        className="manual-back-button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedCategoryId(null);
                        }}
                      >
                        Back
                      </button>
                    </div>

                    <section className="manual-menu-list-new">
                      {(selectedCategory.items || []).length === 0 ? (
                        <p className="no-items">No items found</p>
                      ) : (
                        selectedCategory.items.map(renderMenuItem)
                      )}
                    </section>
                  </>
                )}
              </>
            )}
          </div>

          <div className="manual-summary-box">
            <div className="total-row">
              <span>Items</span>
              <span>{Number(cart?.summary?.item_count || 0)}</span>
            </div>
            <div className="total-row highlight">
              <span>Total</span>
              <span>{formatCurrency(cart?.summary?.total_amount || 0)}</span>
            </div>
          </div>

          {error && <div className="error-message">{error}</div>}

          <div className="manual-button-group">
            <button
              className="btn btn-clear manual-clear-cart-btn"
              onClick={handleEmptyCart}
              disabled={!hasCartItems || loadingContinue || loadingComplete}
              title="Clear all items from cart"
            >
              Clear
            </button>
            <button
              className="btn btn-send manual-continue-btn"
              onClick={handleContinue}
              disabled={!hasCartItems || loadingContinue || loadingComplete}
            >
              {loadingContinue ? 'Continuing...' : 'Continue'}
            </button>
          </div>
        </>
      )}

      {printData && (
        <div className="manual-bill-print-root">
          <BillPrint
            cafeName={printData.cafeName}
            address={printData.address}
            phone={printData.phone}
            gstNumber={printData.gstNumber}
            gstType={printData.gstType}
            billNumber={printData.billNumber}
            table={printData.table}
            timestamp={printData.timestamp}
            items={printData.items}
            subtotal={printData.total_amount}
            tax={printData.tax}
            finalAmount={printData.final_amount}
            showActions={false}
          />
        </div>
      )}

      {printConfirmOpen && (
        <div className="manual-print-confirm-overlay">
          <div className="manual-print-confirm-card">
            <div className="manual-print-confirm-icon">🖨️</div>
            <h3>Did the bill print successfully?</h3>
            <p>Only confirm if the receipt came out correctly.</p>
            <div className="manual-print-confirm-actions">
              <button
                type="button"
                className="manual-print-confirm-btn secondary"
                onClick={handlePrintConfirmCancel}
                disabled={printConfirmBusy}
              >
                Not Printed
              </button>
              <button
                type="button"
                className="manual-print-confirm-btn primary"
                onClick={handlePrintConfirmSuccess}
                disabled={printConfirmBusy}
              >
                {printConfirmBusy ? 'Completing...' : 'Yes, Printed'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManualBillingPanel;
