import React from 'react';
import { Navigate } from 'react-router-dom';

const KitchenRoute = ({ children }) => {
  const kitchenUser = localStorage.getItem('kitchenUser');
  const token = localStorage.getItem('accessToken');

  if (kitchenUser && token) {
    return children;
  }

  return <Navigate to="/login" />;
};

export default KitchenRoute;
