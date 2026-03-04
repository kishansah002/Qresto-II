import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import menuservice from '../services/menuservice';
import useSessionVisibilityCheck from '../hooks/useSessionVisibilityCheck';
import '../css/NewMenuTheme.css';

const NewMenuTheme = ({ email: propEmail, tableCode: propTableCode } = {}) => {
  const { email: paramEmail } = useParams();
  const [searchParams] = useSearchParams();

  const email = propEmail || paramEmail || '';
  const tableCode = propTableCode || searchParams.get('table') || '';
  const tableNumber = tableCode ? tableCode.split('-').pop() : null;

  const [bannerImage, setBannerImage] = useState(null);
  const [categories, setCategories] = useState([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState(null);
  const [menuItems, setMenuItems] = useState([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [loadingMenu, setLoadingMenu] = useState(false);
  const [error, setError] = useState(null);
  const [tableValidated, setTableValidated] = useState(!tableCode);
  const [sessionId, setSessionId] = useState(null);
  const [controllerToken, setControllerToken] = useState(null);
  const [accessCode, setAccessCode] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [showAccessCodeModal, setShowAccessCodeModal] = useState(false);
  const [accessCodeInput, setAccessCodeInput] = useState('');
  const [tableId, setTableId] = useState(null);
  const [timeRemaining, setTimeRemaining] = useState(null);
  const [showExpiryWarning, setShowExpiryWarning] = useState(false);

  // Activate visibility check - only runs on this menu page
  useSessionVisibilityCheck();

  // Validate table if tableCode is provided
  useEffect(() => {
    const validateTableCode = async () => {
      if (!tableCode || !email) {
        setTableValidated(true);
        return;
      }

      const isNumericId = /^\d+$/.test(email);

      // Only enforce table validation + occupancy for pro plan (numeric restaurantId)
      if (!isNumericId) {
        setTableValidated(true);
        return;
      }

      const restaurantId = parseInt(email, 10);

      // Check localStorage for existing session for this table
      const sessionKey = `session_${restaurantId}_${tableCode}`;
      const storedSessionData = localStorage.getItem(sessionKey);

      if (storedSessionData) {
        try {
          const parsed = JSON.parse(storedSessionData);
          // Validate stored session is still active
          const sessionRes = await menuservice.validateSession(parsed.session_id);
          // Session is valid, reuse it
          setSessionId(parsed.session_id);
          setControllerToken(parsed.controller_token || null);
          setAccessCode(sessionRes?.data?.access_code || parsed.access_code || null);
          setUserRole(parsed.role);
          setTableValidated(true);
          return;
        } catch (err) {
          // Session invalid/expired, remove from storage and create new one
          localStorage.removeItem(sessionKey);
        }
      }

      try {
        const response = await menuservice.occupyTable(restaurantId, tableCode);
        const newSessionData = {
          session_id: response.data.session_id,
          controller_token: response.data.controller_token || null,
          access_code: response.data.access_code || null,
          role: response.data.role || 'controller'
        };
        
        // Store session in localStorage and state
        localStorage.setItem(sessionKey, JSON.stringify(newSessionData));
        setSessionId(newSessionData.session_id);
        setControllerToken(newSessionData.controller_token);
        setAccessCode(newSessionData.access_code);
        setUserRole(newSessionData.role);
        setTableValidated(true);
      } catch (err) {
        const status = err?.response?.status;
        const responseData = err?.response?.data;

        if (status === 409 && responseData?.requires_code) {
          // Table occupied - need access code to join as viewer
          setTableId(responseData.table_id);
          setShowAccessCodeModal(true);
          setTableValidated(false);
        } else if (status === 404) {
          setError('Invalid or non-existent table');
          setTableValidated(false);
        } else {
          setError('Failed to validate table');
          setTableValidated(false);
        }
      }
    };

    validateTableCode();
  }, [tableCode, email]);

  useEffect(() => {
    const fetchBannerAndCategories = async () => {
      setLoadingCategories(true);
      setError(null);

      if (!email) {
        setCategories([]);
        setBannerImage(null);
        setLoadingCategories(false);
        setError('Invalid email or no categories found.');
        return;
      }

      // Skip loading if table validation is pending
      if (tableCode && !tableValidated) {
        setLoadingCategories(false);
        return;
      }

      try {
        const bannerRes = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/banners/public/${email}`);
        const bannerData = await bannerRes.json();
        if (bannerData?.exists && bannerData?.path) {
          setBannerImage(`${import.meta.env.VITE_BACKEND_URL}/${bannerData.path}?t=${Date.now()}`);
        } else {
          setBannerImage(null);
        }

        const res = await menuservice.getCategoriesPublic(email);
        const data = res?.data ?? [];
        const categoriesData = Array.isArray(data) ? data : data.categories || [];

        if (!categoriesData.length) {
          setError('Invalid email or no categories found.');
          setCategories([]);
        } else {
          setCategories(categoriesData);
        }
      } catch (err) {
        setError('Failed to load data.');
        setCategories([]);
        setBannerImage(null);
      } finally {
        setLoadingCategories(false);
      }
    };

    fetchBannerAndCategories();
  }, [email, tableValidated]);

  useEffect(() => {
    const fetchMenuItems = async () => {
      if (!selectedCategoryId || !email) return;
      setLoadingMenu(true);
      setError(null);

      try {
        const res = await menuservice.getMenuItemsPublic(email, selectedCategoryId);
        setMenuItems(res?.data || []);
      } catch (err) {
        setError('Failed to load menu items.');
        setMenuItems([]);
      } finally {
        setLoadingMenu(false);
      }
    };

    fetchMenuItems();
  }, [selectedCategoryId, email]);

  useEffect(() => {
    const onPopState = () => {
      setSelectedCategoryId(null);
    };

    window.addEventListener('popstate', onPopState);

    return () => {
      window.removeEventListener('popstate', onPopState);
    };
  }, []);

  useEffect(() => {
    if (selectedCategoryId) {
      window.history.pushState({ selectedCategoryId }, '');
    }
  }, [selectedCategoryId]);

  // Session heartbeat - send every 60 seconds to keep session alive
  useEffect(() => {
    if (!sessionId || !tableValidated) return;

    // Send initial heartbeat
    const sendHeartbeatNow = async () => {
      try {
        await menuservice.sendHeartbeat(sessionId);
        
        // Check activity status
        const statusRes = await menuservice.getActivityStatus(sessionId);
        const remaining = statusRes?.data?.time_remaining_seconds || 0;
        setTimeRemaining(remaining);

        // Show warning if less than 2 minutes remaining in active state
        if (remaining > 0 && remaining < 120) {
          setShowExpiryWarning(true);
        } else {
          setShowExpiryWarning(false);
        }
      } catch (err) {
        console.error('Heartbeat failed:', err);
      }
    };

    sendHeartbeatNow();

    // Schedule heartbeat every 60 seconds
    const heartbeatInterval = setInterval(sendHeartbeatNow, 60 * 1000);

    return () => clearInterval(heartbeatInterval);
  }, [sessionId, tableValidated]);

  const handleAccessCodeSubmit = async () => {
    if (!tableId || accessCodeInput.length !== 4) {
      setError('Please enter a valid 4-digit code');
      return;
    }

    try {
      const restaurantId = parseInt(email, 10);
      const response = await menuservice.validateAccessCode(tableId, accessCodeInput);
      
      const viewerSessionData = {
        session_id: response.data.session_id,
        role: 'viewer'
        // Note: NO controller_token for viewers
      };

      const sessionKey = `session_${restaurantId}_${tableCode}`;
      localStorage.setItem(sessionKey, JSON.stringify(viewerSessionData));
      
      setSessionId(viewerSessionData.session_id);
      setUserRole('viewer');
      setShowAccessCodeModal(false);
      setAccessCodeInput('');
      setTableValidated(true);
    } catch (err) {
      setError('Invalid access code. Please try again.');
      setAccessCodeInput('');
    }
  };

  const selectedCategory = categories.find(
    (category) => category.categoryid === selectedCategoryId
  );

  return (
    <div className="new-menu-theme">
      <div className={`banner-container ${selectedCategoryId ? 'hide-banner' : ''}`}>
        {!selectedCategoryId && bannerImage && (
          <img src={bannerImage} alt="Banner" className="banner-image" />
        )}
        {tableNumber && !selectedCategoryId && (
          <div className="table-number-badge">Table {tableNumber}</div>
        )}
      </div>

      {accessCode && userRole === 'controller' && (
        <div className="join-table-code-banner">
          Join Table Code: <strong>{accessCode}</strong>
        </div>
      )}

      {loadingCategories ? (
        <div className="loading">Loading categories...</div>
      ) : error ? (
        <div className="error">{error}</div>
      ) : !selectedCategoryId ? (
        <div className="categories-grid">
          {categories.map((category) => (
            <div
              key={category.categoryid}
              className="category-card"
              onClick={() => setSelectedCategoryId(category.categoryid)}
            >
              {category.category_image ? (
                <img
                  src={`${import.meta.env.VITE_BACKEND_URL}/uploads/categories/${category.category_image}`}
                  alt={category.categories}
                  className="category-image"
                />
              ) : (
                <div className="category-placeholder">No Image</div>
              )}
              <div className="category-name">{category.categories}</div>
            </div>
          ))}
        </div>
      ) : (
        <>
          <div
            className="selected-category golden-glow"
            onClick={() => setSelectedCategoryId(null)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                setSelectedCategoryId(null);
              }
            }}
          >
            {selectedCategory?.category_image ? (
              <img
                src={`${import.meta.env.VITE_BACKEND_URL}/uploads/categories/${selectedCategory.category_image}`}
                alt={selectedCategory.categories}
                className="category-image"
              />
            ) : (
              <div className="category-placeholder">No Image</div>
            )}
            <div className="category-name">{selectedCategory?.categories}</div>
          </div>

          <section className="menu-list-new">
            {loadingMenu ? (
              <div className="loading">Loading menu items...</div>
            ) : menuItems.length === 0 ? (
              <div className="no-items">No menu items available.</div>
            ) : (
              <>
                {selectedCategory?.special === 1 ? (
                  <>
                    {menuItems.map((item, index) => (
                      <div
                        key={item.menuid}
                        className="menu-item-new"
                        style={{ animationDelay: `${index * 0.1}s` }}
                      >
                        <div className="item-name">{item.name}</div>
                      </div>
                    ))}
                    <div className="total-price">
                      Total Price: ₹{Math.floor(Number(selectedCategory.total_price))}
                    </div>
                  </>
                ) : (
                  menuItems.map((item, index) => (
                    <div
                      key={item.menuid}
                      className="menu-item-new"
                      style={{ animationDelay: `${index * 0.1}s` }}
                    >
                      <div className="item-name">{item.name}</div>
                      <div className="item-price">
                        {item.half_price && item.half_price > 0
                          ? `₹${Math.floor(item.half_price)} | `
                          : ''}
                        {item.price && item.price > 0 ? `₹${Math.floor(item.price)}` : ''}
                      </div>
                    </div>
                  ))
                )}
              </>
            )}
          </section>
        </>
      )}

      {/* Session Expiry Warning */}
      {showExpiryWarning && (
        <div className="expiry-warning-banner">
          ⏰ Your session expires in {Math.floor(timeRemaining / 60)}:{String(timeRemaining % 60).padStart(2, '0')}
          <p>Please place your order soon</p>
        </div>
      )}

      {/* Controller/Viewer Info */}
      {tableValidated && sessionId && (
        <div className={`session-info-banner ${userRole}`}>
          {userRole === 'controller' ? (
            <div className="controller-info">
              <span>👑 You are the controller</span>
              <span className="access-code-display">Join table code: <strong>{accessCode}</strong></span>
            </div>
          ) : (
            <div className="viewer-info">
              <span>👁️ You are viewing this order</span>
              <span className="waiting-text">Waiting for controller to place order...</span>
            </div>
          )}
        </div>
      )}

      {/* Access Code Modal */}
      {showAccessCodeModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h2>Join Table Order</h2>
            <p>Someone is already ordering at this table.</p>
            <p>Enter the 4-digit code they provided:</p>
            
            <form onSubmit={(e) => {
              e.preventDefault();
              if (accessCodeInput.length === 4) {
                handleAccessCodeSubmit();
              }
            }}>
              <input
                type="text"
                maxLength="4"
                placeholder="0000"
                value={accessCodeInput}
                onChange={(e) => setAccessCodeInput(e.target.value.replace(/\D/g, ''))}
                inputMode="numeric"
                autoFocus
              />
              <button 
                type="submit" 
                disabled={accessCodeInput.length !== 4}
              >
                Join
              </button>
              <button 
                type="button"
                className="cancel-btn"
                onClick={() => {
                  setShowAccessCodeModal(false);
                  setAccessCodeInput('');
                }}
              >
                Cancel
              </button>
            </form>
          </div>
        </div>
      )}

      <footer className="menu-footer-new">
        <div>QRESTO</div>
      </footer>
    </div>
  );
};

export default NewMenuTheme;
