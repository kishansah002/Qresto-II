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
        const token = localStorage.getItem('token');
        if (token) {
          const themeRes = await menuservice.getUserTheme(token);
          const theme_id = themeRes?.data?.theme_id ?? 1;
          setThemeId(theme_id);
        }
      } catch (err) {
        console.error('Error fetching user theme:', err);
      } finally {
        setLoadingTheme(false);
      }
    };
    fetchUserTheme();
  }, []);

  if (loadingTheme) {
    return <div>Loading...</div>;
  }

  if (themeId === 2) {
    return <NewMenuTheme email={email} />;
  }

  return <ExistingMenuTheme email={email} />;
};

export default MenuPage;
