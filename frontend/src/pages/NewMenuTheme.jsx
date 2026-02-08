import React, { useState, useEffect } from 'react';
import menuservice from '../services/menuservice';
import '../css/NewMenuTheme.css';

const NewMenuTheme = ({ email }) => {
  const [bannerImage, setBannerImage] = useState(null);
  const [categories, setCategories] = useState([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState(null);
  const [menuItems, setMenuItems] = useState([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [loadingMenu, setLoadingMenu] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchBannerAndCategories = async () => {
      try {
        const token = localStorage.getItem('accessToken');
        // if (token) {
        //   const bannerRes = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/banners/check`, {
        //     headers: { Authorization: `Bearer ${token}` },
        //   });
        //   const bannerData = await bannerRes.json();
        //   if (bannerData.exists) {
        //     setBannerImage(`${import.meta.env.VITE_BACKEND_URL}/${bannerData.path}?t=${Date.now()}`);
        //     console.log(bannerData.path);
        //   }
        // } else {
          // Fetch banner publicly without token
          const bannerRes = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/banners/public/${email}`);
          const bannerData = await bannerRes.json();
          if (bannerData.exists) {
            console.log(bannerData.path);
            setBannerImage(`${import.meta.env.VITE_BACKEND_URL}/${bannerData.path}?t=${Date.now()}`);
          }
        // }
        const res = await menuservice.getCategoriesPublic(email);
        if (!res.data || res.data.length === 0) {
          setError('Invalid email or no categories found.');
          setCategories([]);
        } else {
          setCategories(res.data);
        }
      } catch (err) {
        setError('Failed to load data.');
        setCategories([]);
      } finally {
        setLoadingCategories(false);
      }
    };
    fetchBannerAndCategories();
  }, [email]);

  useEffect(() => {
    const fetchMenuItems = async () => {
      if (!selectedCategoryId) return;
      setLoadingMenu(true);
      try {
        const res = await menuservice.getMenuItemsPublic(email, selectedCategoryId);
        setMenuItems(res.data || []);
      } catch (err) {
        setError('Failed to load menu items.');
        setMenuItems([]);
      } finally {
        setLoadingMenu(false);
      }
    };
    fetchMenuItems();
  }, [selectedCategoryId, email]);

  useEffect(() => {
    const onPopState = () => {
      setSelectedCategoryId(null);
    };

    window.addEventListener('popstate', onPopState);

    return () => {
      window.removeEventListener('popstate', onPopState);
    };
  }, []);

  useEffect(() => {
    if (selectedCategoryId) {
      window.history.pushState({ selectedCategoryId }, '');
    }
  }, [selectedCategoryId]);

  const selectedCategory = categories.find(cat => cat.categoryid === selectedCategoryId);

  return (
    <div className="new-menu-theme">
      <div className={`banner-container ${selectedCategoryId ? 'hide-banner' : ''}`}>
        {!selectedCategoryId && bannerImage && (
          <img src={bannerImage} alt="Banner" className="banner-image" />
        )}
      </div>

      {loadingCategories ? (
        <div className="loading">Loading categories...</div>
      ) : error ? (
        <div className="error">{error}</div>
      ) : !selectedCategoryId ? (
        <div className="categories-grid">
          {categories.map(category => (
            <div
              key={category.categoryid}
              className="category-card"
              onClick={() => setSelectedCategoryId(category.categoryid)}
            >
              {category.category_image ? (
                <img
                  src={`${import.meta.env.VITE_BACKEND_URL}/uploads/categories/${category.category_image}`}
                  alt={category.categories}
                  className="category-image"
                />
              ) : (
                <div className="category-placeholder">No Image</div>
              )}
              <div className="category-name">{category.categories}</div>
            </div>
          ))}
        </div>
      ) : (
        <>
          <div
            className="selected-category golden-glow"
            onClick={() => setSelectedCategoryId(null)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                setSelectedCategoryId(null);
              }
            }}
          >
            {selectedCategory?.category_image ? (
              <img
                src={`${import.meta.env.VITE_BACKEND_URL}/uploads/categories/${selectedCategory.category_image}`}
                alt={selectedCategory.categories}
                className="category-image"
              />
            ) : (
              <div className="category-placeholder">No Image</div>
            )}
            <div className="category-name">{selectedCategory?.categories}</div>
          </div>

          <section className="menu-list-new">
            {loadingMenu ? (
              <div className="loading">Loading menu items...</div>
            ) : menuItems.length === 0 ? (
              <div className="no-items">No menu items available.</div>
            ) : (
              <>
                {(selectedCategory?.special === 1) ? (
                  <>
                    {menuItems.map((item, index) => (
                      <div key={item.menuid} className="menu-item-new" style={{ animationDelay: `${index * 0.1}s` }}>
                        <div className="item-name">{item.name}</div>
                      </div>
                    ))}
                    <div className="total-price">
                      Total Price: ₹{Math.floor(Number(selectedCategory.total_price))}
                    </div>
                  </>
                ) : (
                  menuItems.map((item, index) => (
                    <div key={item.menuid} className="menu-item-new" style={{ animationDelay: `${index * 0.1}s` }}>
                      <div className="item-name">{item.name}</div>
                      <div className="item-price">
                        {(item.half_price && item.half_price > 0) ? `₹${Math.floor(item.half_price)} | ` : ''}
                        {(item.price && item.price > 0) ? `₹${Math.floor(item.price)}` : ''}
                      </div>
                    </div>
                  ))
                )}
              </>
            )}
          </section>
        </>
      )}
      <footer className="menu-footer-new">
        <div>QRESTO</div>
      </footer>
    </div>
  );
};

export default NewMenuTheme;
