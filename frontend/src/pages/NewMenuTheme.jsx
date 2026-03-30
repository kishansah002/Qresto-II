import React, { useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import menuservice from '../services/menuservice';
import useSessionVisibilityCheck from '../hooks/useSessionVisibilityCheck';
import useCartSync from '../hooks/useCartSync';
import BottomNavBar from '../components/BottomNavBar';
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
  const [cartCount, setCartCount] = useState(0);
  const [toast, setToast] = useState({ show: false, message: '' });
  const [addingToCart, setAddingToCart] = useState({});
  const [cartItems, setCartItems] = useState({});
  const [cartTotal, setCartTotal] = useState(0);
  const [loadingCart, setLoadingCart] = useState(false);
  const [subscriptionExpired, setSubscriptionExpired] = useState(false);
  const knownOrderStatusesRef = useRef({});
  const orderStatusInitializedRef = useRef(false);
  const toastTimeoutRef = useRef(null);
  const navigate = useNavigate();
  
  // Restore session immediately on mount
  useEffect(() => {
    console.log('🔍 Session restoration check - email:', email, 'tableCode:', tableCode);
    
    if (!email) {
      console.log('❌ No email, skipping session restoration');
      return;
    }
    
    // Try to get tableCode from sessionStorage if not in URL
    let actualTableCode = tableCode;
    if (!actualTableCode) {
      actualTableCode = sessionStorage.getItem('tableCode');
      console.log('📦 Retrieved tableCode from sessionStorage:', actualTableCode);
    }
    
    // If still no tableCode, try to find it from localStorage session keys
    if (!actualTableCode) {
      const isNumericId = /^\d+$/.test(email);
      if (isNumericId) {
        const restaurantId = parseInt(email, 10);
        const prefix = `session_${restaurantId}_`;
        
        // Scan localStorage for any session key matching this restaurant
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && key.startsWith(prefix)) {
            // Extract tableCode from key like "session_1_T1-1"
            actualTableCode = key.substring(prefix.length);
            console.log('🔑 Found tableCode from localStorage key:', actualTableCode);
            // Store it in sessionStorage for future use
            sessionStorage.setItem('tableCode', actualTableCode);
            break;
          }
        }
      }
    }
    
    if (!actualTableCode) {
      console.log('❌ No tableCode available, skipping session restoration');
      return;
    }
    
    const isNumericId = /^\d+$/.test(email);
    if (!isNumericId) {
      console.log('ℹ️ Email is not numeric, skipping session restoration');
      return;
    }
    
    const restaurantId = parseInt(email, 10);
    const sessionKey = `session_${restaurantId}_${actualTableCode}`;
    console.log('🔑 Looking for session key:', sessionKey);
    const storedSessionData = localStorage.getItem(sessionKey);
    
    if (storedSessionData) {
      try {
        const parsed = JSON.parse(storedSessionData);
        console.log('✅ Restoring session:', parsed.session_id);
        setSessionId(parsed.session_id);
        setControllerToken(parsed.controller_token || null);
        setAccessCode(parsed.access_code || null);
        setUserRole(parsed.role);
      } catch (err) {
        console.error('❌ Failed to parse session data:', err);
      }
    } else {
      console.log('❌ No stored session data found for key:', sessionKey);
    }
  }, [email, tableCode]); // Run when email or tableCode becomes available

  // Activate visibility check - only runs on this menu page
  useSessionVisibilityCheck();

  // Real-time cart synchronization
  useCartSync(
    sessionId,
    // On cart update
    (data) => {
      console.log('🔄 Real-time cart update received in menu');
      if (data.cart) {
        updateCartCount(data.cart);
      }
    },
    // On cart cleared
    () => {
      console.log('🗑️ Cart cleared event received in menu');
      setCartCount(0);
      setCartItems({});
      setCartTotal(0);
    }
  );

  // Helper function to update cart count from cart data
  const updateCartCount = (cartData) => {
    if (cartData.items) {
      // Build a map using composite key: item_id-price_type
      const cartMap = {};
      let total = 0;
      let itemCount = 0;

      cartData.items.forEach((item) => {
        // Add half portion if exists
        if (item.half_quantity > 0) {
          const halfKey = `${item.item_id}-half`;
          const halfPrice = item.half_price || item.price;
          
          cartMap[halfKey] = {
            quantity: item.half_quantity,
            price: halfPrice,
            name: item.name,
            price_type: 'half',
            item_id: item.item_id
          };
          total += (item.half_quantity * halfPrice);
          itemCount += item.half_quantity;
        }

        // Add full portion if exists
        if (item.full_quantity > 0) {
          const fullKey = `${item.item_id}-full`;
          
          cartMap[fullKey] = {
            quantity: item.full_quantity,
            price: item.price,
            name: item.name,
            price_type: 'full',
            item_id: item.item_id
          };
          total += (item.full_quantity * item.price);
          itemCount += item.full_quantity;
        }
      });

      setCartItems(cartMap);
      setCartCount(itemCount);
      setCartTotal(total);
    }

    if (cartData.summary) {
      setCartCount(cartData.summary.items || 0);
      setCartTotal(cartData.summary.total || 0);
    }
  };

  const recomputeCartSummary = (cartMap) => {
    const entries = Object.values(cartMap || {});
    const totalItems = entries.reduce((sum, item) => sum + (item.quantity || 0), 0);
    const totalPrice = entries.reduce((sum, item) => sum + ((item.quantity || 0) * (item.price || 0)), 0);

    setCartCount(totalItems);
    setCartTotal(totalPrice);
  };

  const showStatusToast = (message) => {
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }

    setToast({ show: true, message });
    toastTimeoutRef.current = setTimeout(() => {
      setToast({ show: false, message: '' });
    }, 2500);
  };

  const optimisticAddToCart = (menuItem, priceType = 'full') => {
    const cartKey = `${menuItem.menuid}-${priceType}`;
    const itemPrice = priceType === 'half' ? (menuItem.half_price || menuItem.price) : menuItem.price;

    setCartItems((prev) => {
      const next = { ...prev };
      const existing = next[cartKey];

      next[cartKey] = {
        quantity: (existing?.quantity || 0) + 1,
        price: itemPrice,
        name: menuItem.name,
        price_type: priceType,
        item_id: menuItem.menuid
      };

      recomputeCartSummary(next);
      return next;
    });
  };

  const optimisticSetQuantity = (itemId, priceType, newQuantity) => {
    const cartKey = `${itemId}-${priceType}`;

    setCartItems((prev) => {
      const next = { ...prev };

      if (newQuantity <= 0) {
        delete next[cartKey];
      } else if (next[cartKey]) {
        next[cartKey] = {
          ...next[cartKey],
          quantity: newQuantity
        };
      }

      recomputeCartSummary(next);
      return next;
    });
  };

  // Validate table if tableCode is provided
  useEffect(() => {
    const validateTableCode = async () => {
      if (!tableCode || !email) {
        setTableValidated(true);
        return;
      }

      // Store email and tableCode in sessionStorage for other pages to access
      sessionStorage.setItem('restaurantEmail', email);
      if (tableCode) {
        sessionStorage.setItem('tableCode', tableCode);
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

  const fetchBannerAndCategories = async () => {
    setLoadingCategories(true);
    setError(null);

    if (!email) {
      setCategories([]);
      setBannerImage(null);
      setLoadingCategories(false);
      setError('The digital menu is temporarily unavailable.');
      return;
    }

    // Skip loading if table validation is pending
    if (tableCode && !tableValidated) {
      setLoadingCategories(false);
      return;
    }

    try {
      // Check subscription status for both URL types (email or restaurant_id)
      try {
        const subscriptionRes = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/subscription/status/${email}`);
        const subscriptionData = await subscriptionRes.json();
        
        if (String(subscriptionData?.status || '').toLowerCase() === 'expired') {
          setSubscriptionExpired(true);
          setError('The Digital Menu is temporarily unavailable');
          setCategories([]);
          setBannerImage(null);
          setLoadingCategories(false);
          return;
        }

        setSubscriptionExpired(false);
      } catch (subErr) {
        console.error('Error checking subscription status:', subErr);
        // Continue loading menu if subscription check fails
      }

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
        setError('The digital menu is temporarily unavailable.');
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

  useEffect(() => {
    fetchBannerAndCategories();
  }, [email, tableValidated]);

  // Check subscription status independently and continuously
  useEffect(() => {
    const checkSubscriptionStatus = async () => {
      if (!email) return;
      
      try {
        // Use public endpoint that doesn't require authentication
        const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/subscription/status/${email}`);
        const data = await response.json();
        
        console.log('🔍 Subscription poll:', data?.status);
        
        if (String(data?.status || '').toLowerCase() === 'expired') {
          if (!subscriptionExpired) {
            console.log('❌ Expired - hiding categories');
            setSubscriptionExpired(true);
            setCategories([]);
            setError('The subscription has expired. Please renew to access the menu.');
          }
        } else {
          if (subscriptionExpired) {
            console.log('✅ Active - clearing expired and reloading');
            setSubscriptionExpired(false);
            setError(null);
            setCategories([]);
            // Reload categories now that subscription is active
            await fetchBannerAndCategories();
          }
        }
      } catch (err) {
        console.error('Error checking subscription status:', err);
      }
    };
    
    checkSubscriptionStatus();
    
    // Check every 2 seconds for subscription status changes
    const subscriptionCheckInterval = setInterval(checkSubscriptionStatus, 2000);
    return () => clearInterval(subscriptionCheckInterval);
  }, [email, subscriptionExpired]);

  useEffect(() => {
    if (sessionId && controllerToken) {
      localStorage.setItem(`controller_token_${sessionId}`, controllerToken);
    }
  }, [sessionId, controllerToken]);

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

  // Fetch cart data when sessionId is set
  useEffect(() => {
    if (sessionId && tableValidated) {
      fetchCartData();
    }
  }, [sessionId, tableValidated]);

  // Order status polling for in-menu notifications
  useEffect(() => {
    if (!sessionId || !tableValidated) return;

    let isMounted = true;

    const normalizeStatus = (status) => {
      if (!status || typeof status !== 'string') return 'updated';
      return status.charAt(0).toUpperCase() + status.slice(1);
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
        // Keep silent in UI; polling should retry automatically
      }
    };

    checkOrderStatusChanges(true);
    const intervalId = setInterval(() => checkOrderStatusChanges(false), 5000);

    return () => {
      isMounted = false;
      clearInterval(intervalId);
    };
  }, [sessionId, tableValidated]);

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current) {
        clearTimeout(toastTimeoutRef.current);
      }
    };
  }, []);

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

  const handleAddToCart = async (menuItem, priceType = 'full') => {
    if (!sessionId) {
      setToast({ show: true, message: 'Session not ready. Please refresh the page.' });
      console.log(sessionId);
      
      return;
    }

    const cartKey = `${menuItem.menuid}-${priceType}`;
    setAddingToCart((prev) => ({ ...prev, [cartKey]: true }));
    const previousCartItems = cartItems;
    const previousCount = cartCount;
    const previousTotal = cartTotal;

    // 1) Optimistic local update for instant UI response on current device
    optimisticAddToCart(menuItem, priceType);

    try {
      // 2) Persist to backend
      await menuservice.addToCart(sessionId, menuItem.menuid, 1, priceType);

      // 3) Reconcile local state with backend truth (socket + API)
      fetchCartData(true);
    } catch (err) {
      console.error('Error adding to cart:', err);

      // Rollback optimistic update if request fails
      setCartItems(previousCartItems);
      setCartCount(previousCount);
      setCartTotal(previousTotal);

      setToast({ 
        show: true, 
        message: '✗ Failed to add item. Try again.' 
      });
      setTimeout(() => {
        setToast({ show: false, message: '' });
      }, 2000);
    } finally {
      setAddingToCart((prev) => ({ ...prev, [cartKey]: false }));
    }
  };

  const handleQuantityChange = async (itemId, priceType, newQuantity) => {
    if (newQuantity < 0) return;

    const cartKey = `${itemId}-${priceType}`;
    setAddingToCart((prev) => ({ ...prev, [cartKey]: true }));
    const previousCartItems = cartItems;
    const previousCount = cartCount;
    const previousTotal = cartTotal;

    // 1) Optimistic local update for instant UI response on current device
    optimisticSetQuantity(itemId, priceType, newQuantity);

    try {
      if (newQuantity === 0) {
        // Remove item from cart
        await menuservice.removeFromCart(sessionId, itemId, priceType);
      } else {
        // Update quantity
        await menuservice.updateCartQuantity(sessionId, itemId, newQuantity, priceType);
      }

      // 2) Reconcile local state with backend truth (socket + API)
      fetchCartData(true);
    } catch (err) {
      console.error('Error updating quantity:', err);

      // Rollback optimistic update if request fails
      setCartItems(previousCartItems);
      setCartCount(previousCount);
      setCartTotal(previousTotal);
    } finally {
      setAddingToCart((prev) => ({ ...prev, [cartKey]: false }));
    }
  };

  const fetchCartData = async (silent = false) => {
    if (!sessionId) return;

    try {
      if (!silent) {
        setLoadingCart(true);
      }
      const response = await menuservice.getCart(sessionId);
      
      if (response?.data?.items) {
        // Build a map using composite key: item_id-price_type
        const cartMap = {};
        let total = 0;
        let itemCount = 0;

        response.data.items.forEach((item) => {
          // Add half portion if exists
          if (item.half_quantity > 0) {
            const halfKey = `${item.item_id}-half`;
            const halfPrice = item.half_price || item.price;
            
            cartMap[halfKey] = {
              quantity: item.half_quantity,
              price: halfPrice,
              name: item.name,
              price_type: 'half',
              item_id: item.item_id
            };
            total += (item.half_quantity * halfPrice);
            itemCount += item.half_quantity;
          }

          // Add full portion if exists
          if (item.full_quantity > 0) {
            const fullKey = `${item.item_id}-full`;
            
            cartMap[fullKey] = {
              quantity: item.full_quantity,
              price: item.price,
              name: item.name,
              price_type: 'full',
              item_id: item.item_id
            };
            total += (item.full_quantity * item.price);
            itemCount += item.full_quantity;
          }
        });

        setCartItems(cartMap);
        setCartCount(itemCount);
        setCartTotal(total);
      }
    } catch (err) {
      console.error('Error fetching cart:', err);
    } finally {
      if (!silent) {
        setLoadingCart(false);
      }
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
        {cartCount > 0 && (
          <div className="cart-count-badge">{cartCount}</div>
        )}
      </div>

      {accessCode && userRole === 'controller' && (
        <div className="join-table-code-banner">
          Join Table Code: <strong>{accessCode}</strong>
        </div>
      )}

      {toast.show && (
        <div className="toast-notification">
          {toast.message}
        </div>
      )}      {loadingCategories ? (
        <div className="loading">Loading categories...</div>
      ) : error ? (
        <div className="error">{error}</div>
      ) : !selectedCategoryId ? (
        <div className="categories-grid">
          {!subscriptionExpired && categories.map((category) => (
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
          {subscriptionExpired && (
            <div className="subscription-expired-message">
              The subscription has expired. Please renew to access the menu.
            </div>
          )}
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
                    {menuItems.map((item, index) => {
                      const hasHalfPrice = item.half_price && item.half_price > 0;
                      const price = hasHalfPrice ? item.half_price : item.price;
                      const priceType = hasHalfPrice ? 'half' : 'full';
                      const cartKey = `${item.menuid}-${priceType}`;
                      const cartItem = cartItems[cartKey];
                      
                      return (
                        <div
                          key={item.menuid}
                          className="menu-item-new"
                          style={{ animationDelay: `${index * 0.1}s` }}
                        >
                          <div className="item-left">
                            <div className="item-name">{item.name}</div>
                            {item.description && (
                              <div className="item-description">{item.description}</div>
                            )}
                          </div>
                          {!cartItem ? (
                            <button
                              className="add-to-cart-btn"
                              onClick={() => handleAddToCart(item, priceType)}
                              disabled={addingToCart[cartKey]}
                            >
                              {addingToCart[cartKey] ? '...' : `Add ₹${Math.floor(price)}`}
                            </button>
                          ) : (
                            <div className="quantity-selector">
                              <button
                                className="qty-btn"
                                onClick={() => handleQuantityChange(item.menuid, priceType, cartItem.quantity - 1)}
                                disabled={addingToCart[cartKey]}
                              >
                                −
                              </button>
                              <span className="qty-display">{cartItem.quantity}</span>
                              <button
                                className="qty-btn"
                                onClick={() => handleQuantityChange(item.menuid, priceType, cartItem.quantity + 1)}
                                disabled={addingToCart[cartKey]}
                              >
                                +
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                    <div className="total-price">
                      Total Price: ₹{Math.floor(Number(selectedCategory.total_price))}
                    </div>
                  </>
                ) : (
                  menuItems.map((item, index) => {
                    const hasHalfPrice = item.half_price && item.half_price > 0;
                    const halfCartKey = `${item.menuid}-half`;
                    const fullCartKey = `${item.menuid}-full`;
                    const halfCartItem = cartItems[halfCartKey];
                    const fullCartItem = cartItems[fullCartKey];
                    
                    return (
                      <div
                        key={item.menuid}
                        className="menu-item-new"
                        style={{ animationDelay: `${index * 0.1}s` }}
                      >
                        <div className="item-left">
                          <div className="item-name">{item.name}</div>
                          {item.description && (
                            <div className="item-description">{item.description}</div>
                          )}
                          <div className="item-price">
                            {hasHalfPrice && `Half: ₹${Math.floor(item.half_price)}`}
                            {hasHalfPrice && item.price > 0 && ' | '}
                            {item.price > 0 && `Full: ₹${Math.floor(item.price)}`}
                          </div>
                        </div>
                        <div className="add-buttons-container">
                          {hasHalfPrice && (
                            !halfCartItem ? (
                              <button
                                className="add-to-cart-btn half"
                                onClick={() => handleAddToCart(item, 'half')}
                                disabled={addingToCart[halfCartKey]}
                              >
                                {addingToCart[halfCartKey] ? '...' : `Half ₹${Math.floor(item.half_price)}`}
                              </button>
                            ) : (
                              <div className="quantity-selector half-portion">
                                <button
                                  className="qty-btn"
                                  onClick={() => handleQuantityChange(item.menuid, 'half', halfCartItem.quantity - 1)}
                                  disabled={addingToCart[halfCartKey]}
                                >
                                  −
                                </button>
                                <span className="qty-display">{halfCartItem.quantity}</span>
                                <button
                                  className="qty-btn"
                                  onClick={() => handleQuantityChange(item.menuid, 'half', halfCartItem.quantity + 1)}
                                  disabled={addingToCart[halfCartKey]}
                                >
                                  +
                                </button>
                              </div>
                            )
                          )}
                          {!fullCartItem ? (
                            <button
                              className="add-to-cart-btn full"
                              onClick={() => handleAddToCart(item, 'full')}
                              disabled={addingToCart[fullCartKey]}
                            >
                              {addingToCart[fullCartKey] ? '...' : hasHalfPrice ? `Full ₹${Math.floor(item.price)}` : `Add ₹${Math.floor(item.price)}`}
                            </button>
                          ) : (
                            <div className="quantity-selector full-portion">
                              <button
                                className="qty-btn"
                                onClick={() => handleQuantityChange(item.menuid, 'full', fullCartItem.quantity - 1)}
                                disabled={addingToCart[fullCartKey]}
                              >
                                −
                              </button>
                              <span className="qty-display">{fullCartItem.quantity}</span>
                              <button
                                className="qty-btn"
                                onClick={() => handleQuantityChange(item.menuid, 'full', fullCartItem.quantity + 1)}
                                disabled={addingToCart[fullCartKey]}
                              >
                                +
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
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
              {/* <span>👑 You are the controller</span>
              <span className="access-code-display">Join table code: <strong>{accessCode}</strong></span> */}
            </div>
          ) : (
            <div className="viewer-info">
              {/* <span>👁️ You are viewing this order</span>
              <span className="waiting-text">Waiting for controller to place order...</span> */}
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

      {/* Fixed Bottom Cart Bar */}
      {cartCount > 0 && (
        <div className="fixed-cart-bar" onClick={() => navigate('/cart', { state: { sessionId, userRole, controllerToken } })}>
          <div className="cart-bar-left">
            <span className="cart-items-count">{cartCount} {cartCount === 1 ? 'item' : 'items'}</span>
            <span className="cart-bar-separator">|</span>
            <span className="cart-bar-total">₹{Math.floor(cartTotal)}</span>
          </div>
          <div className="cart-bar-right">
            View Cart →
          </div>
        </div>
      )}

      <BottomNavBar sessionId={sessionId} userRole={userRole} controllerToken={controllerToken} email={email} />
    </div>
  );
};

export default NewMenuTheme;
