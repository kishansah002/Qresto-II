import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import menuservice from '../services/menuservice';
import '../css/NewMenuTheme.css';

const NewMenuTheme = ({ email: propEmail, tableCode: propTableCode } = {}) => {
  const { email: paramEmail } = useParams();
  const [searchParams] = useSearchParams();

  const email = propEmail || paramEmail || '';
  const tableCode = propTableCode || searchParams.get('table') || '';
  const tableNumber = tableCode ? tableCode.split('-').pop() : null;

  const [bannerImage, setBannerImage] = useState(null);
  const [categories, setCategories] = useState([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState(null);
  const [menuItems, setMenuItems] = useState([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [loadingMenu, setLoadingMenu] = useState(false);
  const [error, setError] = useState(null);
  const [tableValidated, setTableValidated] = useState(!tableCode);

  // Validate table if tableCode is provided
  useEffect(() => {
    const validateTableCode = async () => {
      if (!tableCode || !email) {
        setTableValidated(true);
        return;
      }

      const isNumericId = /^\d+$/.test(email);

      // Only enforce table validation + occupancy for pro plan (numeric restaurantId)
      if (!isNumericId) {
        setTableValidated(true);
        return;
      }

      const restaurantId = parseInt(email, 10);

      try {
        await menuservice.occupyTable(restaurantId, tableCode);
        setTableValidated(true);
      } catch (err) {
        const status = err?.response?.status;

        if (status === 409) {
          setError('Table is occupied');
        } else if (status === 404) {
          setError('Invalid or non-existent table');
        } else {
          setError('Failed to validate table');
        }

        setTableValidated(false);
      }
    };

    validateTableCode();
  }, [tableCode, email]);

  useEffect(() => {
    const fetchBannerAndCategories = async () => {
      setLoadingCategories(true);
      setError(null);

      if (!email) {
        setCategories([]);
        setBannerImage(null);
        setLoadingCategories(false);
        setError('Invalid email or no categories found.');
        return;
      }

      // Skip loading if table validation is pending
      if (tableCode && !tableValidated) {
        setLoadingCategories(false);
        return;
      }

      try {
        const bannerRes = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/banners/public/${email}`);
        const bannerData = await bannerRes.json();
        if (bannerData?.exists && bannerData?.path) {
          setBannerImage(`${import.meta.env.VITE_BACKEND_URL}/${bannerData.path}?t=${Date.now()}`);
        } else {
          setBannerImage(null);
        }

        const res = await menuservice.getCategoriesPublic(email);
        const data = res?.data ?? [];
        const categoriesData = Array.isArray(data) ? data : data.categories || [];

        if (!categoriesData.length) {
          setError('Invalid email or no categories found.');
          setCategories([]);
        } else {
          setCategories(categoriesData);
        }
      } catch (err) {
        setError('Failed to load data.');
        setCategories([]);
        setBannerImage(null);
      } finally {
        setLoadingCategories(false);
      }
    };

    fetchBannerAndCategories();
  }, [email, tableValidated]);

  useEffect(() => {
    const fetchMenuItems = async () => {
      if (!selectedCategoryId || !email) return;
      setLoadingMenu(true);
      setError(null);

      try {
        const res = await menuservice.getMenuItemsPublic(email, selectedCategoryId);
        setMenuItems(res?.data || []);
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

  const selectedCategory = categories.find(
    (category) => category.categoryid === selectedCategoryId
  );

  return (
    <div className="new-menu-theme">
      <div className={`banner-container ${selectedCategoryId ? 'hide-banner' : ''}`}>
        {!selectedCategoryId && bannerImage && (
          <img src={bannerImage} alt="Banner" className="banner-image" />
        )}
        {tableNumber && !selectedCategoryId && (
          <div className="table-number-badge">Table {tableNumber}</div>
        )}
      </div>

      {loadingCategories ? (
        <div className="loading">Loading categories...</div>
      ) : error ? (
        <div className="error">{error}</div>
      ) : !selectedCategoryId ? (
        <div className="categories-grid">
          {categories.map((category) => (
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
                {selectedCategory?.special === 1 ? (
                  <>
                    {menuItems.map((item, index) => (
                      <div
                        key={item.menuid}
                        className="menu-item-new"
                        style={{ animationDelay: `${index * 0.1}s` }}
                      >
                        <div className="item-name">{item.name}</div>
                      </div>
                    ))}
                    <div className="total-price">
                      Total Price: ₹{Math.floor(Number(selectedCategory.total_price))}
                    </div>
                  </>
                ) : (
                  menuItems.map((item, index) => (
                    <div
                      key={item.menuid}
                      className="menu-item-new"
                      style={{ animationDelay: `${index * 0.1}s` }}
                    >
                      <div className="item-name">{item.name}</div>
                      <div className="item-price">
                        {item.half_price && item.half_price > 0
                          ? `₹${Math.floor(item.half_price)} | `
                          : ''}
                        {item.price && item.price > 0 ? `₹${Math.floor(item.price)}` : ''}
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
