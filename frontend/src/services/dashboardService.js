import api from './api';

class DashboardService {
  static async getDashboardData() {
    const response = await api.get('/api/dashboard/dashboard');
    return response.data;
  }

  static async getOrderDetails(orderId) {
    const response = await api.get(`/api/dashboard/order/${orderId}`);
    return response.data;
  }

  static async getSessionOrders(sessionId) {
    const response = await api.get(`/api/dashboard/session/${sessionId}/orders`);
    return response.data;
  }

  static async updateOrderStatus(orderId, action) {
    const response = await api.post(`/api/dashboard/order/${orderId}/status`, { action });
    return response.data;
  }

  static async closeTableSession(sessionId) {
    const response = await api.post(`/api/dashboard/session/${sessionId}/close`, {});
    return response.data;
  }

  static async freeTableSession(sessionId) {
    const response = await api.post(`/api/dashboard/session/${sessionId}/free`, {});
    return response.data;
  }

  static async updateOrderItem(orderId, itemId, halfQuantity, fullQuantity) {
    const response = await api.post(`/api/dashboard/order/${orderId}/item`, {
      itemId,
      halfQuantity,
      fullQuantity
    });
    return response.data;
  }

  static async updateKitchenStatus(orderId, status) {
    const response = await api.post(`/api/dashboard/order/${orderId}/kitchen-status`, { status });
    return response.data;
  }
}

export default DashboardService;