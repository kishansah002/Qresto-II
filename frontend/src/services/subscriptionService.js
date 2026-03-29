import api from './api';

class SubscriptionService {
  static async getCurrentPlan() {
    const response = await api.get('/api/subscription/plan');
    return response.data;
  }

  static async createOrder(payload) {
    const response = await api.post('/api/subscription/create-order', payload);
    return response.data;
  }

  static async verifyPayment(payload) {
    const response = await api.post('/api/subscription/verify-payment', payload);
    return response.data;
  }
}

export default SubscriptionService;
