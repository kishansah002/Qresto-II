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
};
