// AddMenu.jsx with drag and drop reorder feature for menu items

import React, { useState, useEffect, useRef } from 'react';
import '../css/addMenu.css';
import Navbar from '../components/Navbar';
import axios from 'axios';
import Username from '../components/Username';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';

const AddMenu = () => {
    const [categories, setCategories] = useState([]);
    const [selectedCategory, setSelectedCategory] = useState('');
    const [selectedCategoryObject, setSelectedCategoryObject] = useState(null);
    const [menuItems, setMenuItems] = useState([]);
    const [menuName, setMenuName] = useState('');
    const [price, setPrice] = useState('');
    const [halfPrice, setHalfPrice] = useState('');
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
            const response = await axios.get(`${import.meta.env.VITE_BACKEND_URL}/api/category/user`, {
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
            const response = await axios.get(`${import.meta.env.VITE_BACKEND_URL}/api/category/${email}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setCategories(response.data);
            if (response.data.length > 0) {
                setSelectedCategory(response.data[0].categoryid);
                setSelectedCategoryObject(response.data[0]);
                fetchMenuItems(response.data[0].categoryid);
            }
        } catch (error) {
            console.error('Error fetching categories:', error);
        }
    };

    const fetchMenuItems = async (categoryId) => {
        try {
            const response = await axios.get(`${import.meta.env.VITE_BACKEND_URL}/api/menu/${categoryId}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setMenuItems(response.data);
        } catch (error) {
            console.error('Error fetching menu items:', error);
        }
    };

    const handleCategoryChange = (e) => {
        const categoryId = Number(e.target.value);
        setSelectedCategory(categoryId);
        const categoryObj = categories.find(cat => cat.categoryid === categoryId) || null;
        setSelectedCategoryObject(categoryObj);
        fetchMenuItems(categoryId);
        resetForm();
    };

    const handleAddMenuItem = async () => {
        if (!menuName || !selectedCategory) return;
        if (selectedCategoryObject && selectedCategoryObject.special !== 1 && (!price || price.trim() === '')) {
            alert('Please enter a price for non-special categories.');
            return;
        }
        try {
            let priceValue = 0;
            let halfPriceValue = 0;
            if (selectedCategoryObject && selectedCategoryObject.special !== 1) {
                priceValue = parseFloat(price);
                halfPriceValue = parseFloat(halfPrice);
                if (isNaN(priceValue)) {
                    priceValue = 0;
                }
                if (isNaN(halfPriceValue)) {
                    halfPriceValue = 0;
                }
            }
            const priceToSend = selectedCategoryObject && selectedCategoryObject.special === 1 ? 0 : priceValue;
            const halfPriceToSend = selectedCategoryObject && selectedCategoryObject.special === 1 ? 0 : halfPriceValue;
            await axios.post(`${import.meta.env.VITE_BACKEND_URL}/api/menu`, {
                categoryid: selectedCategory,
                name: menuName,
                price: priceToSend,
                half_price: halfPriceToSend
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
        setHalfPrice(item.half_price || '');
    };

    const handleUpdateMenuItem = async () => {
        if (!selectedItem) return;

        try {
            const priceValue = parseFloat(price);
            const halfPriceValue = parseFloat(halfPrice);
            await axios.put(`${import.meta.env.VITE_BACKEND_URL}/api/menu/${selectedItem.menuid}`, {
                name: menuName,
                price: priceValue,
                half_price: isNaN(halfPriceValue) ? 0 : halfPriceValue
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
            await axios.delete(`${import.meta.env.VITE_BACKEND_URL}/api/menu/${selectedItem.menuid}`, {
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
        setHalfPrice('');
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

    // Drag and Drop handlers
    const onDragEnd = async (result) => {
        if (!result.destination) return;

        const reordered = Array.from(menuItems);
        const [removed] = reordered.splice(result.source.index, 1);
        reordered.splice(result.destination.index, 0, removed);

        setMenuItems(reordered);

        // Prepare order data to send to backend
        const orderData = reordered.map((item, index) => ({
            menuid: item.menuid,
            position: index + 1
        }));

        try {
            await axios.post(`${import.meta.env.VITE_BACKEND_URL}/api/menu/update-positions`, { positions: orderData }, {
                headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
            });
            console.log("Menu items reordered successfully");
        } catch (error) {
            console.error('Error updating menu item order:', error);
            alert('Failed to update menu item order. Please try again.');
            fetchMenuItems(selectedCategory); // revert to server order on failure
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

                {selectedCategoryObject && (Number(selectedCategoryObject.special) === 0 || selectedCategoryObject.special === '0') && (
                    <>
                        <div className="form-group">
                            <label htmlFor="halfPrice">Half Price:</label>
                            <input
                                type="number"
                                id="halfPrice"
                                value={halfPrice}
                                onChange={(e) => setHalfPrice(e.target.value)}
                                onClick={handleInputInteraction}
                                onFocus={handleInputInteraction}
                                min="0"
                                step="0.01"
                            />
                        </div>
                        <div className="form-group">
                            <label htmlFor="price">Full Price:</label>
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
                    </>
                )}
                <h5 id='Half-Price-Message'>Leave the half price field blank if you want to specify only one price.</h5>
                {selectedItem ? (
                    <div className="action-buttons">
                        <button onClick={handleUpdateMenuItem}>Update Menu Item</button>
                        <button onClick={handleDeleteMenuItem}>Delete Menu Item</button>
                        <button onClick={resetForm}>Cancel</button>
                    </div>
                ) : (
                    <>
                        {selectedCategoryObject && Number(selectedCategoryObject.special) === 1 && (
                            <div style={{ color: 'white', marginBottom: '8px' }}>
                                No need to enter individual prices for special categories
                            </div>
                        )}
                        <button onClick={handleAddMenuItem}>Add Menu Item</button>
                    </>
                )}
            </div>
            <div className="menu-items-list">
                <h3>Menu Items</h3>
                <h5 id='drag-drop-message'>Reorder the sequence by dragging and dropping items...</h5>
                <DragDropContext onDragEnd={onDragEnd}>
                    <Droppable droppableId="menu-items-droppable" direction="vertical">
                        {(provided) => (
                            <ul
                                {...provided.droppableProps}
                                ref={provided.innerRef}
                                style={{ listStyleType: 'none', padding: 0, margin: 0 }}
                            >
                                {menuItems.map((item, index) => (
                                    <Draggable
                                        key={String(item.menuid)}
                                        draggableId={String(item.menuid)}
                                        index={index}
                                    >
                                        {(provided, snapshot) => (
                                            <li
                                                ref={provided.innerRef}
                                                {...provided.draggableProps}
                                                {...provided.dragHandleProps}
                                                className={selectedItem?.menuid === item.menuid ? 'selected' : ''}
                                                style={{
                                                    userSelect: 'none',
                                                    padding: '8px',
                                                    marginBottom: '8px',
                                                    backgroundColor: snapshot.isDragging ? '#e0e0e0' : '#f9f9f9',
                                                    border: '1px solid #ddd',
                                                    borderRadius: '4px',
                                                    cursor: 'grab',
                                                    ...provided.draggableProps.style,
                                                }}
                                                onClick={() => handleSelectItem(item)}
                                            >
                                                <div className="menu-item-text">
                                                    <div className="menu-item-name">{item.name}</div>
                                                    {item.half_price > 0 && (
                                                        <div className="menu-item-price">Half Price: ₹{item.half_price}</div>
                                                    )}
                                                    {item.price > 0 && (
                                                        <div className="menu-item-price">Full Price: ₹{item.price}</div>
                                                    )}
                                                </div>
                                                <button
                                                    className={`publish-btn ${Number(item.show_item) === 1 ? 'published' : ''}`}
                                                    onClick={async (e) => {
                                                        e.stopPropagation();
                                                        try {
                                                            const newStatus = Number(item.show_item) === 1 ? 0 : 1;
                                                            const response = await axios.post(
                                                                `${import.meta.env.VITE_BACKEND_URL}/api/menu/toggle-showitem`,
                                                                {
                                                                    menuid: item.menuid,
                                                                    show_item: newStatus
                                                                },
                                                                {
                                                                    headers: {
                                                                        Authorization: `Bearer ${token}`,
                                                                        'Content-Type': 'application/json'
                                                                    }
                                                                }
                                                            );
                                                            if (response.data.message) {
                                                                setMenuItems(menuItems.map(mi => mi.menuid === item.menuid ? { ...mi, show_item: newStatus } : mi));
                                                            } else {
                                                                throw new Error(response.data.message || 'Toggle failed');
                                                            }
                                                        } catch (error) {
                                                            console.error('Error toggling show_item:', error);
                                                            alert(`Error: ${error.response?.data?.message || error.message}`);
                                                        }
                                                    }}
                                                >
                                                    {Number(item.show_item) === 1 ? 'Unpublish' : 'Publish'}
                                                </button>
                                            </li>
                                        )}
                                    </Draggable>
                                ))}
                                {provided.placeholder}
                            </ul>
                        )}
                    </Droppable>
                </DragDropContext>
            </div>
        </div>
    );
};

export default AddMenu;
