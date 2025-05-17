import React, { useEffect } from 'react';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

function SubscriptionNotification({ subscriptionEndDate }) {
  useEffect(() => {
    console.log('SubscriptionNotification received subscriptionEndDate:', subscriptionEndDate);
    if (!subscriptionEndDate) return;

    const now = new Date();
    const endDate = new Date(subscriptionEndDate);
    const diffTime = endDate.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    console.log('Days until subscription expiration:', diffDays);

    if (diffDays === 2) {
      toast.info('Your subscription will expire in 2 days! Renew now to keep your Menu live.');
    } else if (diffDays === 1) {
      toast.info('Your subscription will expire in 1 day! Renew now to keep your Menu live.');
    } else if (diffDays <= 0) {
      toast.error('Your subscription has expired! Renew now to make your Menu live again.');
    }
  }, [subscriptionEndDate]);

  return <ToastContainer position="top-right" autoClose={5000} hideProgressBar={false} newestOnTop closeOnClick rtl={false} pauseOnFocusLoss draggable pauseOnHover />;
}

export default SubscriptionNotification;
