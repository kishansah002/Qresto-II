import React from 'react';
import { Navigate } from 'react-router-dom';

const AuthenticatedRoute = ({ children }) => {
    const token = localStorage.getItem('accessToken');
    const adminUser = localStorage.getItem('user');
    const kitchenUser = localStorage.getItem('kitchenUser');

    if (token && kitchenUser) {
        return <Navigate to="/kitchen-dashboard" />;
    }

    if (token && adminUser) {
        return <Navigate to="/" />;
    }

    return children;
};

export default AuthenticatedRoute;

