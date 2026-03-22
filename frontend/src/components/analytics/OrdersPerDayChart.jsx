import React from 'react';
import {
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer
} from 'recharts';

const formatDateLabel = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short'
  });
};

const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2
});

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const point = payload[0]?.payload || {};

  return (
    <div
      style={{
        background: '#fff',
        border: '1px solid #fed7aa',
        borderRadius: '10px',
        padding: '10px 12px',
        boxShadow: '0 8px 20px rgba(255, 107, 53, 0.15)'
      }}
    >
      <p style={{ margin: 0, fontWeight: 700, color: '#1f2937' }}>{formatDateLabel(label)}</p>
      <p style={{ margin: '6px 0 0', color: '#374151' }}>
        Orders: <strong>{Number(point.totalOrders || 0)}</strong>
      </p>
      <p style={{ margin: '4px 0 0', color: '#374151' }}>
        Revenue: <strong>{currency.format(Number(point.totalRevenue || 0))}</strong>
      </p>
    </div>
  );
};

const OrdersPerDayChart = ({ points }) => {
  if (!points || points.length === 0) {
    return (
      <div className="analytics-empty-block">
        <h4>Orders Per Day</h4>
        <p>No order trend data available for this date range.</p>
      </div>
    );
  }

  return (
    <div className="analytics-chart-block">
      <h4>Orders Per Day</h4>
      <div className="analytics-chart-wrapper">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="date" tickFormatter={formatDateLabel} />
            <YAxis allowDecimals={false} />
            <Tooltip content={<CustomTooltip />} />
            <Line
              type="monotone"
              dataKey="totalOrders"
              stroke="#f97316"
              strokeWidth={3}
              dot={{ r: 4 }}
              activeDot={{ r: 6 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default OrdersPerDayChart;
