import axios from "axios";

// Correct way to access the environment variable
// const API_BASE_URL = 'http://localhost:4173';
const API_BASE_URL = 'http://77.37.47.232:4173/';

const getCategoriesPublic = (verificationToken) => {
  return axios.get(`${API_BASE_URL}/api/category/public/${verificationToken}`);
};

const getMenuItemsPublic = (verificationToken, categoryId) => {
  return axios.get(`${API_BASE_URL}/api/menu/public/${verificationToken}/${categoryId}`);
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

export default {
  getCategoriesPublic,
  getMenuItemsPublic,
  updateCategoryPositions,
  updateMenuPositions,
};
