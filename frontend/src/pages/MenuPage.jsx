import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import menuservice from '../services/menuservice';
import '../css/MenuPage.css';

const MenuPage = () => {
  const { email } = useParams();
  const [categories, setCategories] = useState([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState(null);
  const [menuItems, setMenuItems] = useState([]);
  const [cafeName, setCafeName] = useState('');
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [loadingMenu, setLoadingMenu] = useState(false);
  const [error, setError] = useState(null);
  console.log(email);
  // Fetch categories on mount
  useEffect(() => {
    const fetchCategories = async () => {
      setLoadingCategories(true);
      setError(null);
      try {
        const res = await menuservice.getCategoriesPublic(email);
        console.log('Categories API response:', res.data);
        if (!res.data || res.data.length === 0) {
          // console.log("yeh hai dushman :" + email);// 
          setError('Invalid email or no categories found.');
          setCategories([]);
          setCafeName('');
          setLoadingCategories(false);
          return;
        }
        setCategories(res.data);
        // setSelectedCategoryId(res.data[0].categoryid);
        setCafeName(res.data[0].cafeName || 'Cafe');
        console.log("cafe name is " + res.data[0].email);
      } catch (err) {
        setError('Failed to load categories.');
        setCategories([]);
        setCafeName('');
      } finally {
        setLoadingCategories(false);
      }
    };
    fetchCategories();
  }, [email]);

  // Fetch menu items when selectedCategoryId changes
  useEffect(() => {
    if (!selectedCategoryId) {
      setMenuItems([]);
      return;
    }
    const fetchMenuItems = async () => {
      setLoadingMenu(true);
      setError(null);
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

  if (loadingCategories) {
    return <div className="loading">Loading categories...</div>;
  }

  if (error) {
    return <div className="error">{error}</div>;
  }

  return (
    <div className="menu-page">
      <div className='hero-area'>
        <header className="menu-header">
          <h1>{cafeName}</h1>
        </header>

        <section className="category-carousel">
          {categories.map((category) => (
            <div
              key={category.categoryid}
              className={`category-item ${selectedCategoryId === category.categoryid ? 'selected' : ''}`}
              onClick={() => {
                if (selectedCategoryId === category.categoryid) {
                  setSelectedCategoryId(null);
                } else {
                  setSelectedCategoryId(category.categoryid);
                }
              }}
            >
            {category.category_image ? (
              <img
                src={`${import.meta.env.VITE_BACKEND_URL}/uploads/categories/${category.category_image}`}
                alt={category.categories}
                className={`category-image ${category.special === 1 ? 'special-category-image' : ''}`}
              />
            ) : (
                <div className="category-placeholder">No Image</div>
              )}
              <div className="category-name">{category.categories}</div>
            </div>
          ))}
        </section>
        <h3 id='slider'>Slide For More -&gt;</h3>
      </div>

      {!selectedCategoryId && (
        <div className="welcome-message">
          <h1>Welcome to</h1>
          <h2>-: {cafeName} :-</h2>
          <p>Tap on the above categories to explore our delicious dishes</p> 
        </div>
      )}

      <section className="menu-list">
        {loadingMenu ? (
          <div className="loading">Loading menu items...</div>
        ) : !selectedCategoryId ? (
          <></>
        ) : menuItems.length === 0 ? (
          <div className="no-items">No menu items available.</div>
        ) : (
          (() => {
            const selectedCategory = categories.find(cat => cat.categoryid === selectedCategoryId);
            const isSpecial = selectedCategory && selectedCategory.special === 1;
            return (
              <>
                {menuItems.map((item) => (
                  <div key={item.menuid} className="menu-item">
                    <div className="item-name">{item.name}</div>
                    {!isSpecial && (
                      <div id='prices-in-menu'>
                      {item.half_price > 0 && <div className="item-half-price">₹{Math.floor(Number(item.half_price))}</div>}
                        {item.price > 0 && <div className="item-price">₹{Math.floor(Number(item.price))}</div>}
                      </div>
                    )}
                  </div>
                ))}  
                {isSpecial && (
                  <div className="total-price">
                    Price: ₹{Math.floor(Number(selectedCategory.total_price))}
                  </div>
                )}
              </>
            );
          })()
        )}
      </section>

      <footer className="menu-footer">
        <div>QRESTO</div>
      </footer>
    </div>
  );
};

export default MenuPage;
