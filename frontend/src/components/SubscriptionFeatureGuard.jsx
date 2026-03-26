import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Swal from 'sweetalert2';
import api from '../services/api';

const SubscriptionFeatureGuard = ({ children, allowedPlans = [], message }) => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    let mounted = true;

    const checkAccess = async () => {
      try {
        const response = await api.get('/api/subscription/plan');
        if (!mounted) return;

        const plan = String(response?.data?.plan || '').toLowerCase();
        const canAccess = allowedPlans.map((p) => String(p).toLowerCase()).includes(plan);

        if (!canAccess) {
          await Swal.fire({
            title: 'Upgrade Required',
            text: message,
            icon: 'info',
            confirmButtonColor: '#ff6b35'
          });
          navigate('/');
          return;
        }

        setAllowed(true);
      } catch (error) {
        // Fail-safe: prevent access if plan check fails
        if (mounted) {
          navigate('/');
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    checkAccess();

    return () => {
      mounted = false;
    };
  }, [allowedPlans, message, navigate]);

  if (loading || !allowed) {
    return null;
  }

  return children;
};

export default SubscriptionFeatureGuard;
