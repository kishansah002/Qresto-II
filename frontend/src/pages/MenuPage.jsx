import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import menuservice from '../services/menuservice';
import NewMenuTheme from './NewMenuTheme';
import ExistingMenuTheme from './ExistingMenuTheme';

const MenuPage = () => {
  const { email } = useParams();
  const [searchParams] = useSearchParams();
  const tableCode = searchParams.get('table');
  const [themeId, setThemeId] = useState(1);
  const [loadingTheme, setLoadingTheme] = useState(true);

  // Determine if the parameter is an email (base plan) or restaurant_id (pro plan)
  const isProPlan = /^\d+$/.test(email); // Check if email is numeric (restaurantId)

  useEffect(() => {
    const fetchUserTheme = async () => {
      try {
        console.log('Fetching theme for:', isProPlan ? 'restaurant_id' : 'email', email);
        // Fetch themeId publicly by email without token
        const themeRes = await menuservice.getUserThemePublic(email);
        console.log('Theme API response:', themeRes);
        const theme_id = themeRes?.data?.theme_id ?? 1;
        console.log('Parsed theme_id:', theme_id);
        setThemeId(theme_id);
      } catch (err) {
        console.error('Error fetching public user theme:', err);
      } finally {
        setLoadingTheme(false);
      }
    };
    fetchUserTheme();
  }, [email, isProPlan]);

  if (loadingTheme) {
    return <div>Loading...</div>;
  }

  if (themeId === 2) {
    // Only pass tableCode to NewMenuTheme if it's a pro plan
    return <NewMenuTheme email={email} tableCode={isProPlan ? tableCode : null} />;
  }

  // Only pass tableCode to ExistingMenuTheme if it's a pro plan
  return <ExistingMenuTheme email={email} tableCode={isProPlan ? tableCode : null} />;
};

export default MenuPage;
