import api from './api';

const buildParams = ({ filter, from, to }) => {
  const params = { filter };

  if (filter === 'custom') {
    if (from) params.from = from;
    if (to) params.to = to;
  }

  return params;
};

class AnalyticsService {
  static async getSummary(filters) {
    const response = await api.get('/api/analytics/summary', {
      params: buildParams(filters)
    });
    return response.data;
  }

  static async getOrdersPerDay(filters) {
    const response = await api.get('/api/analytics/orders-per-day', {
      params: buildParams(filters)
    });
    return response.data;
  }

  static async getTopItems(filters) {
    const response = await api.get('/api/analytics/top-items', {
      params: buildParams(filters)
    });
    return response.data;
  }

  static async getItemsByDate(date) {
    const response = await api.get('/api/analytics/items-by-date', {
      params: { date }
    });
    return response.data;
  }
}

export default AnalyticsService;
