import React from 'react';
import { Navigate } from 'react-router-dom';

const AuthenticatedRoute = ({ children }) => {
    const adminToken = localStorage.getItem('accessToken');
    const kitchenUser = localStorage.getItem('kitchenUser');

    // If admin is logged in, redirect to dashboard
    if (adminToken) {
        return <Navigate to="/" />;
    }

    // If kitchen user is logged in, redirect to kitchen dashboard
    if (kitchenUser) {
        return <Navigate to="/kitchen-dashboard" />;
    }

    // Neither admin nor kitchen logged in, show login page
    return children;
};

export default AuthenticatedRoute;

