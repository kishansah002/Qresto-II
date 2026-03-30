import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardService from '../services/dashboardService';
import socketService from '../services/socketService';
import TableBox from '../components/TableBox';
import OrderPopup from '../components/OrderPopup';
import BillSidebar from '../components/BillSidebar';
import '../css/Dashboard.css';
import Navbar from '../components/Navbar';
import SubscriptionNotification from '../components/SubscriptionNotification';
import '../css/home.css';

const FIVE_DAYS_MS = 5 * 24 * 60 * 60 * 1000;

const getExpiryTimestamp = (dateValue) => {
  if (!dateValue) return null;

  if (dateValue instanceof Date && !Number.isNaN(dateValue.getTime())) {
    return dateValue.getTime();
  }

  if (typeof dateValue === 'string') {
    // If API sends date-only format, treat expiry as end of that day.
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateValue)) {
      return new Date(`${dateValue}T23:59:59.999`).getTime();
    }

    const parsed = new Date(dateValue);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.getTime();
    }
  }

  return null;
};

const formatRemainingTime = (remainingMs) => {
  const totalSeconds = Math.max(0, Math.floor(remainingMs / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad2 = (value) => String(value).padStart(2, '0');
  return `${days}d ${pad2(hours)}h ${pad2(minutes)}m ${pad2(seconds)}s`;
};

const extractApiErrorMessage = (err, fallback = 'Failed to load dashboard') => {
  return (
    err?.response?.data?.message ||
    err?.response?.data?.error ||
    err?.message ||
    fallback
  );
};

const Dashboard = () => {
  const MOBILE_BREAKPOINT = 768;
  const navigate = useNavigate();
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedTable, setSelectedTable] = useState(null);
  const [orderPopupQueue, setOrderPopupQueue] = useState([]);
  const [sidebarOpen, setSidebarOpen] = useState(
    typeof window !== 'undefined' ? window.innerWidth > MOBILE_BREAKPOINT : true
  );
  const [isMobileView, setIsMobileView] = useState(
    typeof window !== 'undefined' ? window.innerWidth <= MOBILE_BREAKPOINT : false
  );
  const [sidebarRefreshTick, setSidebarRefreshTick] = useState(0);
  const [isProPlan, setIsProPlan] = useState(true);
  const [isSubscriptionExpired, setIsSubscriptionExpired] = useState(false);
  const [planLoading, setPlanLoading] = useState(true);
  const [subscriptionEndDate, setSubscriptionEndDate] = useState(null);
  const [timerNow, setTimerNow] = useState(() => Date.now());
  const [baseSidebarOpen, setBaseSidebarOpen] = useState(
    typeof window !== 'undefined' ? window.innerWidth > MOBILE_BREAKPOINT : true
  );
  const socketRef = useRef(null);
  const restaurantIdRef = useRef(null);
  const refreshTimeoutRef = useRef(null);
  const notificationAudioRef = useRef(null);
  const fallbackAudioContextRef = useRef(null);
  const audioUnlockedRef = useRef(false);
  const sidebarOpenRef = useRef(false);
  const selectedTableRef = useRef(null);
  const orderPopupQueueRef = useRef([]);

  // Debug: Log tables state changes
  useEffect(() => {
    console.log('🔄 TABLES STATE CHANGED:', tables.map(t => `T${t.tableNumber}:${t.color}(${t.orderStatus || 'none'})`).join(', '));
  }, [tables]);

  useEffect(() => {
    sidebarOpenRef.current = sidebarOpen;
  }, [sidebarOpen]);

  useEffect(() => {
    selectedTableRef.current = selectedTable;
  }, [selectedTable]);

  useEffect(() => {
    orderPopupQueueRef.current = orderPopupQueue;
  }, [orderPopupQueue]);

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth <= MOBILE_BREAKPOINT;
      setIsMobileView(mobile);
      if (!mobile) {
        setBaseSidebarOpen(true);
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (!isMobileView) {
      setSidebarOpen(true);
      return;
    }

    setSidebarOpen(false);
  }, [isMobileView]);

  // Preload notification sound once
  useEffect(() => {
    let mounted = true;

    const fetchSubscriptionPlan = async () => {
      try {
        const planData = await DashboardService.getSubscriptionPlan();
        if (!mounted) return;

        setIsProPlan(Boolean(planData?.isPro));
        const expired = String(planData?.status || '').toLowerCase() === 'expired' || planData?.isActive === false;
        setIsSubscriptionExpired(Boolean(expired));
        setSubscriptionEndDate(planData?.endDate || null);
      } catch (err) {
        console.error('Failed to fetch subscription plan:', err);
      } finally {
        if (mounted) {
          setPlanLoading(false);
        }
      }
    };

    fetchSubscriptionPlan();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!isProPlan || isSubscriptionExpired) return;

    const audio = new Audio('/Notification.aac');
    audio.preload = 'auto';
    notificationAudioRef.current = audio;

    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass && !fallbackAudioContextRef.current) {
      fallbackAudioContextRef.current = new AudioContextClass();
    }

    const unlockAudio = async () => {
      try {
        if (fallbackAudioContextRef.current?.state === 'suspended') {
          await fallbackAudioContextRef.current.resume();
        }
        audioUnlockedRef.current = true;
      } catch (err) {
        console.log('Audio unlock blocked (will retry on next gesture):', err);
      }
    };

    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('keydown', unlockAudio);

    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
      notificationAudioRef.current = null;
      if (fallbackAudioContextRef.current) {
        fallbackAudioContextRef.current.close().catch(() => {});
        fallbackAudioContextRef.current = null;
      }
      audioUnlockedRef.current = false;
    };
  }, [isProPlan, isSubscriptionExpired]);

  // Safety-net fallback: periodic refresh in case socket event was missed
  useEffect(() => {
    if (!isProPlan || isSubscriptionExpired) return;

    const interval = setInterval(() => {
      refreshDashboardData();
    }, 15000);

    return () => clearInterval(interval);
  }, [isProPlan, isSubscriptionExpired]);

  // Refresh dashboard data (used as fallback after actions)
  const refreshDashboardData = async () => {
    try {
      console.log('🔄 Refreshing dashboard data (fallback)...');
      const data = await DashboardService.getDashboardData();
      
      const unique = [];
      const seen = new Set();
      for (const table of data.tables || []) {
        const key = table.tableId ?? table.tableNumber;
        if (seen.has(key)) continue;
        seen.add(key);
        unique.push(table);
      }
      setTables(unique);
      console.log('✅ Dashboard refreshed');
    } catch (err) {
      const status = err?.response?.status;
      const message = extractApiErrorMessage(err);

      if (status === 403) {
        const lower = String(message).toLowerCase();
        if (lower.includes('expired') || lower.includes('subscription')) {
          setIsSubscriptionExpired(true);
          setSelectedTable(null);
          setTables([]);
        }
      }
      console.error('Error refreshing dashboard:', err);
      setError(message);
    }
  };

  // After an action, set up a fallback timer to refresh if socket doesn't update
  const scheduleRefreshFallback = () => {
    if (refreshTimeoutRef.current) {
      clearTimeout(refreshTimeoutRef.current);
    }
    console.log('⏱️ Scheduled refresh fallback for 2 seconds...');
    refreshTimeoutRef.current = setTimeout(() => {
      console.log('⚠️ No socket update received, refreshing dashboard...');
      refreshDashboardData();
    }, 2000);
  };

  // Cancel the fallback refresh if socket updates the table
  const cancelRefreshFallback = () => {
    if (refreshTimeoutRef.current) {
      console.log('✅ Socket updated table, canceling fallback refresh');
      clearTimeout(refreshTimeoutRef.current);
      refreshTimeoutRef.current = null;
    }
  };

  // Initialize dashboard + socket once
  useEffect(() => {
    if (planLoading) return;

    if (!isProPlan || isSubscriptionExpired) {
      setLoading(false);
      return;
    }

    let mounted = true;
    let cleanup = () => {};

    const initialize = async () => {
      try {
        setLoading(true);
        const data = await DashboardService.getDashboardData();
        if (!mounted) return;

        restaurantIdRef.current = data.restaurantId;

        const unique = [];
        const seen = new Set();
        for (const table of data.tables || []) {
          const key = table.tableId ?? table.tableNumber;
          if (seen.has(key)) continue;
          seen.add(key);
          unique.push(table);
        }
        setTables(unique);
        setError(null);

        const fn = await setupSocketConnection(data.restaurantId);
        cleanup = fn || (() => {});
      } catch (err) {
        const status = err?.response?.status;
        const message = extractApiErrorMessage(err);

        if (status === 403) {
          const lower = String(message).toLowerCase();
          if (lower.includes('expired') || lower.includes('subscription')) {
            setIsSubscriptionExpired(true);
            setSelectedTable(null);
            setTables([]);
          }
        }
        console.error('Error initializing dashboard:', err);
        setError(message);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    initialize();

    return () => {
      mounted = false;
      cleanup();
    };
  }, [planLoading, isProPlan, isSubscriptionExpired]);

  useEffect(() => {
    if (isSubscriptionExpired) {
      setSelectedTable(null);
    }
  }, [isSubscriptionExpired]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const data = await DashboardService.getDashboardData();
      restaurantIdRef.current = data.restaurantId;
      const unique = [];
      const seen = new Set();
      for (const table of data.tables || []) {
        const key = table.tableId ?? table.tableNumber;
        if (seen.has(key)) continue;
        seen.add(key);
        unique.push(table);
      }
      setTables(unique);
      setError(null);
    } catch (err) {
      const status = err?.response?.status;
      const message = extractApiErrorMessage(err);

      if (status === 403) {
        const lower = String(message).toLowerCase();
        if (lower.includes('expired') || lower.includes('subscription')) {
          setIsSubscriptionExpired(true);
          setSelectedTable(null);
          setTables([]);
        }
      }
      console.error('Error fetching dashboard:', err);
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const setupSocketConnection = async (restaurantIdParam) => {
    try {
      // Get restaurant ID from token or user data
      const token = localStorage.getItem('accessToken');
      if (!token) {
        navigate('/login');
        return;
      }

      const restaurantId = restaurantIdParam || restaurantIdRef.current;
      if (!restaurantId) {
        console.error('Missing restaurantId for dashboard socket join');
        return () => {};
      }

      restaurantIdRef.current = restaurantId;

      // Connect to Socket.io
      socketRef.current = await socketService.connect();

      const onConnect = () => {
        if (!restaurantIdRef.current) return;
        socketRef.current.emit('join_dashboard', { restaurantId: restaurantIdRef.current });
        console.log('✅ Re-joined dashboard room:', restaurantIdRef.current);

        // Recover any missed events during disconnect window
        refreshDashboardData();
      };

      const onNewOrder = (data) => {
        console.log('🔔 New order received:', data);
        console.log('   Current queue length before:', orderPopupQueue.length);
        console.log('   Order ID:', data.order?.order_id || data.order?.id);
        console.log('   Order status:', data.order?.status);
        handleNewOrder(data.order);
      };

      const onOrderStatusUpdate = (data) => {
        console.log('📊 Order status updated from socket:', data);
        console.log('   Current tables before update:', tables.map(t => `T${t.tableNumber}(${t.color})`).join(', '));
        updateTableFromOrder(data.order);

        const selected = selectedTableRef.current;
        if (
          sidebarOpenRef.current &&
          selected &&
          Number(selected.tableNumber) === Number(data?.order?.table_number || data?.order?.tableNumber)
        ) {
          console.log('🔄 Sidebar refresh tick (order status update)');
          setSidebarRefreshTick((v) => v + 1);
        }
        console.log('   Tables updated via socket');
      };

      const onSessionStatusUpdate = (data) => {
        console.log('🔄 Session status updated:', data);
        updateTableFromSession(data.session);
      };

      socketRef.current.removeAllListeners('connect');
      socketRef.current.removeAllListeners('new_order');
      socketRef.current.removeAllListeners('order_status_update');
      socketRef.current.removeAllListeners('session_status_update');

      // Join dashboard room
      socketRef.current.emit('join_dashboard', { restaurantId });
      console.log('✅ Connected to dashboard room:', restaurantId);

      socketRef.current.on('connect', onConnect);
      socketRef.current.on('new_order', onNewOrder);
      socketRef.current.on('order_status_update', onOrderStatusUpdate);
      socketRef.current.on('session_status_update', onSessionStatusUpdate);

      return () => {
        if (!socketRef.current) return;
        if (restaurantIdRef.current) {
          socketRef.current.emit('leave_dashboard', { restaurantId: restaurantIdRef.current });
        }
        socketRef.current.off('connect', onConnect);
        socketRef.current.off('new_order', onNewOrder);
        socketRef.current.off('order_status_update', onOrderStatusUpdate);
        socketRef.current.off('session_status_update', onSessionStatusUpdate);
      };
    } catch (err) {
      console.error('Error setting up socket:', err);
      return () => {};
    }
  };

  const handleNewOrder = (order) => {
    console.log('📥 handleNewOrder called with:', order);
    
    const normalizedItems = Array.isArray(order.items)
      ? order.items.map((item) => {
          const halfQuantity = Number(item.halfQuantity ?? item.half_quantity ?? 0);
          const fullQuantity = Number(item.fullQuantity ?? item.full_quantity ?? 0);
          const quantity = Number(item.quantity ?? (halfQuantity + fullQuantity));
          return {
            itemId: item.itemId ?? item.item_id,
            name: item.name ?? item.item_name ?? 'Item',
            quantity,
            price: Number(item.price ?? 0),
            halfQuantity,
            fullQuantity
          };
        })
      : [];

    const normalizedOrder = {
      orderId: order.orderId || order.order_id || order.id,
      sessionId: order.sessionId || order.session_id,
      tableNumber: order.tableNumber || order.table_number,
      status: order.status,
      orderCreatedAt: order.orderCreatedAt || order.created_at || new Date().toISOString(),
      itemCount: order.itemCount ?? order.item_count ?? normalizedItems.reduce((sum, item) => sum + Number(item.quantity || 0), 0),
      orderTotal: order.orderTotal ?? order.order_total ?? order.total_amount ?? 0,
      items: normalizedItems
    };

    console.log('✅ Normalized order:', normalizedOrder);

    // Check if this order status is "placed" (new order decision needed)
    if (normalizedOrder.status === 'placed') {
      console.log('🚨 Adding popup to queue for placed order, orderId:', normalizedOrder.orderId);
      const alreadyQueued = orderPopupQueueRef.current.some((p) => p.orderId === normalizedOrder.orderId);

      // Add to queue instead of replacing
      setOrderPopupQueue(prev => {
        console.log('   Previous queue:', prev);
        // Check if this order is already in queue
        if (prev.some(p => p.orderId === normalizedOrder.orderId)) {
          console.log('   Order already in queue, skipping');
          return prev;
        }
        const newQueue = [...prev, normalizedOrder];
        console.log('   New queue:', newQueue);
        return newQueue;
      });

      // Play sound only when this order was not already queued
      if (!alreadyQueued) {
        playNotificationSound();
      }
    } else {
      // If order is no longer 'placed' (accepted/declined/decided), remove from queue
      console.log('ℹ️ Order not placed, removing from queue if exists');
      setOrderPopupQueue(prev => 
        prev.filter(p => p.orderId !== normalizedOrder.orderId)
      );
    }
    
    // Update the table in grid
    updateTableFromOrder(normalizedOrder);

    const selected = selectedTableRef.current;
    if (
      sidebarOpenRef.current &&
      selected &&
      Number(selected.tableNumber) === Number(normalizedOrder.tableNumber)
    ) {
      console.log('🔄 Sidebar refresh tick (new batch arrived)');
      setSidebarRefreshTick((v) => v + 1);
    }
  };

  const updateTableFromOrder = (order) => {
    console.log('📦 updateTableFromOrder called with:', order);
    const tableNumber = Number(order.table_number || order.tableNumber);
    const nextOrderStatus = order.status;
    const nextOrderId = order.order_id || order.orderId || order.id;
    const nextSessionId = order.session_id || order.sessionId;
    const nextCreatedAt = order.created_at || order.orderCreatedAt;
    const nextItemCount = order.itemCount ?? order.item_count;
    const nextOrderTotal = order.orderTotal ?? order.order_total ?? order.total_amount;

    console.log(`   Parsed: Table=${tableNumber}, Status=${nextOrderStatus}, OrderID=${nextOrderId}`);
    console.log(`   ItemCount=${nextItemCount}, Total=${nextOrderTotal}`);

    // Cancel refresh fallback since socket delivered the update
    cancelRefreshFallback();

    setTables(prevTables => {
      console.log('   Current tables in state:', prevTables.map(t => `T${t.tableNumber}(S:${t.sessionStatus},C:${t.color})`).join(', '));
      
      // Create completely new array to force React to detect change
      const updated = prevTables.map(table => {
        if (Number(table.tableNumber) === tableNumber) {
          const nextSessionStatus = (
            table.sessionStatus === 'active' && nextOrderStatus && nextOrderStatus !== 'cancelled' && nextOrderStatus !== 'paid'
          )
            ? 'orderPlaced'
            : table.sessionStatus;
          
          const newColor = getTableColor(nextSessionStatus, nextOrderStatus);
          console.log(`   ✅ TABLE MATCH T${tableNumber}: Session ${table.sessionStatus}→${nextSessionStatus}, Status ${table.orderStatus}→${nextOrderStatus}, Color ${table.color}→${newColor}`);
          
          // Return completely new object
          return {
            tableId: table.tableId,
            tableNumber: table.tableNumber,
            tableCode: table.tableCode,
            orderId: nextOrderId,
            orderStatus: nextOrderStatus,
            orderCreatedAt: nextCreatedAt,
            itemCount: nextItemCount ?? table.itemCount,
            orderTotal: nextOrderTotal ?? table.orderTotal,
            sessionStatus: nextSessionStatus,
            sessionId: nextSessionId ?? table.sessionId,
            color: newColor
          };
        }
        // Return new object even for unchanged tables
        return { ...table };
      });
      
      console.log('   Updated tables in state:', updated.map(t => `T${t.tableNumber}(S:${t.sessionStatus},C:${t.color})`).join(', '));
      return updated;
    });
  };

  const updateTableFromSession = (session) => {
    console.log('🔄 Updating table from session:', session);
    const incomingTableNumber = Number(session.table_number || session.tableNumber);
    const nextSessionStatusRaw = session.status;

    // Cancel refresh fallback since socket delivered the update
    cancelRefreshFallback();

    setTables(prevTables =>
      prevTables.map(table => {
        if (Number(table.tableNumber) === incomingTableNumber) {
          const nextSessionStatus = nextSessionStatusRaw;

          // Table is available only when session is closed/expired
          const isAvailableSession = ['closed', 'expired'].includes(nextSessionStatus);

          // Preserve order status for color calculation unless session is available
          const nextOrderStatus = isAvailableSession ? null : table.orderStatus;
          
          const newColor = getTableColor(nextSessionStatus, nextOrderStatus);
          console.log(`   Table ${incomingTableNumber}: Session ${table.sessionStatus} → ${nextSessionStatus}, Color: ${table.color} → ${newColor}`);

          return {
            ...table,
            sessionStatus: nextSessionStatus,
            orderId: isAvailableSession ? null : table.orderId,
            orderStatus: nextOrderStatus,
            orderCreatedAt: isAvailableSession ? null : table.orderCreatedAt,
            itemCount: isAvailableSession ? 0 : table.itemCount,
            orderTotal: isAvailableSession ? 0 : table.orderTotal,
            color: newColor
          };
        }
        return table;
      })
    );
  };

  const getTableColor = (sessionStatus, orderStatus) => {
    console.log(`🎨 getTableColor(session="${sessionStatus}", order="${orderStatus}")`);

    // active session: viewing menu if no order
    if (sessionStatus === 'active' && !orderStatus) {
      console.log(`   → orange (active, viewing menu)`);
      return 'orange';
    }

    // active/orderPlaced session with order status
    if ((sessionStatus === 'active' || sessionStatus === 'orderPlaced') && orderStatus) {
      if (orderStatus === 'placed') {
        console.log(`   → red (${sessionStatus} + placed)`);
        return 'red';
      }
      if (orderStatus === 'accepted') {
        console.log(`   → blue (${sessionStatus} + accepted)`);
        return 'blue';
      }
      if (orderStatus === 'preparing') {
        console.log(`   → yellow (${sessionStatus} + preparing)`);
        return 'yellow';
      }
      if (orderStatus === 'prepared' || orderStatus === 'ready' || orderStatus === 'served') {
        console.log(`   → green (${sessionStatus} + ready/served)`);
        return 'green';
      }
      if (orderStatus === 'paid' || orderStatus === 'cancelled') {
        console.log(`   → white (${sessionStatus} + paid/cancelled)`);
        return 'white';
      }
    }

    // closed/expired/null => available
    console.log(`   → white (closed/expired/default)`);
    return 'white';
  };

  const playNotificationSound = async () => {
    const playFallbackTone = async () => {
      try {
        let ctx = fallbackAudioContextRef.current;
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;

        if (!ctx && AudioContextClass) {
          ctx = new AudioContextClass();
          fallbackAudioContextRef.current = ctx;
        }

        if (!ctx) return;

        if (ctx.state === 'suspended') {
          await ctx.resume();
        }

        // If still not running, browser is blocking autoplay (no gesture yet)
        if (ctx.state !== 'running' && !audioUnlockedRef.current) {
          console.log('Fallback tone blocked: audio context not unlocked yet');
          return;
        }

        const oscillator = ctx.createOscillator();
        const gainNode = ctx.createGain();

        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(880, ctx.currentTime);

        gainNode.gain.setValueAtTime(0.0001, ctx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.02);
        gainNode.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.25);

        oscillator.connect(gainNode);
        gainNode.connect(ctx.destination);
        oscillator.start();
        oscillator.stop(ctx.currentTime + 0.25);
      } catch (fallbackErr) {
        console.log('Fallback tone failed:', fallbackErr);
      }
    };

    try {
      if (!notificationAudioRef.current) {
        await playFallbackTone();
        return;
      }

      notificationAudioRef.current.currentTime = 0;
      await notificationAudioRef.current.play();
    } catch (err) {
      console.log('Could not play notification.aac, using fallback tone:', err);
      await playFallbackTone();
    }
  };

  const handleTableClick = (table) => {
    setSelectedTable(table);
    if (isMobileView) {
      setSidebarOpen(true);
    }

    // If it's a red table (pending), show popup by adding to queue if not already there
    if (table.color === 'red' && table.orderId) {
      const order = {
        orderId: table.orderId,
        tableNumber: table.tableNumber,
        orderCreatedAt: table.orderCreatedAt,
        itemCount: table.itemCount,
        orderTotal: table.orderTotal
      };
      setOrderPopupQueue(prev => {
        if (prev.some(p => p.orderId === order.orderId)) {
          return prev;
        }
        return [...prev, order];
      });
    }
  };

  const handleKitchenStatusUpdate = async (orderId, status) => {
    try {
      await DashboardService.updateKitchenStatus(orderId, status);
      fetchDashboardData();
    } catch (err) {
      console.error('Error updating kitchen status:', err);
      setError('Failed to update kitchen status');
    }
  };

  const handleOpenManualBilling = () => {
    setSelectedTable(null);
    setSidebarRefreshTick((v) => v + 1);
    if (isMobileView) {
      setSidebarOpen(true);
    }
  };

  const hasPendingOrders = tables.some((table) => {
    const status = String(table?.orderStatus || '').toLowerCase();
    const color = String(table?.color || '').toLowerCase();
    return status === 'placed' || color === 'red';
  });

  const subscriptionExpiryTs = getExpiryTimestamp(subscriptionEndDate);
  const remainingMs = subscriptionExpiryTs ? (subscriptionExpiryTs - timerNow) : null;
  const showSubscriptionTimer = Boolean(
    subscriptionExpiryTs &&
    remainingMs > 0 &&
    remainingMs <= FIVE_DAYS_MS &&
    !isSubscriptionExpired
  );

  useEffect(() => {
    if (!showSubscriptionTimer) return;

    const timerId = setInterval(() => {
      setTimerNow(Date.now());
    }, 1000);

    return () => clearInterval(timerId);
  }, [showSubscriptionTimer]);

  if (planLoading || loading) {
    return <div className="dashboard-loading">Loading dashboard...</div>;
  }

  if (!isProPlan) {
    return (
      <>
        <section id='home-Area'>
          <Navbar />
          <div id="welcome-page">
            <h1>WELCOME</h1>
            <h2>To QResto..</h2>
            <p>Start converting your paper menu into a sleek digital experience.</p>

            {showSubscriptionTimer && (
              <div className="subscription-timer-banner" role="status" aria-live="polite">
                Subscription ends in {formatRemainingTime(remainingMs)}
              </div>
            )}

            {isSubscriptionExpired && (
              <div className="subscription-expired-panel" role="status" aria-live="polite" style={{ marginTop: '1rem' }}>
                Your subscription has been expired.
              </div>
            )}

            {isMobileView && (
              <div className="dashboard-actions-row" style={{ justifyContent: 'center', marginTop: '1.5rem' }}>
                <button
                  className="dashboard-manual-bill-btn"
                  onClick={() => setBaseSidebarOpen(true)}
                  type="button"
                >
                  Counter Billing
                </button>
              </div>
            )}
          </div>

          {subscriptionEndDate && <SubscriptionNotification subscriptionEndDate={subscriptionEndDate} />}
        </section>

        {(!isMobileView || baseSidebarOpen) && (
          <BillSidebar
            isMobileView={isMobileView}
            onMobileClose={() => setBaseSidebarOpen(false)}
            hideManualSearch={isSubscriptionExpired}
            table={null}
            refreshKey={sidebarRefreshTick}
            order={null}
            onStatusChange={() => {
              setSidebarRefreshTick((v) => v + 1);
            }}
          />
        )}
      </>
    );
  }

  return (
    <>
    <Navbar />
    <div className="dashboard-container">
      <header className="dashboard-header">
        <h1>🍽️ Dashboard </h1>
        <div className="dashboard-actions-row">
          <button
            className="dashboard-manual-bill-btn"
            onClick={handleOpenManualBilling}
            type="button"
          >
            Counter Billing
          </button>
        </div>
      </header>

      {showSubscriptionTimer && (
        <div className="subscription-timer-banner" role="status" aria-live="polite">
          Subscription ends in {formatRemainingTime(remainingMs)}
        </div>
      )}

      {hasPendingOrders && !isSubscriptionExpired && (
        <div className="pending-orders-banner" role="status" aria-live="polite">
          ⚠️ Some table&apos;s order is not accepted yet.
        </div>
      )}


      {error && (
        <div className="error-banner">
          {error}
          <button onClick={() => setError(null)}>×</button>
        </div>
      )}

      <div className="dashboard-content">
        {isSubscriptionExpired ? (
          <div className="subscription-expired-panel" role="status" aria-live="polite">
            Your subscription has been expired.
          </div>
        ) : (
          <div className="tables-grid">
            {tables.map(table => (
              <TableBox
                key={table.tableId ?? table.tableNumber}
                table={table}
                onClick={() => handleTableClick(table)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Kitchen Status Control Panel (for testing) */}
      {/* {selectedTable?.orderId && (
        <div className="kitchen-panel">
          <span>Kitchen Status:</span>
          <button onClick={() => handleKitchenStatusUpdate(selectedTable.orderId, 'preparing')}>
            🍳 Preparing
          </button>
          <button onClick={() => handleKitchenStatusUpdate(selectedTable.orderId, 'ready')}>
            ✓ Ready
          </button>
        </div>
      )} */}

      {/* Order Popup */}
      {orderPopupQueue.length > 0 && (
        <OrderPopup
          order={orderPopupQueue[0]}
          onClose={() => {
            // Only remove from queue when closing (either by X button or after action)
            console.log('🔴 Closing popup, removing from queue');
            setOrderPopupQueue(prev => prev.slice(1));
          }}
          onAction={(action) => {
            console.log(`🎯 Popup action: ${action} for table ${orderPopupQueue[0].tableNumber}`);
            // Schedule fallback refresh if socket doesn't update in time
            scheduleRefreshFallback();
            // Let socket update handle table state - don't close immediately
            // The onClose callback will handle removing from queue
          }}
        />
      )}

      {/* Bill Sidebar */}
      {(!isMobileView || sidebarOpen) && (
        <BillSidebar
          isMobileView={isMobileView}
          onMobileClose={() => setSidebarOpen(false)}
          hideManualSearch={isSubscriptionExpired}
          table={selectedTable}
          refreshKey={sidebarRefreshTick}
          order={selectedTable ? {
            orderId: selectedTable.orderId,
            sessionId: selectedTable.sessionId,
            tableNumber: selectedTable.tableNumber,
            orderStatus: selectedTable.orderStatus
          } : null}
          onStatusChange={() => {
            fetchDashboardData();
          }}
        />
      )}
    </div>
    </>
  );
};

export default Dashboard;
