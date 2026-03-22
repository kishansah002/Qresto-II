import React from 'react';

const AnalyticsSummaryCards = ({ totalRevenue, totalOrders, avgOrderValue }) => {
  const currency = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2
  });

  return (
    <div className="analytics-cards-grid">
      <div className="analytics-card">
        <p className="analytics-card-title">Total Revenue</p>
        <h3>{currency.format(totalRevenue || 0)}</h3>
      </div>

      <div className="analytics-card">
        <p className="analytics-card-title">Total Orders</p>
        <h3>{Number(totalOrders || 0)}</h3>
      </div>

      <div className="analytics-card">
        <p className="analytics-card-title">Avg Order Value</p>
        <h3>{currency.format(avgOrderValue || 0)}</h3>
      </div>
    </div>
  );
};

export default AnalyticsSummaryCards;
