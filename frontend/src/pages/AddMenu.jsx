import React, { useState, useEffect, useRef } from 'react';
import '../css/addMenu.css';
import Navbar from '../components/Navbar';
import axios from 'axios';
import Username from '../components/Username';

const AddMenu = () => {
    const [categories, setCategories] = useState([]);
    const [selectedCategory, setSelectedCategory] = useState('');
    const [menuItems, setMenuItems] = useState([]);
    const [menuName, setMenuName] = useState('');
    const [price, setPrice] = useState('');
    const [selectedItem, setSelectedItem] = useState(null);
    const [token, setToken] = useState(localStorage.getItem('token') || '');
    const [email, setEmail] = useState('');
    const containerRef = useRef(null);
    const formRef = useRef(null);

    useEffect(() => {
        if (token) {
            fetchUserDetails();
        }
        
        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [token]);

    const fetchUserDetails = async () => {
        try {
            const response = await axios.get('http://localhost:3000/api/category/user', {
                headers: { Authorization: `Bearer ${token}` }
            });
            setEmail(response.data.email);
            fetchCategories(response.data.email);
        } catch (error) {
            console.error('Error fetching user details:', error);
        }
    };

    const fetchCategories = async (email) => {
        try {
            const response = await axios.get(`http://localhost:3000/api/category/${email}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setCategories(response.data);
            if (response.data.length > 0) {
                setSelectedCategory(response.data[0].categoryid);
                fetchMenuItems(response.data[0].categoryid);
            }
        } catch (error) {
            console.error('Error fetching categories:', error);
        }
    };

    const fetchMenuItems = async (categoryId) => {
        try {
            const response = await axios.get(`http://localhost:3000/api/menu/${categoryId}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setMenuItems(response.data);
        } catch (error) {
            console.error('Error fetching menu items:', error);
        }
    };

    const handleCategoryChange = (e) => {
        const categoryId = e.target.value;
        setSelectedCategory(categoryId);
        fetchMenuItems(categoryId);
        resetForm();
    };

    const handleAddMenuItem = async () => {
        if (!menuName || !price || !selectedCategory) return;
        
        try {
            await axios.post('http://localhost:3000/api/menu', {
                categoryid: selectedCategory,
                name: menuName,
                price: parseFloat(price)
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            fetchMenuItems(selectedCategory);
            resetForm();
        } catch (error) {
            console.error('Error adding menu item:', error);
        }
    };

    const handleSelectItem = (item) => {
        setSelectedItem(item);
        setMenuName(item.name);
        setPrice(item.price);
    };

    const handleUpdateMenuItem = async () => {
        if (!selectedItem) return;
        
        try {
            await axios.put(`http://localhost:3000/api/menu/${selectedItem.menuid}`, {
                name: menuName,
                price: parseFloat(price)
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            fetchMenuItems(selectedCategory);
            resetForm();
        } catch (error) {
            console.error('Error updating menu item:', error);
        }
    };

    const handleDeleteMenuItem = async () => {
        if (!selectedItem) return;
        
        try {
            await axios.delete(`http://localhost:3000/api/menu/${selectedItem.menuid}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            fetchMenuItems(selectedCategory);
            resetForm();
        } catch (error) {
            console.error('Error deleting menu item:', error);
        }
    };

    const resetForm = () => {
        setMenuName('');
        setPrice('');
        setSelectedItem(null);
    };

    const handleInputInteraction = (e) => {
        e.stopPropagation();
    };

    const handleClickOutside = (e) => {
        if (formRef.current && !formRef.current.contains(e.target)) {
            resetForm();
        }
    };

    return (
        <div id="addmenu-section" ref={containerRef}>
            <Navbar />
            <Username />
            <div className="add-menu-container" ref={formRef} onClick={(e) => e.stopPropagation()}>
                <h2>Add Menu Item</h2>
                
                <div className="form-group">
                    <label htmlFor="category">Category:</label>
                    <select 
                        id="category" 
                        value={selectedCategory} 
                        onChange={handleCategoryChange}
                        onClick={handleInputInteraction}
                    >
                        {categories.map(category => (
                            <option key={category.categoryid} value={category.categoryid}>
                                {category.categories}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="form-group">
                    <label htmlFor="menuName">Menu Name:</label>
                    <input
                        type="text"
                        id="menuName"
                        value={menuName}
                        onChange={(e) => setMenuName(e.target.value)}
                        onClick={handleInputInteraction}
                        onFocus={handleInputInteraction}
                        required
                    />
                </div>

                <div className="form-group">
                    <label htmlFor="price">Price:</label>
                    <input
                        type="number"
                        id="price"
                        value={price}
                        onChange={(e) => setPrice(e.target.value)}
                        onClick={handleInputInteraction}
                        onFocus={handleInputInteraction}
                        required
                        min="0"
                        step="0.01"
                    />
                </div>

                {selectedItem ? (
                    <div className="action-buttons">
                        <button onClick={handleUpdateMenuItem}>Update Menu Item</button>
                        <button onClick={handleDeleteMenuItem}>Delete Menu Item</button>
                        <button onClick={resetForm}>Cancel</button>
                    </div>
                ) : (
                    <button onClick={handleAddMenuItem}>Add Menu Item</button>
                )}
            </div>
            <div className="menu-items-list">
                    <h3>Menu Items</h3>
                    {menuItems.length > 0 ? (
                        <ul>
                            {menuItems.map(item => (
                                <li 
                                    key={item.menuid} 
                                    onClick={() => handleSelectItem(item)}
                                    className={selectedItem?.menuid === item.menuid ? 'selected' : ''}
                                >
                                    <strong>{item.name}</strong> - ₹{item.price}                 
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p style={{color: 'whitesmoke'}}>No menu items found for this category</p>
                    )}
                </div>
        </div>
    );
};

export default AddMenu;
