import React, { useState, useEffect } from 'react';
import { Upload, Trash2, Check, AlertCircle, Eye, EyeOff, Image as ImageIcon, Info, ChevronLeft, Edit2, Plus } from 'lucide-react';
import '../css/addCategory.css';
import Navbar from '../components/Navbar';
import api from '../services/api';
import Modal from '../components/Modal';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';

const axios = api;

const AddCategory = () => {
    const [categories, setCategories] = useState([]);
    const [selectedCategory, setSelectedCategory] = useState(null);
    const [categoryName, setCategoryName] = useState('');
    const [special, setSpecial] = useState(false);
    const [specialPrice, setSpecialPrice] = useState('');
    const [categoryImage, setCategoryImage] = useState(null);
    const [imagePreview, setImagePreview] = useState(null);
    const [email, setEmail] = useState('');
    const [token, setToken] = useState(localStorage.getItem('accessToken') || '');
    const [showModal, setShowModal] = useState(false);
    const [modalMessage, setModalMessage] = useState('');
    const [activeStatus, setActiveStatus] = useState(null);
    const [message, setMessage] = useState({ type: '', text: '' });
    const [viewMode, setViewMode] = useState('list'); // 'list', 'add', 'edit'

    useEffect(() => {
        if (token) {
            fetchUserDetails();
            fetchActiveStatus();
        }
    }, [token]);

    const fetchUserDetails = async () => {
        if (!token) return;
        try {
            const response = await axios.get(`${import.meta.env.VITE_BACKEND_URL}/api/category/user`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setEmail(response.data.email);
        } catch (error) {
            console.error('Error fetching user details:', error);
        }
    };

    const fetchActiveStatus = async () => {
        if (!token) return;
        try {
            const response = await axios.get(`${import.meta.env.VITE_BACKEND_URL}/api/profile/status`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setActiveStatus(response.data.active_status);
        } catch (error) {
            console.error('Error fetching active status:', error);
        }
    };

    useEffect(() => {
        if (email) {
            fetchCategories(email);
        }
    }, [email]);

    const fetchCategories = async (email) => {
        if (!token) return;
        try {
            const response = await axios.get(`${import.meta.env.VITE_BACKEND_URL}/api/category/${email}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            const rawData = response.data;
            if (!Array.isArray(rawData)) return;
            const normalizedCategories = rawData.map(cat => ({
                ...cat,
                show_category: Number(cat.show_category),
                special: Number(cat.special)
            }));
            setCategories(normalizedCategories);
        } catch (error) {
            console.error('Error fetching categories:', error);
            setMessage({ type: 'error', text: 'Failed to load categories' });
        }
    };

    const handleTogglePublish = async (category, e) => {
        e.stopPropagation();
        try {
            const response = await axios.get(`${import.meta.env.VITE_BACKEND_URL}/api/subscription/plan`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (String(response.data?.status || '').toLowerCase() === 'expired') {
                setModalMessage("Your subscription has ended ❌. Renew now to continue enjoying our services.");
                setShowModal(true);
                return;
            }
        } catch (err) {
            console.error('Error checking subscription status:', err);
        }
        const newStatus = category.show_category === 1 ? 0 : 1;
        try {
            const response = await axios.post(
                `${import.meta.env.VITE_BACKEND_URL}/api/category/toggle-publish`,
                { categoryid: category.categoryid, show_category: newStatus },
                { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } }
            );
            if (response.data.message) {
                setCategories(prev =>
                    prev.map(cat => (cat.categoryid === category.categoryid ? { ...cat, show_category: newStatus } : cat))
                );
            } else {
                throw new Error(response.data.message || 'Toggle failed');
            }
        } catch (error) {
            if (error.response && error.response.status === 403) {
                setModalMessage('Your subscription has ended ❌. Renew now to continue enjoying our services.');
                setShowModal(true);
            } else {
                setMessage({ type: 'error', text: `Error: ${error.response?.data?.message || error.message}` });
            }
            fetchCategories(email);
        }
    };

    const handleImageUpload = (e) => {
        const file = e.target.files[0];
        if (file) {
            if (file.size > 3 * 1024 * 1024) {
                setModalMessage('Size limit exceeded: Please select an image smaller than 3MB.');
                setShowModal(true);
                return;
            }
            setCategoryImage(file);
            setImagePreview(URL.createObjectURL(file));
        }
    };

    const handleAddCategory = async () => {
        if (!categoryName) {
            setMessage({ type: 'error', text: 'Category name is required' });
            return;
        }
        const formData = new FormData();
        formData.append('email', email);
        formData.append('categoryid', Date.now());
        formData.append('categories', categoryName);
        formData.append('special', special ? 1 : 0);
        formData.append('total_price', specialPrice || 0);
        formData.append('show_category', 0);
        if (categoryImage) formData.append('category_image', categoryImage);

        try {
            const response = await axios.post(`${import.meta.env.VITE_BACKEND_URL}/api/category`, formData, {
                headers: { Authorization: `Bearer ${token}` },
                timeout: 300000
            });
            setMessage({ type: 'success', text: 'Category added successfully!' });
            fetchCategories(email);
            resetForm();
            setViewMode('list');
        } catch (error) {
            setMessage({ type: 'error', text: 'Failed to add category' });
            console.error('Error adding category:', error);
        }
    };

    const handleDeleteCategory = async (categoryid) => {
        try {
            await axios.post(`${import.meta.env.VITE_BACKEND_URL}/api/category/delete`, { categoryid }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setMessage({ type: 'success', text: 'Category deleted successfully!' });
            fetchCategories(email);
            resetForm();
            setViewMode('list');
        } catch (error) {
            console.error('Error deleting category:', error);
            setMessage({ type: 'error', text: 'Failed to delete category' });
        }
    };

    const handleUpdateCategory = async () => {
        if (!categoryName) return;
        const formData = new FormData();
        formData.append('categoryid', selectedCategory.categoryid);
        formData.append('categories', categoryName);
        formData.append('special', special ? 1 : 0);
        formData.append('total_price', specialPrice || 0);
        if (categoryImage) formData.append('category_image', categoryImage);

        try {
            await axios.post(`${import.meta.env.VITE_BACKEND_URL}/api/category/update`, formData, {
                headers: { Authorization: `Bearer ${token}` },
                timeout: 300000
            });
            setMessage({ type: 'success', text: 'Category updated successfully!' });
            fetchCategories(email);
            resetForm();
            setViewMode('list');
        } catch (error) {
            console.error('Error updating category:', error);
            setMessage({ type: 'error', text: 'Failed to update category' });
        }
    };

    const handleSelectCategory = (category) => {
        setSelectedCategory(category);
        setCategoryName(category.categories);
        setSpecial(Boolean(Number(category.special)));
        setSpecialPrice(category.special === 1 ? category.total_price || '' : '');
        if (category.category_image) {
            setImagePreview(`${import.meta.env.VITE_BACKEND_URL}/uploads/categories/${category.category_image}`);
        } else {
            setImagePreview(null);
        }
        setViewMode('edit');
    };

    const resetForm = () => {
        setSelectedCategory(null);
        setCategoryName('');
        setSpecial(false);
        setCategoryImage(null);
        setSpecialPrice('');
        setImagePreview(null);
    };

    const onDragEnd = async (result) => {
        if (!result.destination) return;

        const reordered = Array.from(categories);
        const [removed] = reordered.splice(result.source.index, 1);
        reordered.splice(result.destination.index, 0, removed);

        setCategories(reordered);

        const orderData = reordered.map((cat, index) => ({
            categoryid: cat.categoryid,
            order: index + 1
        }));

        try {
            await axios.post(`${import.meta.env.VITE_BACKEND_URL}/api/category/reorder`, orderData, {
                headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
            });
        } catch (error) {
            console.error('Error updating category order:', error);
            setMessage({ type: 'error', text: 'Failed to update category order' });
            fetchCategories(email);
        }
    };

    const triggerFileInput = () => {
        document.getElementById('categoryImageInput').click();
    };

    const handleBackToList = () => {
        resetForm();
        setViewMode('list');
    };

    const handleAddNewCategory = () => {
        resetForm();
        setViewMode('add');
    };

    // Desktop View (unchanged)
    const renderDesktopView = () => (
        <div className="add-category-container">
            {/* Left Section - Categories List */}
            <div className="add-category-left">
                <div className="categories-list-section">
                    <div className="categories-header">
                        <h2 className="categories-title">Your Categories</h2>
                        <p className="categories-subtitle">Drag to reorder • Click to edit</p>
                    </div>
                    
                    <div className="categories-scroll">
                        <DragDropContext onDragEnd={onDragEnd}>
                            <Droppable droppableId="categories-droppable" direction="vertical">
                                {(provided) => (
                                    <div
                                        ref={provided.innerRef}
                                        {...provided.droppableProps}
                                        className="categories-droppable"
                                    >
                                        {categories.length === 0 ? (
                                            <div className="empty-state">
                                                <ImageIcon className="empty-icon" />
                                                <p className="empty-text">No categories yet</p>
                                                <span className="empty-hint">Add your first category →</span>
                                            </div>
                                        ) : (
                                            categories.map((category, index) => (
                                                <Draggable
                                                    key={String(category.categoryid)}
                                                    draggableId={String(category.categoryid)}
                                                    index={index}
                                                >
                                                    {(provided, snapshot) => (
                                                        <div
                                                            ref={provided.innerRef}
                                                            {...provided.draggableProps}
                                                            {...provided.dragHandleProps}
                                                            className={`category-item ${selectedCategory && selectedCategory.categoryid === category.categoryid ? 'selected' : ''} ${category.special === 1 ? 'special' : ''}`}
                                                            onClick={() => handleSelectCategory(category)}
                                                            style={{
                                                                ...provided.draggableProps.style,
                                                                boxShadow: snapshot.isDragging ? "0 8px 24px rgba(255, 107, 53, 0.3)" : ""
                                                            }}
                                                        >
                                                            <div className="category-image-container">
                                                                {category.category_image ? (
                                                                    <img
                                                                        src={`${import.meta.env.VITE_BACKEND_URL}/uploads/categories/${category.category_image}`}
                                                                        alt={category.categories}
                                                                        className="category-image"
                                                                        onError={(e) => {
                                                                            e.target.src = `${import.meta.env.VITE_BACKEND_URL}/uploads/default.png`;
                                                                        }}
                                                                    />
                                                                ) : (
                                                                    <div className="category-image-placeholder">
                                                                        <ImageIcon />
                                                                    </div>
                                                                )}
                                                                {category.special === 1 && category.total_price > 0 && (
                                                                    <div className="category-price-badge">
                                                                        ₹{category.total_price}
                                                                    </div>
                                                                )}
                                                            </div>
                                                            <div className="category-item-content">
                                                                <div className="category-name">{category.categories}</div>
                                                                <button
                                                                    className={`publish-toggle ${Number(category.show_category) === 1 ? 'published' : ''}`}
                                                                    onClick={(e) => handleTogglePublish(category, e)}
                                                                >
                                                                    {Number(category.show_category) === 1 ? (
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
            <div className="add-category-right">
                {renderFormContent()}
            </div>
        </div>
    );

    // Mobile View (new)
    const renderMobileView = () => {
        if (viewMode === 'list') {
            return (
                <div className="mobile-category-view">
                    <div className="mobile-list-header">
                        <h2 className="list-title">Select Category</h2>
                        <button className="add-icon-btn" onClick={handleAddNewCategory}>
                            <Plus className="add-icon" />
                        </button>
                    </div>
                    
                    <div className="mobile-category-list">
                        {categories.length === 0 ? (
                            <div className="mobile-empty-state">
                                <ImageIcon className="empty-icon" />
                                <p className="empty-text">No categories yet</p>
                                <button className="empty-add-btn" onClick={handleAddNewCategory}>
                                    <Plus className="btn-icon" />
                                    Add Your First Category
                                </button>
                            </div>
                        ) : (
                            categories.map((category) => (
                                <div
                                    key={category.categoryid}
                                    className="mobile-category-card"
                                    onClick={() => handleSelectCategory(category)}
                                >
                                    <div className="mobile-category-image">
                                        {category.category_image ? (
                                            <img
                                                src={`${import.meta.env.VITE_BACKEND_URL}/uploads/categories/${category.category_image}`}
                                                alt={category.categories}
                                                onError={(e) => {
                                                    e.target.src = `${import.meta.env.VITE_BACKEND_URL}/uploads/default.png`;
                                                }}
                                            />
                                        ) : (
                                            <div className="mobile-image-placeholder">
                                                <ImageIcon />
                                            </div>
                                        )}
                                    </div>
                                    <div className="mobile-category-info">
                                        <h3 className="mobile-category-name">{category.categories}</h3>
                                        {category.special === 1 && category.total_price > 0 && (
                                            <span className="mobile-price-tag">₹{category.total_price}</span>
                                        )}
                                        <button
                                            className={`mobile-publish-badge ${Number(category.show_category) === 1 ? 'published' : 'unpublished'}`}
                                            onClick={(e) => handleTogglePublish(category, e)}
                                        >
                                            {Number(category.show_category) === 1 ? (
                                                <>
                                                    <Eye className="badge-icon" />
                                                    Published
                                                </>
                                            ) : (
                                                <>
                                                    <EyeOff className="badge-icon" />
                                                    Unpublished
                                                </>
                                            )}
                                        </button>
                                    </div>
                                    <ChevronLeft className="card-arrow" />
                                </div>
                            ))
                        )}
                    </div>
                </div>
            );
        }

        if (viewMode === 'add' || viewMode === 'edit') {
            return (
                <div className="mobile-category-view">
                    <div className="mobile-form-header">
                        <button className="back-btn" onClick={handleBackToList}>
                            <ChevronLeft className="back-icon" />
                            Back
                        </button>
                        <h2 className="form-title">{viewMode === 'edit' ? 'Edit Category' : 'Add Category'}</h2>
                    </div>
                    
                    <div className="mobile-form-content">
                        {renderFormContent()}
                    </div>
                </div>
            );
        }
    };

    // Form Content (shared between desktop and mobile)
    const renderFormContent = () => (
        <div className="form-wrapper">
            <div className="form-header desktop-only">
                <h1>{selectedCategory ? 'Edit Category' : 'Add Category'}</h1>
                <p className="form-description">
                    {selectedCategory ? 'Update category details or delete it' : 'Create a new category for your menu'}
                </p>
            </div>

            {/* Form Fields */}
            <div className="form-fields">
                <div className="form-group">
                    <label htmlFor="categoryName">Category Name</label>
                    <input
                        type="text"
                        id="categoryName"
                        value={categoryName}
                        onChange={(e) => setCategoryName(e.target.value)}
                        placeholder="e.g., Appetizers, Main Course"
                        className="form-input"
                    />
                </div>

                <div className="checkbox-group">
                    <label className="checkbox-label">
                        <input
                            type="checkbox"
                            checked={!!special}
                            onChange={(e) => setSpecial(e.target.checked)}
                            className="checkbox-input"
                        />
                        <span>Mark as Special Category</span>
                    </label>
                </div>

                {special && (
                    <div className="form-group">
                        <label htmlFor="specialPrice">Special Price</label>
                        <input
                            type="number"
                            id="specialPrice"
                            value={specialPrice}
                            onChange={(e) => setSpecialPrice(e.target.value)}
                            placeholder="Enter price"
                            min="0"
                            step="0.01"
                            className="form-input"
                        />
                    </div>
                )}

                <div className="form-group">
                    <label>Category Image</label>
                    <input
                        type="file"
                        id="categoryImageInput"
                        accept="image/*"
                        onChange={handleImageUpload}
                        style={{ display: 'none' }}
                    />
                    
                    {imagePreview ? (
                        <div className="image-preview-wrapper">
                            <img src={imagePreview} alt="Preview" className="image-preview" />
                            <button 
                                className="change-image-btn" 
                                onClick={triggerFileInput}
                                type="button"
                            >
                                Change Image
                            </button>
                        </div>
                    ) : (
                        <button 
                            className="upload-image-btn" 
                            onClick={triggerFileInput}
                            type="button"
                        >
                            <Upload className="button-icon" />
                            Choose Image
                        </button>
                    )}
                </div>
            </div>

            {/* Action Buttons */}
            <div className="form-actions">
                {selectedCategory ? (
                    <>
                        <button className="action-btn primary-btn" onClick={handleUpdateCategory}>
                            <Check className="button-icon" />
                            Update Category
                        </button>
                        <button className="action-btn delete-btn" onClick={() => handleDeleteCategory(selectedCategory.categoryid)}>
                            <Trash2 className="button-icon" />
                            Delete
                        </button>
                        <button className="action-btn secondary-btn mobile-only" onClick={handleBackToList}>
                            <ChevronLeft className="button-icon" />
                            Cancel
                        </button>
                        <button className="action-btn secondary-btn desktop-only" onClick={resetForm}>
                            Cancel
                        </button>
                    </>
                ) : (
                    <button className="action-btn primary-btn" onClick={handleAddCategory}>
                        <Check className="button-icon" />
                        Add Category
                    </button>
                )}
            </div>

            {/* Info Box */}
            <div className="info-box desktop-only">
                <div className="info-header">
                    <Info className="info-icon" />
                    <h4 className="info-title">Tips</h4>
                </div>
                <div className="info-content">
                    <ul className="info-list">
                        <li>Drag categories to reorder them</li>
                        <li>Click a category to edit its details</li>
                        <li>Image size limit: 3MB</li>
                        <li>Use special categories for combos</li>
                    </ul>
                </div>
            </div>
        </div>
    );

    return (
        <>
            <Navbar />
            <div className="add-category-wrapper">
                {/* Desktop View */}
                <div className="desktop-view">
                    {renderDesktopView()}
                </div>

                {/* Mobile View */}
                <div className="mobile-view">
                    {renderMobileView()}
                </div>
            </div>

            {showModal && (
                <Modal
                    isVisible={showModal}
                    message={modalMessage}
                    onClose={() => setShowModal(false)}
                />
            )}
        </>
    );
};

export default AddCategory;