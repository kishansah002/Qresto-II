import React, { useState, useEffect, useRef } from 'react';
import '../css/addCategory.css';
import Navbar from '../components/Navbar';
import axios from 'axios';
import Username from '../components/Username';

const App = () => {
    const [categories, setCategories] = useState([]);
    const [selectedCategory, setSelectedCategory] = useState(null);
    const [categoryName, setCategoryName] = useState('');
    const [special, setSpecial] = useState(false);
    const [email, setEmail] = useState('');
    const [token, setToken] = useState(localStorage.getItem('token') || '');
    const containerRef = useRef(null);
    const categoriesListRef = useRef(null); // New ref for categories list
    const formRef = useRef(null); // New ref for form elements

    useEffect(() => {
        console.log('Token on mount:', token);
        if (token) {
            fetchUserDetails();
        } else {
            console.log('Token is missing.');
        }
    }, [token]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            console.log('Click detected:', event.target);
            console.log('Container reference:', containerRef.current);
            console.log('Categories list reference:', categoriesListRef.current);
            console.log('Form reference:', formRef.current);

            if (
                (categoriesListRef.current && categoriesListRef.current.contains(event.target)) ||
                (formRef.current && formRef.current.contains(event.target))
            ) {
                console.log('Clicked inside the container, categories list, or form.');
            } else {
                console.log('Clicked outside the container, categories list, and form, resetting form...');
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
            const response = await axios.get('http://localhost:3000/api/category/user', {
                headers: { Authorization: `Bearer ${token}` }
            });
            const { email } = response.data;
            setEmail(email);
            console.log('Email set to:', email);
            fetchCategories(email);
        } catch (error) {
            console.error('Error fetching user details:', error);
        }
    };

    const fetchCategories = async (email) => {
        if (!token) {
            console.log('Token is missing.');
            return;
        }
        try {
            console.log('Fetching categories for email:', email);
            const response = await axios.get(`http://localhost:3000/api/category/${email}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            console.log('Fetched Categories:', response.data);
            setCategories(response.data);
        } catch (error) {
            console.error('Error fetching categories:', error);
        }
    };

    const handleAddCategory = async () => {
        if (!categoryName) {
            console.log('Category name is required.');
            return;
        }
        const newCategoryId = Date.now();
        const newCategory = { categoryid: newCategoryId, categories: categoryName, special };
        try {
            const requestData = {
                email,
                categoryid: newCategoryId,
                categories: categoryName,
                special
            };
            console.log('Request Data for Adding:', requestData);

            await axios.post('http://localhost:3000/api/category', requestData, {
                headers: { Authorization: `Bearer ${token}` }
            });
            fetchCategories(email);
            resetForm();
        } catch (error) {
            console.error('Error adding category:', error);
        }
    };

    const handleDeleteCategory = async (categoryid) => {
        try {
            const requestData = { categoryid: categoryid };
            console.log('Request Data for Deleting:', requestData);

            await axios.post('http://localhost:3000/api/category/delete', requestData, {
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
        try {
            const requestData = {
                categoryid: selectedCategory.categoryid,
                categories: categoryName,
                special
            };
            console.log('Request Data for Updating:', requestData);

            await axios.post('http://localhost:3000/api/category/update', requestData, {
                headers: { Authorization: `Bearer ${token}` }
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
        setSpecial(category.special);
    };

    const resetForm = () => {
        console.log('Resetting form...');
        setSelectedCategory(null);
        setCategoryName('');
        setSpecial(false);
    };

    return (
        <div id="addcategory-section">
            <Navbar />
            <Username />
            <div className="add-category-container" ref={formRef}>
                <h2>Add New Category</h2>
                <div className="form-group" >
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
                    <label htmlFor="special">Special:</label>
                    <input
                        type="checkbox"
                        id="special"
                        checked={special}
                        onChange={(e) => setSpecial(e.target.checked)}
                    />
                </div>
                {selectedCategory ? (
                    <>
                        <button onClick={handleUpdateCategory}>Update</button>
                        <button onClick={() => handleDeleteCategory(selectedCategory.categoryid)}>Delete</button>
                    </>
                ) : (
                    <button onClick={handleAddCategory}>Add</button>
                )}
                <div className="category-list" ref={categoriesListRef}>
                    {Array.isArray(categories) && categories.map(category => (
                        <div
                            key={category.categoryid}
                            onClick={() => handleSelectCategory(category)}
                            style={{
                                backgroundColor: selectedCategory && selectedCategory.categoryid === category.categoryid ? 'skyblue' : category.special ? 'green' : 'white',
                                color: category.special ? 'white' : 'black'
                            }}
                        >
                            {category.categories}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

export default App;
