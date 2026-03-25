import React, { useState, useEffect, useRef } from 'react';
import { Trash2, Check, AlertCircle, Eye, EyeOff, UtensilsCrossed, Info, Edit3 } from 'lucide-react';
import '../css/addMenu.css';
import Navbar from '../components/Navbar';
import api from '../services/api';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';

const axios = api;

const AddMenu = () => {
    const [categories, setCategories] = useState([]);
    const [selectedCategory, setSelectedCategory] = useState('');
    const [selectedCategoryObject, setSelectedCategoryObject] = useState(null);
    const [menuItems, setMenuItems] = useState([]);
    const [menuName, setMenuName] = useState('');
    const [description, setDescription] = useState('');
    const [price, setPrice] = useState('');
    const [halfPrice, setHalfPrice] = useState('');
    const [selectedItem, setSelectedItem] = useState(null);
    const [token, setToken] = useState(localStorage.getItem('accessToken') || '');
    const [email, setEmail] = useState('');
    const [message, setMessage] = useState({ type: '', text: '' });

    useEffect(() => {
        if (token) {
            fetchUserDetails();
        }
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
            setMessage({ type: 'error', text: 'Failed to load categories' });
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
            setMessage({ type: 'error', text: 'Failed to load menu items' });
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
        if (!menuName || !selectedCategory) {
            setMessage({ type: 'error', text: 'Menu name is required' });
            return;
        }
        if (selectedCategoryObject && selectedCategoryObject.special !== 1 && (!price || price.trim() === '')) {
            setMessage({ type: 'error', text: 'Please enter a price for non-special categories' });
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
                description: description.trim(),
                price: priceToSend,
                half_price: halfPriceToSend
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setMessage({ type: 'success', text: 'Menu item added successfully!' });
            fetchMenuItems(selectedCategory);
            resetForm();
        } catch (error) {
            console.error('Error adding menu item:', error);
            setMessage({ type: 'error', text: 'Failed to add menu item' });
        }
    };

    const handleSelectItem = (item) => {
        setSelectedItem(item);
        setMenuName(item.name);
        setDescription(item.description || '');
        setPrice(item.price);
        setHalfPrice(item.half_price || '');
        setMessage({ type: '', text: '' });
    };

    const handleUpdateMenuItem = async () => {
        if (!selectedItem) return;

        try {
            const priceValue = parseFloat(price);
            const halfPriceValue = parseFloat(halfPrice);
            await axios.put(`${import.meta.env.VITE_BACKEND_URL}/api/menu/${selectedItem.menuid}`, {
                name: menuName,
                description: description.trim(),
                price: priceValue,
                half_price: isNaN(halfPriceValue) ? 0 : halfPriceValue
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setMessage({ type: 'success', text: 'Menu item updated successfully!' });
            fetchMenuItems(selectedCategory);
            resetForm();
        } catch (error) {
            console.error('Error updating menu item:', error);
            setMessage({ type: 'error', text: 'Failed to update menu item' });
        }
    };

    const handleDeleteMenuItem = async () => {
        if (!selectedItem) return;

        try {
            await axios.delete(`${import.meta.env.VITE_BACKEND_URL}/api/menu/${selectedItem.menuid}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setMessage({ type: 'success', text: 'Menu item deleted successfully!' });
            fetchMenuItems(selectedCategory);
            resetForm();
        } catch (error) {
            console.error('Error deleting menu item:', error);
            setMessage({ type: 'error', text: 'Failed to delete menu item' });
        }
    };

    const handleTogglePublish = async (item, e) => {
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
            setMessage({ type: 'error', text: `Error: ${error.response?.data?.message || error.message}` });
        }
    };

    const resetForm = () => {
        setMenuName('');
        setDescription('');
        setPrice('');
        setHalfPrice('');
        setSelectedItem(null);
        setMessage({ type: '', text: '' });
    };

    const onDragEnd = async (result) => {
        if (!result.destination) return;

        const reordered = Array.from(menuItems);
        const [removed] = reordered.splice(result.source.index, 1);
        reordered.splice(result.destination.index, 0, removed);

        setMenuItems(reordered);

        const orderData = reordered.map((item, index) => ({
            menuid: item.menuid,
            position: index + 1
        }));

        try {
            await axios.post(`${import.meta.env.VITE_BACKEND_URL}/api/menu/update-positions`, { positions: orderData }, {
                headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
            });
        } catch (error) {
            console.error('Error updating menu item order:', error);
            setMessage({ type: 'error', text: 'Failed to update menu item order' });
            fetchMenuItems(selectedCategory);
        }
    };

    const isSpecialCategory = selectedCategoryObject && Number(selectedCategoryObject.special) === 1;

    return (
        <>
            <Navbar />
            <div className="add-menu-wrapper">
                <div className="add-menu-container">
                    {/* Left Section - Menu Items List */}
                    <div className="add-menu-left">
                        <div className="menu-items-list-section">
                            <div className="menu-items-header">
                                <h2 className="menu-items-title">Menu Items</h2>
                                <p className="menu-items-subtitle">Drag to reorder • Click to edit</p>
                            </div>
                            
                            <div className="menu-items-scroll">
                                <DragDropContext onDragEnd={onDragEnd}>
                                    <Droppable droppableId="menu-items-droppable" direction="vertical">
                                        {(provided) => (
                                            <div
                                                ref={provided.innerRef}
                                                {...provided.droppableProps}
                                                className="menu-items-droppable"
                                            >
                                                {menuItems.length === 0 ? (
                                                    <div className="empty-state">
                                                        <UtensilsCrossed className="empty-icon" />
                                                        <p className="empty-text">No menu items yet</p>
                                                        <span className="empty-hint">Add your first item →</span>
                                                    </div>
                                                ) : (
                                                    menuItems.map((item, index) => (
                                                        <Draggable
                                                            key={String(item.menuid)}
                                                            draggableId={String(item.menuid)}
                                                            index={index}
                                                        >
                                                            {(provided, snapshot) => (
                                                                <div
                                                                    ref={provided.innerRef}
                                                                    {...provided.draggableProps}
                                                                    {...provided.dragHandleProps}
                                                                    className={`menu-item ${selectedItem?.menuid === item.menuid ? 'selected' : ''}`}
                                                                    onClick={() => handleSelectItem(item)}
                                                                    style={{
                                                                        ...provided.draggableProps.style,
                                                                        boxShadow: snapshot.isDragging ? "0 8px 24px rgba(255, 107, 53, 0.3)" : ""
                                                                    }}
                                                                >
                                                                    <div className="menu-item-content">
                                                                        <div className="menu-item-name">{item.name}</div>
                                                                        {item.description && (
                                                                            <div className="menu-item-description">{item.description}</div>
                                                                        )}
                                                                        <div className="menu-item-prices">
                                                                            {item.half_price > 0 && (
                                                                                <span className="price-badge half">Half: ₹{item.half_price}</span>
                                                                            )}
                                                                            {item.price > 0 && (
                                                                                <span className="price-badge full">Full: ₹{item.price}</span>
                                                                            )}
                                                                        </div>
                                                                        <button
                                                                            className={`publish-toggle ${Number(item.show_item) === 1 ? 'published' : ''}`}
                                                                            onClick={(e) => handleTogglePublish(item, e)}
                                                                        >
                                                                            {Number(item.show_item) === 1 ? (
                                                                                <>
                                                                                    <Eye className="toggle-icon" />
                                                                                    Published
                                                                                </>
                                                                            ) : (
                                                                                <>
                                                                                    <EyeOff className="toggle-icon" />
                                                                                    Unpublished
                                                                                </>
                                                                            )}
                                                                        </button>
                                                                    </div>
                                                                </div>
                                                            )}
                                                        </Draggable>
                                                    ))
                                                )}
                                                {provided.placeholder}
                                            </div>
                                        )}
                                    </Droppable>
                                </DragDropContext>
                            </div>
                        </div>
                    </div>

                    {/* Right Section - Form */}
                    <div className="add-menu-right">
                        <div className="form-wrapper">
                            <div className="form-header">
                                <h1>{selectedItem ? 'Edit Menu Item' : 'Add Menu Item'}</h1>
                                <p className="form-description">
                                    {selectedItem ? 'Update item details or delete it' : 'Create a new menu item'}
                                </p>
                            </div>

                            {/* Status Message */}
                            {message.text && (
                                <div className={`status-message ${message.type}`}>
                                    {message.type === 'success' ? (
                                        <Check className="message-icon" />
                                    ) : (
                                        <AlertCircle className="message-icon" />
                                    )}
                                    <span>{message.text}</span>
                                </div>
                            )}

                            {/* Form Fields */}
                            <div className="form-fields">
                                <div className="form-group">
                                    <label htmlFor="category">Category</label>
                                    <select
                                        id="category"
                                        value={selectedCategory}
                                        onChange={handleCategoryChange}
                                        className="form-select"
                                    >
                                        {categories.map(category => (
                                            <option key={category.categoryid} value={category.categoryid}>
                                                {category.categories}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="form-group">
                                    <label htmlFor="menuName">Menu Item Name</label>
                                    <input
                                        type="text"
                                        id="menuName"
                                        value={menuName}
                                        onChange={(e) => setMenuName(e.target.value)}
                                        placeholder="e.g., Margherita Pizza, Caesar Salad"
                                        className="form-input"
                                    />
                                </div>

                                <div className="form-group">
                                    <label htmlFor="menuDescription">Description</label>
                                    <textarea
                                        id="menuDescription"
                                        value={description}
                                        onChange={(e) => setDescription(e.target.value)}
                                        placeholder="e.g., Freshly made with chef special spices"
                                        className="form-input"
                                        rows={3}
                                    />
                                </div>

                                {!isSpecialCategory && (
                                    <>
                                        <div className="form-group">
                                            <label htmlFor="halfPrice">Half Price (Optional)</label>
                                            <input
                                                type="number"
                                                id="halfPrice"
                                                value={halfPrice}
                                                onChange={(e) => setHalfPrice(e.target.value)}
                                                placeholder="Enter half price"
                                                min="0"
                                                step="0.01"
                                                className="form-input"
                                            />
                                        </div>
                                        <div className="form-group">
                                            <label htmlFor="price">Full Price</label>
                                            <input
                                                type="number"
                                                id="price"
                                                value={price}
                                                onChange={(e) => setPrice(e.target.value)}
                                                placeholder="Enter full price"
                                                min="0"
                                                step="0.01"
                                                className="form-input"
                                                required
                                            />
                                        </div>
                                    </>
                                )}

                                {isSpecialCategory && (
                                    <div className="info-note">
                                        <Info className="note-icon" />
                                        <p className="note-text">
                                            This is a special category. Individual item prices are not required.
                                        </p>
                                    </div>
                                )}
                            </div>

                            {/* Action Buttons */}
                            <div className="form-actions">
                                {selectedItem ? (
                                    <>
                                        <button className="action-btn primary-btn" onClick={handleUpdateMenuItem}>
                                            <Check className="button-icon" />
                                            Update Item
                                        </button>
                                        <button className="action-btn delete-btn" onClick={handleDeleteMenuItem}>
                                            <Trash2 className="button-icon" />
                                            Delete
                                        </button>
                                        <button className="action-btn secondary-btn" onClick={resetForm}>
                                            Cancel
                                        </button>
                                    </>
                                ) : (
                                    <button className="action-btn primary-btn" onClick={handleAddMenuItem}>
                                        <Check className="button-icon" />
                                        Add Menu Item
                                    </button>
                                )}
                            </div>

                            {/* Info Box */}
                            <div className="info-box">
                                <div className="info-header">
                                    <Info className="info-icon" />
                                    <h4 className="info-title">Tips</h4>
                                </div>
                                <div className="info-content">
                                    <ul className="info-list">
                                        <li>Drag items to reorder them</li>
                                        <li>Click an item to edit its details</li>
                                        <li>Leave half price blank for single pricing</li>
                                        <li>Special categories don't need item prices</li>
                                    </ul>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
};

export default AddMenu;
