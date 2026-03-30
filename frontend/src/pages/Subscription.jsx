import React, { useEffect, useMemo, useState } from 'react';
import Navbar from '../components/Navbar';
import PricingCard from '../components/PricingCard';
import SubscriptionService from '../services/subscriptionService';
import '../css/subscription.css';

const PLANS = [
  {
    name: 'base',
    title: 'Base Plan',
    subtitle: 'Perfect to get your menu online quickly',
    popular: false,
    pricing: {
      1: 199,
      3: 549,
      6: 1099,
      12: 999
    },
    features: [
      'QR Code Based Digital Menu',
      'Mobile-Friendly Menu Display',
      'Category-wise Menu Organization',
      'Basic Billing Support',
      'Instant Menu Updates',
      'Unlimited Menu Items',
      'Simple & Clean UI',
      'No App Required'
    ]
  },
  {
    name: 'mid',
    title: 'Mid Plan',
    subtitle: 'Built for growing restaurants with insights',
    popular: false,
    pricing: {
      1: 499,
      3: 1449,
      6: 2949,
      12: 4999
    },
    features: [
      'Everything in Base',
      'Sales Analytics Dashboard',
      'Item-wise Performance Tracking',
      'Revenue Insights',
      'Daily / Monthly Reports',
      'Customer Ordering Trends',
      'Smart Menu Optimization Insights'
    ]
  },
  {
    name: 'pro',
    title: 'Pro Plan',
    subtitle: 'Advanced automation for busy operations',
    popular: true,
    pricing: {
      1: 899,
      3: 2949,
      6: 5949,
      12: 9999
    },
    features: [
      'Everything in Mid',
      'Table-wise Ordering System',
      'Online Payment Integration',
      'Real-time Order Notifications',
      'Live Order Management Dashboard',
      'Table Management System',
      'Fast Checkout Experience',
      'Priority Support',
      'Advanced Controls & Customization'
    ]
  }
];

const PLAN_LABELS = {
  base: 'Base Plan',
  mid: 'Mid Plan',
  pro: 'Pro Plan'
};

const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

const getRestaurantId = () => {
  try {
    const userRaw = localStorage.getItem('user');
    if (!userRaw) return null;
    const user = JSON.parse(userRaw);
    return user?.restaurantId || null;
  } catch (error) {
    return null;
  }
};

const Subscription = () => {
  const [selectedDurations, setSelectedDurations] = useState({
    base: 1,
    mid: 1,
    pro: 1
  });
  const [currentPlanData, setCurrentPlanData] = useState(null);
  const [loadingCurrent, setLoadingCurrent] = useState(true);
  const [processingPlan, setProcessingPlan] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const restaurantId = useMemo(() => getRestaurantId(), []);

  const fetchPlan = async () => {
    setLoadingCurrent(true);
    try {
      const data = await SubscriptionService.getCurrentPlan();
      setCurrentPlanData(data);
      setError('');
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to load subscription details.');
    } finally {
      setLoadingCurrent(false);
    }
  };

  useEffect(() => {
    fetchPlan();
  }, []);

  const handleMonthChange = (planName, months) => {
    setSelectedDurations((prev) => ({
      ...prev,
      [planName]: months
    }));
  };

  const handlePurchase = async (planName, selectedMonths, totalPrice) => {
    setMessage('');
    setError('');

    if (!restaurantId) {
      setError('Restaurant ID not found. Please login again.');
      return;
    }

    const razorpayLoaded = await loadRazorpayScript();
    if (!razorpayLoaded) {
      setError('Failed to load Razorpay checkout. Please try again.');
      return;
    }

    setProcessingPlan(planName);

    try {
      const orderResponse = await SubscriptionService.createOrder({
        restaurant_id: restaurantId,
        plan: planName,
        duration_months: Number(selectedMonths)
      });

      const { order, razorpayKeyId } = orderResponse;

      const options = {
        key: razorpayKeyId,
        amount: order.amount,
        currency: order.currency,
        name: 'QResto Subscription',
        description: `${PLAN_LABELS[planName]} - ${selectedMonths} month${selectedMonths > 1 ? 's' : ''}`,
        order_id: order.id,
        handler: async function (response) {
          try {
            const verifyResponse = await SubscriptionService.verifyPayment({
              restaurant_id: restaurantId,
              plan: planName,
              duration_months: Number(selectedMonths),
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature
            });

            setMessage(`Payment verified. Subscription updated with action: ${verifyResponse?.data?.action || 'success'}.`);
            await fetchPlan();
          } catch (verifyError) {
            setError(verifyError?.response?.data?.message || 'Payment captured but verification failed. Please contact support.');
          } finally {
            setProcessingPlan('');
          }
        },
        prefill: {},
        notes: {
          restaurant_id: String(restaurantId),
          plan: planName,
          duration_months: String(selectedMonths),
          ui_total_rupees: String(totalPrice)
        },
        theme: {
          color: '#ff6b35'
        },
        modal: {
          ondismiss: () => {
            setProcessingPlan('');
          }
        }
      };

      const paymentObject = new window.Razorpay(options);
      paymentObject.open();
    } catch (createOrderError) {
      setProcessingPlan('');
      setError(createOrderError?.response?.data?.message || 'Unable to create payment order.');
    }
  };

  const normalizedStatus = String(currentPlanData?.status || '').toLowerCase();
  const statusClassName =
    normalizedStatus === 'active'
      ? 'status-active'
      : normalizedStatus === 'expired'
        ? 'status-expired'
        : '';

  return (
    <section className="subscription-page">
      <Navbar />
      <div className="subscription-container">
        <div className="subscription-hero">
          <h1>Simple, Transparent Pricing</h1>
          <p>Choose the best plan for your restaurant and scale with confidence.</p>
          <span className="subscription-save-pill">Save more with longer plans</span>
        </div>

        <div className="current-plan-strip">
          {loadingCurrent ? (
            <p>Loading current plan...</p>
          ) : (
            <>
              <div>
                <strong>Current Plan:</strong> {PLAN_LABELS[currentPlanData?.plan] || currentPlanData?.plan || 'N/A'}
              </div>
              <div>
                <strong>Status:</strong>{' '}
                <span className={statusClassName}>{currentPlanData?.status || 'N/A'}</span>
              </div>
              <div>
                <strong>Valid Till:</strong>{' '}
                {currentPlanData?.endDate ? new Date(currentPlanData.endDate).toLocaleString() : 'N/A'}
              </div>
            </>
          )}
        </div>

        <div className="pricing-grid">
          {PLANS.map((plan) => (
            <PricingCard
              key={plan.name}
              plan={plan}
              selectedMonths={selectedDurations[plan.name]}
              onMonthChange={handleMonthChange}
              onPurchase={handlePurchase}
              isProcessing={processingPlan === plan.name}
            />
          ))}
        </div>

        {(message || error) && (
          <div className="payment-feedback-wrap">
            {message && <p className="subscription-success">{message}</p>}
            {error && <p className="subscription-error">{error}</p>}
          </div>
        )}
      </div>
    </section>
  );
};

export default Subscription;
