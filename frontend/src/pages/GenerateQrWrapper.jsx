import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../services/api';
import GenerateQr from './GenerateQr';
import GenerateQrPro from './GenerateQrPro';

const GenerateQrWrapper = () => {
  const { email } = useParams();
  const [isPro, setIsPro] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchSubscriptionPlan = async () => {
      try {
        const token = localStorage.getItem('accessToken');
        if (!token) {
          setError('No access token found');
          setLoading(false);
          return;
        }

        const response = await api.get('/api/subscription/plan', {
          headers: { Authorization: `Bearer ${token}` }
        });

        setIsPro(response.data.isPro);
        setLoading(false);
      } catch (err) {
        console.error('Failed to fetch subscription plan:', err);
        // Default to base plan if fetch fails
        setIsPro(false);
        setLoading(false);
      }
    };

    fetchSubscriptionPlan();
  }, []);

  if (loading) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        height: '100vh',
        fontSize: '1.2rem',
        color: '#666'
      }}>
        Loading...
      </div>
    );
  }

  if (error) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        height: '100vh',
        fontSize: '1.2rem',
        color: '#dc2626'
      }}>
        Error: {error}
      </div>
    );
  }

  return isPro ? <GenerateQrPro /> : <GenerateQr />;
};

export default GenerateQrWrapper;
