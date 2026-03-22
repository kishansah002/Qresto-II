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
            <Tooltip
              formatter={(value) => [value, 'Orders']}
              labelFormatter={(label) => formatDateLabel(label)}
            />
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
