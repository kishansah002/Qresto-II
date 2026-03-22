import React, { useEffect, useMemo, useState } from 'react';
import Navbar from '../components/Navbar';
import AnalyticsService from '../services/analyticsService';
import AnalyticsFilterBar from '../components/analytics/AnalyticsFilterBar';
import AnalyticsSummaryCards from '../components/analytics/AnalyticsSummaryCards';
import OrdersPerDayChart from '../components/analytics/OrdersPerDayChart';
import TopItemsList from '../components/analytics/TopItemsList';
import '../css/analyticsDashboard.css';

const AnalyticsDashboard = () => {
  const [filter, setFilter] = useState('today');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [summary, setSummary] = useState({
    totalRevenue: 0,
    totalOrders: 0,
    avgOrderValue: 0
  });
  const [ordersPerDay, setOrdersPerDay] = useState([]);
  const [topItems, setTopItems] = useState([]);
  const [selectedDate, setSelectedDate] = useState('');
  const [dateItems, setDateItems] = useState([]);
  const [dateItemsTotalQty, setDateItemsTotalQty] = useState(0);
  const [dateItemsLoading, setDateItemsLoading] = useState(false);
  const [dateItemsError, setDateItemsError] = useState('');

  const canRequestCustom = useMemo(
    () => filter !== 'custom' || (fromDate && toDate),
    [filter, fromDate, toDate]
  );

  useEffect(() => {
    if (!canRequestCustom) {
      setLoading(false);
      return;
    }

    const loadAnalytics = async () => {
      setLoading(true);
      setError('');

      try {
        const payload = {
          filter,
          from: fromDate,
          to: toDate
        };

        const [summaryData, ordersData, topItemsData] = await Promise.all([
          AnalyticsService.getSummary(payload),
          AnalyticsService.getOrdersPerDay(payload),
          AnalyticsService.getTopItems(payload)
        ]);

        setSummary({
          totalRevenue: Number(summaryData.totalRevenue || 0),
          totalOrders: Number(summaryData.totalOrders || 0),
          avgOrderValue: Number(summaryData.avgOrderValue || 0)
        });
        setOrdersPerDay(Array.isArray(ordersData.points) ? ordersData.points : []);
        setTopItems(Array.isArray(topItemsData.items) ? topItemsData.items : []);
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load analytics data');
        setSummary({ totalRevenue: 0, totalOrders: 0, avgOrderValue: 0 });
        setOrdersPerDay([]);
        setTopItems([]);
      } finally {
        setLoading(false);
      }
    };

    loadAnalytics();
  }, [filter, fromDate, toDate, canRequestCustom]);

  const handleDatePointClick = async (date) => {
    if (!date) return;

    const normalizedDate = String(date).slice(0, 10);

    setSelectedDate(normalizedDate);
    setDateItems([]);
    setDateItemsTotalQty(0);
    setDateItemsError('');
    setDateItemsLoading(true);

    try {
      const data = await AnalyticsService.getItemsByDate(normalizedDate);
      setDateItems(Array.isArray(data.items) ? data.items : []);
      setDateItemsTotalQty(Number(data.totalQuantity || 0));
    } catch (err) {
      setDateItemsError(err.response?.data?.message || 'Failed to load items for selected date');
    } finally {
      setDateItemsLoading(false);
    }
  };

  const closeDateItemsModal = () => {
    setSelectedDate('');
    setDateItems([]);
    setDateItemsTotalQty(0);
    setDateItemsError('');
    setDateItemsLoading(false);
  };

  return (
    <div className="analytics-page-container">
      <Navbar />

      <main className="analytics-main-content">
        <div className="analytics-header-block">
          <h1>Analytics Dashboard</h1>
          <p>Revenue, orders, and top-performing items for your restaurant.</p>
        </div>

        <AnalyticsFilterBar
          filter={filter}
          from={fromDate}
          to={toDate}
          onFilterChange={(value) => setFilter(value)}
          onFromChange={setFromDate}
          onToChange={setToDate}
        />

        {filter === 'custom' && !canRequestCustom && (
          <div className="analytics-info-banner">
            Select both From and To dates to load custom analytics.
          </div>
        )}

        {error && <div className="analytics-error-banner">{error}</div>}

        {loading ? (
          <div className="analytics-loading">Loading analytics...</div>
        ) : (
          <>
            <AnalyticsSummaryCards
              totalRevenue={summary.totalRevenue}
              totalOrders={summary.totalOrders}
              avgOrderValue={summary.avgOrderValue}
            />

            <div className="analytics-content-grid">
              <OrdersPerDayChart points={ordersPerDay} onPointClick={handleDatePointClick} />
              <TopItemsList items={topItems} />
            </div>
          </>
        )}
      </main>

      {selectedDate && (
        <div className="analytics-modal-overlay" onClick={closeDateItemsModal}>
          <div className="analytics-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="analytics-modal-header">
              <h3>Items Ordered • {new Date(selectedDate).toLocaleDateString('en-IN')}</h3>
              <button type="button" onClick={closeDateItemsModal}>×</button>
            </div>

            {dateItemsLoading ? (
              <p className="analytics-modal-loading">Loading items...</p>
            ) : dateItemsError ? (
              <p className="analytics-modal-error">{dateItemsError}</p>
            ) : dateItems.length === 0 ? (
              <p className="analytics-modal-empty">No items ordered on this date.</p>
            ) : (
              <>
                <p className="analytics-modal-total">Total Qty: <strong>{dateItemsTotalQty}</strong></p>
                <ul className="analytics-modal-list">
                  {dateItems.map((item, index) => (
                    <li key={`${item.itemId}-${item.itemName}-${index}`}>
                    <span>{item.itemName}</span>
                    <strong>{item.totalQuantity}</strong>
                  </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AnalyticsDashboard;
