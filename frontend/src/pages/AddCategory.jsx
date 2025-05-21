import React, { useState, useEffect, useRef } from 'react';
import { FaUpload, FaEye, FaEyeSlash } from 'react-icons/fa';
import '../css/addCategory.css';
import Navbar from '../components/Navbar';
import axios from 'axios';
import Modal from '../components/Modal';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';

const App = () => {
    const [categories, setCategories] = useState([]);
    const [selectedCategory, setSelectedCategory] = useState(null);
    const [categoryName, setCategoryName] = useState('');
    const [special, setSpecial] = useState(false);
    const [specialPrice, setSpecialPrice] = useState('');
    const [categoryImage, setCategoryImage] = useState(null);
    const [imagePreview, setImagePreview] = useState(null);
    const [email, setEmail] = useState('');
    const [token, setToken] = useState(localStorage.getItem('token') || '');
    const [showModal, setShowModal] = useState(false);
    const [modalMessage, setModalMessage] = useState('');
    const [activeStatus, setActiveStatus] = useState(null);
    const containerRef = useRef(null);
    const categoriesListRef = useRef(null);
    const formRef = useRef(null);

    useEffect(() => {
        if (token) {
            fetchUserDetails();
            fetchActiveStatus();
        }
    }, [token]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            const target = event.target;
            const clickedInsideForm = formRef.current && formRef.current.contains(target);
            const clickedInsideList = categoriesListRef.current && categoriesListRef.current.contains(target);
            const isNavbarOrButtonOrLink =
                target.closest('nav') ||
                target.tagName === 'BUTTON' ||
                target.tagName === 'A';

            if (!(clickedInsideForm || clickedInsideList || isNavbarOrButtonOrLink)) {
                resetForm();
            }
        };

        document.addEventListener('click', handleClickOutside);
        return () => {
            document.removeEventListener('click', handleClickOutside);
        };
    }, []);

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
            alert('Failed to load categories. Check console for details.');
        }
    };

    const handleTogglePublish = async (category) => {
        if (activeStatus === 0) {
            setModalMessage("Your subscription has ended ❌. Renew now to continue enjoying our services.");
            setShowModal(true);
            return;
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
                alert(`Error: ${error.response?.data?.message || error.message}`);
            }
            fetchCategories(email);
        }
    };

