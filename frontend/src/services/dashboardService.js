import api from './api';

class DashboardService {
  static async getSubscriptionPlan() {
    const response = await api.get('/api/subscription/plan');
    return response.data;
  }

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

  static async getManualBillingCatalog() {
    const response = await api.get('/api/orders/manual/catalog');
    return response.data;
  }

  static async getManualBillingCart(sessionId) {
    const response = await api.get(`/api/orders/manual/cart/${sessionId}`);
    return response.data;
  }

  static async updateManualBillingCartItem(sessionId, itemId, priceType, action) {
    const response = await api.post('/api/orders/manual/cart/item', {
      session_id: sessionId,
      item_id: itemId,
      price_type: priceType,
      action
    });
    return response.data;
  }

  static async clearManualBillingCart(sessionId) {
    const response = await api.post('/api/orders/manual/cart/clear', {
      session_id: sessionId
    });
    return response.data;
  }

  static async createManualOrder(sessionId) {
    const response = await api.post('/api/orders/manual', {
      session_id: sessionId
    });
    return response.data;
  }

  static async completeManualOrder(orderId, sessionId) {
    const response = await api.post('/api/orders/complete', {
      order_id: orderId,
      session_id: sessionId
    });
    return response.data;
  }
}

export default DashboardService;