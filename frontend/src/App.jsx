import React from 'react';
import { Route, Routes } from 'react-router-dom';
import Home from './pages/Home';
import Signup from './pages/Signup';
import Login from './pages/Login';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import PrivateRoute from './components/PrivateRoute';
import AuthenticatedRoute from './components/AuthenticatedRoute';
import KitchenRoute from './components/KitchenRoute';
import UploadBanner from './pages/UploadBanner';
import EmailVerified from './pages/EmailVerified';
import UserName from './components/Username';
import Categories from './pages/AddCategory';
import AddMenu from './pages/AddMenu';
import Profile from './pages/Profile';
import NewMenuTheme from './pages/NewMenuTheme';
import Cart from './pages/Cart';
import Orders from './pages/Orders';
import Dashboard from './pages/Dashboard';
import GenerateQrWrapper from './pages/GenerateQrWrapper';
import Feedback from './pages/Feedback';
import CreateMenu from './pages/CreateMenu';
import SessionExpired from './pages/SessionExpired';
import KitchenDashboard from './pages/KitchenDashboard';
import KitchenAccess from './pages/KitchenAccess';
import AnalyticsDashboard from './pages/AnalyticsDashboard';
import Subscription from './pages/Subscription';
import SubscriptionFeatureGuard from './components/SubscriptionFeatureGuard';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

const App = () => {
  return (
    <>
      <Routes>
        <Route path="/" element={<PrivateRoute><Dashboard /></PrivateRoute>} />
        <Route
          path="/kitchen-access"
          element={
            <PrivateRoute>
              <SubscriptionFeatureGuard
                allowedPlans={['pro', 'pro_plus']}
                message="Upgrade to Pro plan to unlock this feature"
              >
                <KitchenAccess />
              </SubscriptionFeatureGuard>
            </PrivateRoute>
          }
        />
        <Route path="/kitchen-dashboard" element={<KitchenRoute><KitchenDashboard /></KitchenRoute>} />
        <Route path="/signup" element={<AuthenticatedRoute><Signup /></AuthenticatedRoute>} />
        <Route path="/login" element={<AuthenticatedRoute><Login /></AuthenticatedRoute>} />
        <Route path="/forgot-password" element={<AuthenticatedRoute><ForgotPassword /></AuthenticatedRoute>} />
        <Route path="/reset-password" element={<AuthenticatedRoute><ResetPassword /></AuthenticatedRoute>} />
        <Route path="/upload-banner" element={<PrivateRoute><UploadBanner /></PrivateRoute>} />
        <Route path="/email-verified" element={<AuthenticatedRoute><EmailVerified /></AuthenticatedRoute>} />
        <Route path="/user" element={<PrivateRoute><UserName /></PrivateRoute>} />
        <Route path="/add-categories" element={<PrivateRoute><Categories /></PrivateRoute>} />
        <Route path="/add-menu" element={<PrivateRoute><AddMenu /></PrivateRoute>} />
        <Route path="/profile" element={<PrivateRoute><Profile /></PrivateRoute>} />
        <Route path="/feedback" element={<PrivateRoute><Feedback /></PrivateRoute>} />
        <Route path="/generate-qr/:email" element={<PrivateRoute><GenerateQrWrapper /></PrivateRoute>} />
        <Route path="/menu/:email" element={<NewMenuTheme />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/orders" element={<Orders />} />
        <Route path="/create-menu" element={<PrivateRoute><CreateMenu /></PrivateRoute>} />
        <Route path="/subscription" element={<PrivateRoute><Subscription /></PrivateRoute>} />
        <Route
          path="/analytics"
          element={
            <PrivateRoute>
              <SubscriptionFeatureGuard
                allowedPlans={['mid', 'pro', 'pro_plus']}
                message="Upgrade to Mid or Pro plan to unlock this feature"
              >
                <AnalyticsDashboard />
              </SubscriptionFeatureGuard>
            </PrivateRoute>
          }
        />
        <Route path="/session-expired" element={<SessionExpired />} />
      </Routes>

      <ToastContainer />
    </>
  );
};

export default App;