const handleImageUpload = (e) => {
        const file = e.target.files[0];
        if (file) {
            if (file.size > 3 * 1024 * 1024) { // 2MB size limit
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
            alert('Category name is required.');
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
                headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' },
                timeout: 300000
            });
            alert('Category added successfully!');
            fetchCategories(email);
            resetForm();
        } catch (error) {
            alert('Failed to add category. Check console for details.');
            console.error('Error adding category:', error);
        }
    };

    const handleDeleteCategory = async (categoryid) => {
        try {
            await axios.post(`${import.meta.env.VITE_BACKEND_URL}/api/category/delete`, { categoryid }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            fetchCategories(email);
            resetForm();
        } catch (error) {
            console.error('Error deleting category:', error);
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
                headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' },
                timeout: 300000
            });
            fetchCategories(email);
            resetForm();
        } catch (error) {
            console.error('Error updating category:', error);
        }
    };

    const handleSelectCategory = (category) => {
        setSelectedCategory(category);
        setCategoryName(category.categories);
        setSpecial(Boolean(Number(category.special)));
        setSpecialPrice(category.special === 1 ? category.total_price || '' : '');
    };

    const resetForm = () => {
        setSelectedCategory(null);
        setCategoryName('');
        setSpecial(false);
        setCategoryImage(null);
        setSpecialPrice('');
    };

    // Drag and Drop handlers
    const onDragEnd = async (result) => {
        if (!result.destination) return;

        const reordered = Array.from(categories);
        const [removed] = reordered.splice(result.source.index, 1);
        reordered.splice(result.destination.index, 0, removed);

        setCategories(reordered);

        // Prepare order data to send to backend
        const orderData = reordered.map((cat, index) => ({
            categoryid: cat.categoryid,
            order: index + 1
        }));

        try {
            await axios.post(`${import.meta.env.VITE_BACKEND_URL}/api/category/reorder`, orderData, {
                headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
            });
            console.log("Categories reordered successfully");
        } catch (error) {
            console.error('Error updating category order:', error);
            alert('Failed to update category order. Please try again.');
            fetchCategories(email); // revert to server order on failure
        }
    };

    return (
        <div id="addcategory-section" ref={containerRef}>
            <Navbar />
            <div className="add-category-container" ref={formRef}>
                <h2>Add New Category</h2>
                <div className="form-group">
                    <label htmlFor="categoryName">Category Name:</label>
                    <input
                        type="text"
                        id="categoryName"
                        value={categoryName}
                        onChange={(e) => setCategoryName(e.target.value)}
                        required
                    />
                </div>
                <div className="special-group">
                    <label htmlFor="special" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        Special:
                        <input
                            type="checkbox"
                            id="special"
                            checked={!!special}
                            onChange={(e) => setSpecial(e.target.checked)}
                        />
                    </label>
                </div>
                {special && (
                    <div className="form-group">
                        <label htmlFor="specialPrice">Special Price:</label>
                        <input
                            type="number"
                            id="specialPrice"
                            value={specialPrice}
                            onChange={(e) => setSpecialPrice(e.target.value)}
                            min="0"
                            step="0.01"
                            required
                        />
                    </div>
                )}
                <div className="image-upload-group">
                    <label htmlFor="categoryImage">Category Image:</label>
                    <div className="image-upload-container">
                        {!categoryImage ? (
                            <label className="upload-btn" htmlFor="categoryImage" style={{ cursor: 'pointer' }}>
                                Choose Image
                                <input
                                    type="file"
                                    id="categoryImage"
                                    accept="image/*"
                                    onChange={handleImageUpload}
                                    style={{ display: 'none' }}
                                />
                            </label>
                        ) : (
                            <div className="uploaded-image-name">{categoryImage.name}</div>
                        )}
                    </div>
                </div>
                {selectedCategory ? (
                    <>
                        <button onClick={handleUpdateCategory}>Update</button>
                        <button onClick={() => handleDeleteCategory(selectedCategory.categoryid)}>Delete</button>
                    </>
                ) : (
                    <button onClick={handleAddCategory}>Add</button>
                )}
            </div>
            <div className="category-list" ref={categoriesListRef}>
                <h3 style={{ color: ' rgb(255, 106, 51)' }}>Categories</h3>
                <h5 id='drag-drop-message'>Reorder the sequence by dragging and dropping items...</h5>
                <DragDropContext onDragEnd={onDragEnd}>
                    <Droppable droppableId="categories-droppable" direction="vertical">
                        {(provided) => (
                            <div
                                ref={provided.innerRef}
                                {...provided.droppableProps}
                                // style={{ display: 'flex', flexWrap: 'wrap', gap: '20px' }}
                            >
                                {categories.map((category, index) => (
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
                                                    userSelect: 'none',
                                                    boxShadow: snapshot.isDragging ? "0 0 10px rgba(0,0,0,0.5)" : "none",
                                                    cursor: 'grab',
                                                    OverflowY: 'auto',
                                                    ...provided.draggableProps.style,
                                                }}
                                            >
                                                <div className="category-image-container" style={{ position: 'relative' }}>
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
                                                        <div className="category-image-placeholder">No Image</div>
                                                    )}
                                                    {category.special === 1 && category.total_price > 0 && (
                                                        <div
                                                            className="category-price"
                                                            style={{
                                                                color: 'black',
                                                                fontSize: '0.9em',
                                                                marginTop: '4px',
                                                                position: 'absolute',
                                                                bottom: '-5px',
                                                                left: '50%',
                                                                transform: 'translateX(-50%)',
                                                                backgroundColor: 'white',
                                                                padding: '2px 6px',
                                                                borderRadius: '4px',
                                                                boxShadow: '0 0 3px rgba(0,0,0,0.3)',
                                                            }}
                                                        >
                                                            {'₹' + category.total_price}
                                                        </div>
                                                    )}
                                                </div>
                                                <div className="category-item-content">
                                                    <div className="category-name">{category.categories}</div>
                                                    <button
                                                        className={`publish-btn ${Number(category.show_category) === 1 ? 'published' : ''}`}
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleTogglePublish(category);
                                                        }}
                                                    >
                                                        {Number(category.show_category) === 1 ? 'Unpublish' : 'Publish'}
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                    </Draggable>
                                ))}
                                {provided.placeholder}
                            </div>
                        )}
                    </Droppable>
                </DragDropContext>

            </div>
            {showModal && (
                <Modal
                    isVisible={showModal}
                    message={modalMessage}
                    onClose={() => setShowModal(false)}
                />
            )}
        </div>
    );
};

export default App;
