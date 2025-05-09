import axios from "axios";

const API_BASE_URL = "http://localhost:3000";

const getCategoriesPublic = (verificationToken) => {
  return axios.get(API_BASE_URL + "/api/category/public/" + verificationToken);
};

const getMenuItemsPublic = (verificationToken, categoryId) => {
  return axios.get(API_BASE_URL + "/api/menu/public/" + verificationToken + "/" + categoryId);
};

export default {
  getCategoriesPublic,
  getMenuItemsPublic,
};
