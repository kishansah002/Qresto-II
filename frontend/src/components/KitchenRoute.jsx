import React from 'react';
import { Navigate } from 'react-router-dom';

const KitchenRoute = ({ children }) => {
  const kitchenUser = localStorage.getItem('kitchenUser');
  const accessToken = localStorage.getItem('accessToken');

  // If kitchen user is logged in, show the component
  if (kitchenUser && !accessToken) {
    return children;
  }

  // If admin is logged in or neither is logged in, redirect to login
  return <Navigate to="/login" />;
};

export default KitchenRoute;
