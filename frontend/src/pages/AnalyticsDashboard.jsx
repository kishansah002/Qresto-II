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
              <OrdersPerDayChart points={ordersPerDay} />
              <TopItemsList items={topItems} />
            </div>
          </>
        )}
      </main>
    </div>
  );
};

export default AnalyticsDashboard;
