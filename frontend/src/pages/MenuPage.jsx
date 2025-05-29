import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import menuservice from '../services/menuservice';
import NewMenuTheme from './NewMenuTheme';
import ExistingMenuTheme from './ExistingMenuTheme';

const MenuPage = () => {
  const { email } = useParams();
  const [themeId, setThemeId] = useState(1);
  const [loadingTheme, setLoadingTheme] = useState(true);

  useEffect(() => {
    const fetchUserTheme = async () => {
      try {
        console.log('Fetching theme for email:', email);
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
  }, [email]);

  if (loadingTheme) {
    return <div>Loading...</div>;
  }

  if (themeId === 2) {
    return <NewMenuTheme email={email} />;
  }

  return <ExistingMenuTheme email={email} />;
};

export default MenuPage;
