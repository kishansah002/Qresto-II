import api from "../services/api";

// Correct way to access the environment variable
const API_BASE_URL = import.meta.env.VITE_BACKEND_URL;
const axios = api;

const getCategoriesPublic = (email) => {
  return axios.get(`${API_BASE_URL}/api/category/public/${email}`);
};

const getMenuItemsPublic = (email, categoryId) => {
  return axios.get(`${API_BASE_URL}/api/menu/public/${email}/${categoryId}`);
};

// New API call to update category positions
const updateCategoryPositions = (email, positions, token) => {
  return axios.post(
    `${API_BASE_URL}/api/category/update-positions`,
    { email, positions },
    { headers: { Authorization: `Bearer ${token}` } }
  );
};

// New API call to update menu item positions
const updateMenuPositions = (positions, token) => {
  return axios.post(
    `${API_BASE_URL}/api/menu/update-positions`,
    { positions },
    { headers: { Authorization: `Bearer ${token}` } }
  );
};

// New API call to get user's theme
const getUserTheme = (token) => {
  return axios.get(`${API_BASE_URL}/api/user/theme`, {
    headers: { Authorization: `Bearer ${token}` },
  });
};

// New API call to get user's theme publicly by email
const getUserThemePublic = (email) => {
  return axios.get(`${API_BASE_URL}/api/user/theme/public/${email}`);
};

// New API call to update user's theme
const updateUserTheme = (themeId, token) => {
  return axios.post(
    `${API_BASE_URL}/api/user/theme`,
    { theme_id: themeId },
    { headers: { Authorization: `Bearer ${token}` } }
  );
};

// New API call to validate table
const validateTable = (restaurantId, tableCode) => {
  return axios.get(`${API_BASE_URL}/api/tables/validate/${restaurantId}/${tableCode}`);
};

// New API call to occupy table
const occupyTable = (restaurantId, tableCode) => {
  return axios.post(`${API_BASE_URL}/api/tables/occupy/${restaurantId}/${tableCode}`);
};

// New API call to validate session
const validateSession = (sessionId) => {
  return axios.get(`${API_BASE_URL}/api/session/${sessionId}`);
};

// New API call to validate access code (for viewers joining table)
const validateAccessCode = (tableId, accessCode) => {
  return axios.post(`${API_BASE_URL}/api/access/validate-code`, {
    table_id: tableId,
    access_code: accessCode
  });
};

// Cart operations (shared among all users in session)

// Add item to shared cart
const addToCart = (sessionId, menuId, quantity = 1, priceType = 'full') => {
  return axios.post(`${API_BASE_URL}/api/cart/add`, {
    session_id: sessionId,
    item_id: menuId,
    quantity,
    price_type: priceType
  });
};

// Remove item from cart
const removeFromCart = (sessionId, menuId, priceType = null) => {
  return axios.post(`${API_BASE_URL}/api/cart/remove`, {
    session_id: sessionId,
    item_id: menuId,
    price_type: priceType
  });
};

// Update item quantity
const updateCartQuantity = (sessionId, menuId, quantity, priceType = null) => {
  return axios.post(`${API_BASE_URL}/api/cart/update`, {
    session_id: sessionId,
    item_id: menuId,
    quantity,
    price_type: priceType
  });
};

// Get all cart items for session
const getCart = (sessionId) => {
  return axios.get(`${API_BASE_URL}/api/cart/${sessionId}`);
};

// Clear cart (controller only)
const clearCart = (sessionId, controllerToken) => {
  return axios.post(`${API_BASE_URL}/api/cart/clear`, {
    session_id: sessionId,
    controller_token: controllerToken
  });
};

// Place order (controller only) - backend reads items from shared cart
const placeOrder = (sessionId, controllerToken) => {
  return axios.post(`${API_BASE_URL}/api/orders/place`, {
    session_id: sessionId,
    controller_token: controllerToken
  });
};

// Complete order (controller only)
const completeOrder = (sessionId, controllerToken) => {
  return axios.post(`${API_BASE_URL}/api/orders/complete`, {
    session_id: sessionId,
    controller_token: controllerToken
  });
};

// Session heartbeat - keep session alive by updating last activity
const sendHeartbeat = (sessionId) => {
  return axios.post(`${API_BASE_URL}/api/session/${sessionId}/heartbeat`);
};

// Get session activity status and time remaining
const getActivityStatus = (sessionId) => {
  return axios.get(`${API_BASE_URL}/api/session/${sessionId}/activity`);
};

// Get orders for a session
const getOrders = (sessionId) => {
  return axios.get(`${API_BASE_URL}/api/orders/${sessionId}`);
};

export default {
  getCategoriesPublic,
  getMenuItemsPublic,
  updateCategoryPositions,
  updateMenuPositions,
  getUserTheme,
  getUserThemePublic,
  updateUserTheme,
  validateTable,
  occupyTable,
  validateSession,
  validateAccessCode,
  addToCart,
  removeFromCart,
  updateCartQuantity,
  getCart,
  clearCart,
  placeOrder,
  completeOrder,
  sendHeartbeat,
  getActivityStatus,
  getOrders,
};
