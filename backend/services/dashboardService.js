/**
 * Dashboard Service
 * Handles API calls for dashboard operations
 */

import axios from 'axios';

const API_BASE = import.meta.env.VITE_BACKEND_URL;

class DashboardService {
  /**
   * Get dashboard data - all tables with current status
   */
  static async getDashboardData() {
    try {
      const response = await axios.get(`${API_BASE}/api/dashboard/dashboard`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`
        }
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
      throw error;
    }
  }

  /**
   * Get detailed order information
   */
  static async getOrderDetails(orderId) {
    try {
      const response = await axios.get(`${API_BASE}/api/dashboard/order/${orderId}`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`
        }
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching order details:', error);
      throw error;
    }
  }

  /**
   * Update order status (accept, decline, cancel)
   */
  static async updateOrderStatus(orderId, action) {
    try {
      const response = await axios.post(
        `${API_BASE}/api/dashboard/order/${orderId}/status`,
        { action },
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem('token')}`
          }
        }
      );
      return response.data;
    } catch (error) {
      console.error('Error updating order status:', error);
      throw error;
    }
  }

  /**
   * Close table session (after bill sent)
   */
  static async closeTableSession(sessionId) {
    try {
      const response = await axios.post(
        `${API_BASE}/api/dashboard/session/${sessionId}/close`,
        {},
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem('token')}`
          }
        }
      );
      return response.data;
    } catch (error) {
      console.error('Error closing table session:', error);
      throw error;
    }
  }

  /**
   * Simulate kitchen status update (for testing)
   */
  static async updateKitchenStatus(orderId, status) {
    try {
      const response = await axios.post(
        `${API_BASE}/api/dashboard/order/${orderId}/kitchen-status`,
        { status },
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem('token')}`
          }
        }
      );
      return response.data;
    } catch (error) {
      console.error('Error updating kitchen status:', error);
      throw error;
    }
  }
}

export default DashboardService;
