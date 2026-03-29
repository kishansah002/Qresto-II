import React, { useEffect, useMemo, useState } from 'react';
import Navbar from '../components/Navbar';
import SubscriptionService from '../services/subscriptionService';
import '../css/subscription.css';

const PLAN_OPTIONS = [
  { value: 'base', label: 'Base' },
  { value: 'mid', label: 'Mid' },
  { value: 'pro', label: 'Pro' },
  { value: 'pro_plus', label: 'Pro Plus' }
];

const DURATION_OPTIONS = [1, 3, 6, 12];

const PLAN_LABELS = {
  base: 'Base',
  mid: 'Mid',
  pro: 'Pro',
  pro_plus: 'Pro Plus'
};

const PAYMENT_METHODS = {
  1: '1 month',
  3: '3 months',
  6: '6 months',
  12: '12 months'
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
  const [selectedPlan, setSelectedPlan] = useState('mid');
  const [durationMonths, setDurationMonths] = useState(3);
  const [currentPlanData, setCurrentPlanData] = useState(null);
  const [loadingCurrent, setLoadingCurrent] = useState(true);
  const [processing, setProcessing] = useState(false);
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

  const handlePurchase = async () => {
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

    setProcessing(true);

    try {
      // Step 1: Create backend order with trusted amount from server pricing map
      const orderResponse = await SubscriptionService.createOrder({
        restaurant_id: restaurantId,
        plan: selectedPlan,
        duration_months: Number(durationMonths)
      });

      const { order, razorpayKeyId } = orderResponse;

      const options = {
        key: razorpayKeyId,
        amount: order.amount,
        currency: order.currency,
        name: 'QResto Subscription',
        description: `${PLAN_LABELS[selectedPlan]} - ${PAYMENT_METHODS[durationMonths]}`,
        order_id: order.id,
        handler: async function (response) {
          try {
            // Step 2: Verify payment signature and apply business logic on backend
            const verifyResponse = await SubscriptionService.verifyPayment({
              restaurant_id: restaurantId,
              plan: selectedPlan,
              duration_months: Number(durationMonths),
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature
            });

            setMessage(`Payment verified. Subscription updated with action: ${verifyResponse?.data?.action || 'success'}.`);
            await fetchPlan();
          } catch (verifyError) {
            setError(verifyError?.response?.data?.message || 'Payment captured but verification failed. Please contact support.');
          } finally {
            setProcessing(false);
          }
        },
        prefill: {},
        notes: {
          restaurant_id: String(restaurantId),
          plan: selectedPlan,
          duration_months: String(durationMonths)
        },
        theme: {
          color: '#ff6b35'
        },
        modal: {
          ondismiss: () => {
            setProcessing(false);
          }
        }
      };

      const paymentObject = new window.Razorpay(options);
      paymentObject.open();
    } catch (createOrderError) {
      setProcessing(false);
      setError(createOrderError?.response?.data?.message || 'Unable to create payment order.');
    }
  };

  return (
    <section className="subscription-page">
      <Navbar />
      <div className="subscription-container">
        <div className="subscription-header-card">
          <h1>Subscription Management</h1>
          <p>Renew, upgrade instantly, or schedule downgrade safely after expiry.</p>
        </div>

        <div className="subscription-grid">
          <div className="subscription-card">
            <h2>Current Subscription</h2>
            {loadingCurrent ? (
              <p>Loading current plan...</p>
            ) : (
              <>
                <p><strong>Plan:</strong> {PLAN_LABELS[currentPlanData?.plan] || currentPlanData?.plan || 'N/A'}</p>
                <p><strong>Status:</strong> {currentPlanData?.status || 'N/A'}</p>
                <p><strong>Start:</strong> {currentPlanData?.startDate ? new Date(currentPlanData.startDate).toLocaleString() : 'N/A'}</p>
                <p><strong>End:</strong> {currentPlanData?.endDate ? new Date(currentPlanData.endDate).toLocaleString() : 'N/A'}</p>
                {currentPlanData?.nextPlan && (
                  <p>
                    <strong>Scheduled Change:</strong> {PLAN_LABELS[currentPlanData.nextPlan] || currentPlanData.nextPlan} for {currentPlanData.nextDurationMonths} month(s)
                  </p>
                )}
              </>
            )}
          </div>

          <div className="subscription-card">
            <h2>Buy / Renew Plan</h2>
            <label htmlFor="plan">Choose Plan</label>
            <select id="plan" value={selectedPlan} onChange={(e) => setSelectedPlan(e.target.value)}>
              {PLAN_OPTIONS.map((plan) => (
                <option key={plan.value} value={plan.value}>{plan.label}</option>
              ))}
            </select>

            <label htmlFor="duration">Duration</label>
            <select id="duration" value={durationMonths} onChange={(e) => setDurationMonths(Number(e.target.value))}>
              {DURATION_OPTIONS.map((duration) => (
                <option key={duration} value={duration}>{PAYMENT_METHODS[duration]}</option>
              ))}
            </select>

            <button type="button" onClick={handlePurchase} disabled={processing}>
              {processing ? 'Processing...' : 'Pay with Razorpay'}
            </button>

            {message && <p className="subscription-success">{message}</p>}
            {error && <p className="subscription-error">{error}</p>}
          </div>
        </div>
      </div>
    </section>
  );
};

export default Subscription;
