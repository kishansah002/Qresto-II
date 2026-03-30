import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChefHat, LogOut, Bell, Clock3 } from 'lucide-react';
import api from '../services/api';
import socketService from '../services/socketService';
import Swal from 'sweetalert2';
import 'sweetalert2/dist/sweetalert2.min.css';
import '../css/kitchenDashboard.css';
import '../css/OrderPopup.css';

const KitchenDashboard = () => {
  const MANUAL_TABLE_NUMBER = 999999;
  const navigate = useNavigate();
  const [kitchenUser, setKitchenUser] = useState(null);
  const [orders, setOrders] = useState([]);
  const [activeTab, setActiveTab] = useState('accepted');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [popupOrder, setPopupOrder] = useState(null);
  const [menuPopupOrder, setMenuPopupOrder] = useState(null);
  const [menuPopupLoading, setMenuPopupLoading] = useState(false);
  const [menuPopupError, setMenuPopupError] = useState('');
  const socketRef = useRef(null);
  const notificationAudioRef = useRef(null);
  const ordersRef = useRef([]);

  useEffect(() => {
    ordersRef.current = orders;
  }, [orders]);

  const playNotificationSound = () => {
    const audio = notificationAudioRef.current;
    if (!audio) return;

    audio.currentTime = 0;
    const playPromise = audio.play();
    if (playPromise?.catch) {
      playPromise.catch((err) => {
        console.warn('Kitchen notification sound playback failed:', err);
      });
    }
  };

  const getKitchenWindowStart = (baseDate = new Date()) => {
    const start = new Date(baseDate);
    start.setHours(2, 0, 0, 0);
    if (baseDate < start) {
      start.setDate(start.getDate() - 1);
    }
    return start;
  };

  const isInKitchenWindow = (dateValue) => {
    if (!dateValue) return false;
    const d = new Date(dateValue);
    if (Number.isNaN(d.getTime())) return false;
    const windowStart = getKitchenWindowStart(new Date());
    return d >= windowStart;
  };

  const getMsUntilNextKitchenReset = () => {
    const now = new Date();
    const nextReset = new Date(now);
    nextReset.setHours(2, 0, 0, 0);
    if (now >= nextReset) {
      nextReset.setDate(nextReset.getDate() + 1);
    }
    return Math.max(0, nextReset.getTime() - now.getTime());
  };

  const normalizeOrder = (rawOrder) => {
    if (!rawOrder) return null;
    const id = rawOrder.id || rawOrder.order_id || rawOrder.orderId;
    if (!id) return null;

    const normalizedTableNumber = Number(rawOrder.table_number || rawOrder.tableNumber || 0);
    if (normalizedTableNumber === MANUAL_TABLE_NUMBER) {
      return null;
    }

    return {
      id: Number(id),
      session_id: rawOrder.session_id || rawOrder.sessionId || null,
      table_number: normalizedTableNumber,
      status: rawOrder.status,
      total_amount: Number(rawOrder.total_amount || rawOrder.orderTotal || 0),
      item_count: Number(rawOrder.item_count || rawOrder.itemCount || 0),
      created_at: rawOrder.created_at || rawOrder.orderCreatedAt || new Date().toISOString()
    };
  };

  const upsertOrder = (incomingOrder, fromSocket = false) => {
    const order = normalizeOrder(incomingOrder);
    if (!order) return;
    if (!isInKitchenWindow(order.created_at)) {
      setOrders((prev) => prev.filter((o) => o.id !== order.id));
      return;
    }
    const isNewIncomingOrder = !ordersRef.current.some((o) => o.id === order.id);

    if (!['accepted', 'preparing', 'ready', 'paid'].includes(order.status)) {
      setOrders((prev) => prev.filter((o) => o.id !== order.id));
      return;
    }

    setOrders((prev) => {
      const withoutCurrent = prev.filter((o) => o.id !== order.id);
      const next = [order, ...withoutCurrent];
      next.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      return next;
    });

    if (fromSocket && order.status === 'accepted' && isNewIncomingOrder) {
      setPopupOrder(order);
      playNotificationSound();
      setTimeout(() => {
        setPopupOrder((current) => (current?.id === order.id ? null : current));
      }, 5000);
    }
  };

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const res = await api.get('/api/orders');
      const nextOrders = (res.data?.orders || [])
        .map(normalizeOrder)
        .filter(Boolean)
        .filter((o) => isInKitchenWindow(o.created_at));

      setOrders(nextOrders);
      setError('');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch orders');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const storedKitchenUser = localStorage.getItem('kitchenUser');
    const token = localStorage.getItem('accessToken');

    if (!storedKitchenUser || !token) {
      navigate('/login');
      return undefined;
    }

    let parsedKitchenUser;

    try {
      parsedKitchenUser = JSON.parse(storedKitchenUser);
      setKitchenUser(parsedKitchenUser);
    } catch (err) {
      handleLogout();
      return undefined;
    }

    fetchOrders();

    let removeNewOrderListener = null;
    let removeStatusListener = null;

    const connectSocket = async () => {
      try {
        const socket = await socketService.connect();
        socketRef.current = socket;

        const restaurantId = parsedKitchenUser.restaurant_id || parsedKitchenUser.restaurantId;
        if (restaurantId) {
          socket.emit('join_dashboard', { restaurantId });
        }

        const onNewOrder = (payload) => {
          const order = normalizeOrder(payload?.order);
          if (order?.status === 'accepted') {
            upsertOrder(order, true);
          }
        };

        const onOrderStatusUpdate = (payload) => {
          upsertOrder(payload?.order, true);
        };

        socket.on('new_order', onNewOrder);
        socket.on('order_status_update', onOrderStatusUpdate);

        removeNewOrderListener = () => socket.off('new_order', onNewOrder);
        removeStatusListener = () => socket.off('order_status_update', onOrderStatusUpdate);
      } catch (err) {
        console.error('Kitchen socket connection failed:', err);
      }
    };

    connectSocket();

    let dailyResetInterval = null;
    const firstResetTimeout = setTimeout(() => {
      fetchOrders();
      dailyResetInterval = setInterval(() => {
        fetchOrders();
      }, 24 * 60 * 60 * 1000);
    }, getMsUntilNextKitchenReset());

    const windowCleanupInterval = setInterval(() => {
      setOrders((prev) => prev.filter((o) => isInKitchenWindow(o.created_at)));
    }, 60000);

    return () => {
      clearTimeout(firstResetTimeout);
      if (dailyResetInterval) clearInterval(dailyResetInterval);
      clearInterval(windowCleanupInterval);
      removeNewOrderListener?.();
      removeStatusListener?.();

      const restaurantId = parsedKitchenUser?.restaurant_id || parsedKitchenUser?.restaurantId;
      if (socketRef.current && restaurantId) {
        socketRef.current.emit('leave_dashboard', { restaurantId });
      }
    };
  }, [navigate]);

  const groupedOrders = useMemo(() => {
    const arrived = orders.filter((o) => o.status === 'accepted');
    const preparing = orders.filter((o) => o.status === 'preparing');
    const ready = orders.filter((o) => ['ready', 'paid'].includes(o.status));

    return { accepted: arrived, preparing, ready };
  }, [orders]);

  const orderSequenceById = useMemo(() => {
    const sortedByTimeAsc = [...orders].sort((a, b) => {
      const aTime = new Date(a.created_at).getTime();
      const bTime = new Date(b.created_at).getTime();

      if (aTime !== bTime) return aTime - bTime;
      return Number(a.id) - Number(b.id);
    });

    return sortedByTimeAsc.reduce((acc, order, index) => {
      acc[order.id] = index + 1;
      return acc;
    }, {});
  }, [orders]);

  const handleStatusUpdate = async (orderId, nextStatus) => {
    try {
      setActionLoadingId(orderId);
      const res = await api.put(`/api/orders/${orderId}/status`, { status: nextStatus });
      if (res.data?.order) {
        upsertOrder(res.data.order, false);
      } else {
        fetchOrders();
      }
      return true;
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update order status');
      return false;
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleShowMenuList = async (order) => {
    try {
      setMenuPopupError('');
      setMenuPopupLoading(true);
      setMenuPopupOrder({
        orderId: order.id,
        tableNumber: order.table_number,
        createdAt: order.created_at,
        status: order.status,
        items: [],
        total: order.total_amount,
        itemCount: order.item_count
      });

      const res = await api.get(`/api/dashboard/order/${order.id}`);
      const details = res.data || {};
      const normalizedItems = (details.items || []).map((item) => ({
        itemId: item.itemId ?? item.item_id,
        name: item.name ?? item.item_name ?? 'Item',
        halfQuantity: Number(item.halfQuantity ?? item.half_quantity ?? 0),
        fullQuantity: Number(item.fullQuantity ?? item.full_quantity ?? 0),
        halfPrice: Number(item.halfPrice ?? item.half_price ?? 0),
        fullPrice: Number(item.fullPrice ?? item.price ?? 0)
      }));

      setMenuPopupOrder({
        orderId: details.orderId || order.id,
        tableNumber: details.tableNumber || order.table_number,
        createdAt: details.createdAt || order.created_at,
        status: details.status || order.status,
        items: normalizedItems,
        total: Number(details.total ?? order.total_amount ?? 0),
        itemCount: normalizedItems.reduce(
          (sum, item) => sum + Number(item.halfQuantity || 0) + Number(item.fullQuantity || 0),
          0
        )
      });
    } catch (err) {
      setMenuPopupError(err.response?.data?.message || 'Failed to load order items');
    } finally {
      setMenuPopupLoading(false);
    }
  };

  const handleLogout = async () => {
    const result = await Swal.fire({
      title: 'Are you sure?',
      text: 'You will be logged out of kitchen dashboard!',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ff6b35',
      cancelButtonColor: '#6b7280',
      confirmButtonText: 'Yes, log out!',
      cancelButtonText: 'Cancel'
    });

    if (!result.isConfirmed) return;

    try {
      await api.post('/api/auth/logout');
    } catch (error) {
      // Continue local cleanup even if server logout fails
    }

    localStorage.removeItem('kitchenUser');
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    navigate('/login');

    Swal.fire({
      title: 'Logged Out!',
      text: 'You have been successfully logged out.',
      icon: 'success',
      confirmButtonColor: '#ff6b35'
    });
  };

  const visibleOrders = groupedOrders[activeTab] || [];

  const renderActionButton = (order) => {
    if (order.status === 'accepted') {
      return null;
    }

    if (order.status === 'preparing') {
      return (
        <button
          className="kitchen-order-btn ready"
          onClick={() => handleStatusUpdate(order.id, 'ready')}
          disabled={actionLoadingId === order.id}
        >
          {actionLoadingId === order.id ? 'Updating...' : 'Mark Ready'}
        </button>
      );
    }

    if (order.status === 'paid') {
      return <span className="kitchen-ready-badge">Paid</span>;
    }

    return <span className="kitchen-ready-badge">Ready</span>;
  };

  if (!kitchenUser || loading) {
    return (
      <div className="kitchen-dashboard-loading">
        <div className="loading-spinner"></div>
        <p>Loading kitchen orders...</p>
      </div>
    );
  }

  return (
    <div className="kitchen-dashboard-container">
      <header className="kitchen-header">
        <div className="kitchen-header-left">
          <div className="kitchen-logo">
            <ChefHat size={28} />
            <span>Kitchen Dashboard</span>
          </div>
        </div>
        <div className="kitchen-header-right">
          <div className="kitchen-user-info">
            <span className="kitchen-username">{kitchenUser.username}</span>
            <button className="kitchen-logout-btn" onClick={handleLogout} title="Logout">
              <LogOut size={20} />
            </button>
          </div>
        </div>
      </header>

      <main className="kitchen-main-content">
        {popupOrder && (
          <div className="kitchen-popup" role="alert">
            <Bell size={18} />
            <div>
              <strong>New Arrived Order</strong>
              <p>Order #{orderSequenceById[popupOrder.id] || popupOrder.id} • Table {popupOrder.table_number || '-'}</p>
            </div>
            <button onClick={() => setPopupOrder(null)} className="kitchen-popup-close">×</button>
          </div>
        )}

        {error && <div className="kitchen-error-banner">{error}</div>}

        <div className="kitchen-tab-header">
          <button
            className={`kitchen-tab ${activeTab === 'accepted' ? 'active' : ''}`}
            onClick={() => setActiveTab('accepted')}
          >
            Arrived Orders <span>{groupedOrders.accepted.length}</span>
          </button>
          <button
            className={`kitchen-tab ${activeTab === 'preparing' ? 'active' : ''}`}
            onClick={() => setActiveTab('preparing')}
          >
            Preparing Orders <span>{groupedOrders.preparing.length}</span>
          </button>
          <button
            className={`kitchen-tab ${activeTab === 'ready' ? 'active' : ''}`}
            onClick={() => setActiveTab('ready')}
          >
            Prepared Orders <span>{groupedOrders.ready.length}</span>
          </button>
        </div>

        <div className="kitchen-orders-grid">
          {visibleOrders.length === 0 && (
            <div className="kitchen-empty-state">
              <Clock3 size={28} />
              <p>No orders in this tab for current kitchen day.</p>
            </div>
          )}

          {visibleOrders.map((order) => (
            <div className="kitchen-order-card" key={order.id}>
              <div className="kitchen-order-top">
                <h3>Order #{orderSequenceById[order.id] || order.id}</h3>
                <span className={`kitchen-order-status ${order.status}`}>{order.status}</span>
              </div>
              <p>Table: <strong>{order.table_number || '-'}</strong></p>
              <p>Items: <strong>{order.item_count}</strong></p>
              <p>Total: <strong>₹{Number(order.total_amount || 0).toFixed(2)}</strong></p>
              <p className="kitchen-order-time">
                {new Date(order.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
              <button
                className="kitchen-menu-btn"
                onClick={() => handleShowMenuList(order)}
              >
                Show Menu List
              </button>
              {renderActionButton(order)}
            </div>
          ))}
        </div>
      </main>

      {menuPopupOrder && (
        <div className="order-popup-overlay">
          <div className="order-popup-content">
            <div className="popup-header">
              <h2>Order Items</h2>
              <button className="close-btn" onClick={() => setMenuPopupOrder(null)}>×</button>
            </div>

            <div className="popup-body">
              <div className="order-info">
                <p className="table-number">
                  Order <span className="number">#{orderSequenceById[menuPopupOrder.orderId] || menuPopupOrder.orderId}</span> • Table <span className="number">{menuPopupOrder.tableNumber || '-'}</span>
                </p>
                <p className="order-time">
                  {menuPopupOrder.createdAt
                    ? new Date(menuPopupOrder.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                    : 'Just now'}
                </p>
              </div>

              {menuPopupLoading && <p>Loading menu list...</p>}

              {!menuPopupLoading && menuPopupOrder.items?.length > 0 && (
                <div className="popup-items">
                  <h3>Items</h3>
                  <div className="popup-items-list">
                    {menuPopupOrder.items.map((item, index) => (
                      <div key={`${item.itemId || item.name}-${index}`} className="popup-item-container">
                        <div className="popup-item-name-main">{item.name}</div>
                        {item.halfQuantity > 0 && (
                          <div className="popup-item-row">
                            <div className="popup-item-left">
                              <span className="popup-item-variant">Half</span>
                              <span className="popup-item-qty">×{item.halfQuantity}</span>
                            </div>
                            <div className="popup-item-price">₹{Math.floor(item.halfQuantity * item.halfPrice)}</div>
                          </div>
                        )}
                        {item.fullQuantity > 0 && (
                          <div className="popup-item-row">
                            <div className="popup-item-left">
                              <span className="popup-item-variant">Full</span>
                              <span className="popup-item-qty">×{item.fullQuantity}</span>
                            </div>
                            <div className="popup-item-price">₹{Math.floor(item.fullQuantity * item.fullPrice)}</div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {!menuPopupLoading && !menuPopupOrder.items?.length && (
                <p>No items found for this order.</p>
              )}

              {menuPopupError && <div className="error-message">{menuPopupError}</div>}

              <div className="order-summary">
                <p>{menuPopupOrder.itemCount || 0} item(s)</p>
                <p className="order-total">₹{Math.floor(Number(menuPopupOrder.total || 0))}</p>
              </div>
            </div>

            <div className="popup-actions">
              {menuPopupOrder.status === 'accepted' && (
                <button
                  className="btn btn-accept"
                  onClick={async () => {
                    const ok = await handleStatusUpdate(menuPopupOrder.orderId, 'preparing');
                    if (ok) setMenuPopupOrder(null);
                  }}
                  disabled={actionLoadingId === menuPopupOrder.orderId}
                >
                  {actionLoadingId === menuPopupOrder.orderId ? 'Updating...' : 'Start Cooking'}
                </button>
              )}
              <button className="btn btn-later" onClick={() => setMenuPopupOrder(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <audio ref={notificationAudioRef} src="/Notification.aac" preload="auto" />
    </div>
  );
};

export default KitchenDashboard;
