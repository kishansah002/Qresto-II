import React, { useState, useEffect, useRef } from 'react';
import { FaUpload, FaEye, FaEyeSlash } from 'react-icons/fa';
import '../css/addCategory.css';
import Navbar from '../components/Navbar';
import axios from 'axios';
import Modal from '../components/Modal';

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
    const [activeStatus, setActiveStatus] = useState(null); // New state for activeStatus
    const containerRef = useRef(null);
    const categoriesListRef = useRef(null); // New ref for categories list
    const formRef = useRef(null); // New ref for form elements

    useEffect(() => {
        console.log('Token on mount:', token);
        if (token) {
            fetchUserDetails();
            fetchActiveStatus(); // Fetch activeStatus on mount
        } else {
            console.log('Token is missing.');
        }
    }, [token]);

    // Removed document click event listener to fix navigation issue
    useEffect(() => {
        const handleClickOutside = (event) => {
            console.log('Click detected:', event.target);
            console.log('Container reference:', containerRef.current);
            console.log('Categories list reference:', categoriesListRef.current);
            console.log('Form reference:', formRef.current);

            const target = event.target;

            const clickedInsideForm = formRef.current && formRef.current.contains(target);
            const clickedInsideList = categoriesListRef.current && categoriesListRef.current.contains(target);

            // Ignore clicks on navbar, buttons, or links
            const isNavbarOrButtonOrLink =
                target.closest('nav') ||
                target.tagName === 'BUTTON' ||
                target.tagName === 'A';

            if (clickedInsideForm || clickedInsideList || isNavbarOrButtonOrLink) {
                console.log('Clicked inside form/list or on navbar/button/link - no reset.');
            } else {
                console.log('Clicked outside valid areas - resetting form.');
                resetForm();
            }

        };

        document.addEventListener('click', handleClickOutside);
        console.log('Event listener added for click.');

        return () => {
            document.removeEventListener('click', handleClickOutside);
            console.log('Event listener removed for click.');
        };
    }, []);

    const fetchUserDetails = async () => {
        if (!token) {
            console.log('Token is missing.');
            return;
        }
        try {
            console.log('Fetching user details with token:', token);
            const response = await axios.get(`${import.meta.env.VITE_BACKEND_URL}/api/category/user`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            const { email } = response.data;
            setEmail(email); // just set it here
            console.log('Email set to:', email);
        } catch (error) {
            console.error('Error fetching user details:', error);
        }
    };

    const fetchActiveStatus = async () => {
        if (!token) {
            console.log('Token is missing.');
            return;
        }
        try {
            const response = await axios.get(`${import.meta.env.VITE_BACKEND_URL}/api/profile/status`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            const { active_status } = response.data;
            setActiveStatus(active_status);
            console.log('Active status set to:', active_status);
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
        if (!token) {
            console.warn('❌ Token is missing. Cannot fetch categories.');
            return;
        }

        try {
            console.log(`📩 Fetching categories for email: ${email}`);
            const response = await axios.get(`${import.meta.env.VITE_BACKEND_URL}/api/category/${email}`, {
                headers: { Authorization: `Bearer ${token}` }
            });

            const rawData = response.data;
            console.log('📥 Raw Categories Response:', rawData);

            if (!Array.isArray(rawData)) {
                console.error('⚠️ Unexpected data format. Expected an array.');
                return;
            }

            // Convert show_category and special to integers directly during normalization
            const normalizedCategories = rawData.map(cat => {
                return {
                    ...cat,
                    show_category: Number(cat.show_category),  // Ensure number format
                    special: Number(cat.special)               // Ensure number format
                };
            });

            setCategories(normalizedCategories);
            console.log('✅ Categories updated in state.');
        } catch (error) {
            console.error('🔥 Error fetching categories:', error);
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
        console.log(`Toggling category ${category.categoryid} to ${newStatus === 1 ? 'published' : 'unpublished'}`);

        try {
            const response = await axios.post(
                `${import.meta.env.VITE_BACKEND_URL}/api/category/toggle-publish`,
                {
                    categoryid: category.categoryid,
                    show_category: newStatus
                },
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    }
                }
            );
            console.log('Toggle API response:', response.data);
            if (response.data.message) {
                // Directly update the category in the local state without re-fetching all categories
                setCategories(prevCategories =>
                    prevCategories.map(cat =>
                        cat.categoryid === category.categoryid ? { ...cat, show_category: newStatus } : cat
                    )
                );
                console.log('Category updated directly in state.');
            } else {
                throw new Error(response.data.message || 'Toggle failed');
            }
        } catch (error) {
            console.error('Toggle error:', error);
            if (error.response && error.response.status === 403) {
                // alert('Your subscription has expired, subscribe to continue.');
                setModalMessage('Your subscription has ended ❌. Renew now to continue enjoying our services.');
                setShowModal(true);
            } else {
                alert(`Error: ${error.response?.data?.message || error.message}`);
            }
            // Optionally refresh categories after toggle error
            fetchCategories(email);
        }
    };



    const handleImageUpload = (e) => {
        const file = e.target.files[0];
        if (file) {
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
        formData.append('special', special ? 1 : 0); // Convert boolean to integer
        formData.append('total_price', specialPrice || 0); // Add special price or 0
        formData.append('show_category', 0); // Default to unpublished
        if (categoryImage) {
            formData.append('category_image', categoryImage);
        }

        try {
            const response = await axios.post(`${import.meta.env.VITE_BACKEND_URL}/api/category`, formData, {
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'multipart/form-data'
                }
            });

            console.log('Category added successfully:', response.data);
            alert('Category added successfully!');
            fetchCategories(email);
            resetForm();
        } catch (error) {
            console.error('Error adding category:', error);
            if (error.response) {
                console.error('Server responded with:', error.response.data);
                alert(`Error: ${error.response.data.error || 'Failed to add category'}`);
            } else {
                alert('Network error - please check your connection');
            }
        }
    };

    const handleDeleteCategory = async (categoryid) => {
        try {
            const requestData = { categoryid: categoryid };
            console.log('Request Data for Deleting:', requestData);

            await axios.post(`${import.meta.env.VITE_BACKEND_URL}/api/category/delete`, requestData, {
                headers: { Authorization: `Bearer ${token}` }
            });

            fetchCategories(email);
            resetForm();
        } catch (error) {
            console.error('Error deleting category:', error);
        }
    };

    const handleUpdateCategory = async () => {
        if (!categoryName) {
            console.log('Category name is required.');
            return;
        }

        const formData = new FormData();
        formData.append('categoryid', selectedCategory.categoryid);
        formData.append('categories', categoryName);
        formData.append('special', special ? 1 : 0); // Convert boolean to integer
        formData.append('total_price', specialPrice || 0); // Add special price or 0
        if (categoryImage) {
            formData.append('category_image', categoryImage);
        }

        try {
            await axios.post(`${import.meta.env.VITE_BACKEND_URL}/api/category/update`, formData, {
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'multipart/form-data'
                }
            });
            fetchCategories(email);
            resetForm();
        } catch (error) {
            console.error('Error updating category:', error);
        }
    };

    const handleSelectCategory = (category) => {
        console.log('Selecting category:', category);
        setSelectedCategory(category);
        setCategoryName(category.categories);

        // Properly set the special state as a boolean
        setSpecial(Boolean(Number(category.special)));
        if (category.special === 1) {
            setSpecialPrice(category.total_price !== undefined ? category.total_price : '');
        } else {
            setSpecialPrice('');
        }
        console.log('Special value after selection:', Boolean(Number(category.special)));
    };


    const resetForm = () => {
        console.log('Resetting form...');
        setSelectedCategory(null);
        setCategoryName('');
        setSpecial(false);
        setCategoryImage(null);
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
                <div id='categoryList'>
                    {Array.isArray(categories) && categories.length > 0 ? (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '20px' }}>
                            {categories.map(category => (
                                <div
                                    key={category.categoryid}
                                    className={`category-item ${selectedCategory && selectedCategory.categoryid === category.categoryid ? 'selected' : ''} ${category.special === 1 ? 'special' : ''}`}
                                    onClick={() => handleSelectCategory(category)}
                                >
                                    <div className="category-image-container" style={{ position: 'relative' }}>
                                        {category.category_image ? (
                                            <img
                                                src={`${import.meta.env.VITE_BACKEND_URL}/uploads/categories/${category.category_image}`}
                                                alt={category.categories}
                                                className="category-image"
                                                onError={(e) => {
                                                    console.error('Image failed to load:', e.target.src);
                                                    e.target.src = `${import.meta.env.VITE_BACKEND_URL}/uploads/default.png`;
                                                }}
                                                onLoad={() => console.log('Image loaded successfully')}
                                            />
                                        ) : (
                                            <div className="category-image-placeholder">No Image</div>
                                        )}
                                        {category.special === 1 && category.total_price && category.total_price > 0 && (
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
                                                    boxShadow: '0 0 3px rgba(0,0,0,0.3)'
                                                }}
                                            >
                                                {'₹' + category.total_price}
                                            </div>
                                        )}
                                    </div>
                                    <div className="category-item-content">
                                        <div className="category-name">{category.categories}</div>
                                        <button
                                            className={`publish-btn ${Number(category.show_category) === 1 ? 'published' : ''}`}  // Force number comparison
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleTogglePublish(category);
                                            }}
                                        >
                                            {Number(category.show_category) === 1 ? 'Unpublish' : 'Publish'}
                                        </button>

                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div style={{ color: 'white' }}>No categories found</div>
                    )}
                </div>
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