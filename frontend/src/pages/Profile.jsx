import React, { useState, useEffect } from 'react';
import axios from 'axios';
import '../css/profile.css';
import { useNavigate, Link } from 'react-router-dom';
import Navbar from '../components/Navbar';

const Profile = () => {
    // Helper function to format date as DD-MM-YYYY
    const formatDate = (dateString) => {
        if (!dateString) return '';
        const date = new Date(dateString);
        if (isNaN(date)) return '';
        const day = String(date.getDate()).padStart(2, '0');
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const year = date.getFullYear();
        return `${day}-${month}-${year}`;
    };

    const [userData, setUserData] = useState({
        email: '',
        cafename: '',
        phone_number: '',
        address: '',
        signupDate: '',
        banner: '',
        enddate: ''
    });
    const [editMode, setEditMode] = useState(false);
    const [tempData, setTempData] = useState({});
    const navigate = useNavigate();

    useEffect(() => {
        const fetchProfile = async () => {
            try {
                const token = localStorage.getItem('token');
                const response = await axios.get(`${import.meta.env.VITE_BACKEND_URL}/api/profile`, {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                });
                console.log('API Response:', response.data); // Debug response
                
                setUserData(response.data);
                setTempData(response.data);
            } catch (error) {
                console.error('Profile Error:', {
                    message: error.message,
                    status: error.response?.status,
                    data: error.response?.data
                });
                
                if (error.response?.status === 401) {
                    localStorage.removeItem('token');
                    navigate('/login');
                }
            }
        };
        fetchProfile();
    }, []);

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setTempData(prev => ({
            ...prev,
            [name]: value
        }));
    };

    const handleSave = async () => {
        try {
            console.log('Saving profile data:', tempData);
            const response = await axios.put(`${import.meta.env.VITE_BACKEND_URL}/api/profile`, tempData, {
                headers: {
                    Authorization: `Bearer ${localStorage.getItem('token')}`,
                    'Content-Type': 'application/json'
                }
            });
            console.log('Update response:', response.data);
            
            setUserData(tempData);
            setEditMode(false);
            alert('Profile updated successfully!');
        } catch (error) {
            console.error('Update error:', {
                message: error.message,
                status: error.response?.status,
                data: error.response?.data
            });
            alert(`Failed to update profile: ${error.response?.data?.message || error.message}`);
        }
    };

    const handleCancel = () => {
        setTempData(userData);
        setEditMode(false);
    };

    const refreshProfile = async () => {
        try {
            const token = localStorage.getItem('token');
            const response = await axios.get(`${import.meta.env.VITE_BACKEND_URL}/api/profile`, {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });
            setUserData(response.data);
        } catch (error) {
            console.error('Error refreshing profile:', error);
        }
    };

    return (
        <section id="profile-section">
            <Navbar />
            <div className="profile-container">
                {!userData.email ? (
                    <p>Loading profile...</p>
                ) : (
                    <>
                        <div className="profile-header">
                            <h1>Your Profile</h1>
                        </div>
                        
                        <div className="profile-content">
                            <div className="profile-banner">
                                {userData.banner ? (
                                    <img 
                                        src={`${import.meta.env.VITE_BACKEND_URL}/${userData.banner}`} 
                                        alt="Profile Banner" 
                                        className="banner-circle"
                                        onError={(e) => {
                                            e.target.style.display = 'none';
                                        }}
                                    />
                                ) : (
                                    <>
                                        <div className="banner-circle placeholder-banner">
                                            No Banner
                                            <Link to="/upload-banner" className="upload-link">
                                                Upload Banner
                                            </Link>
                                        </div>
                                    </>
                                )}
                            </div>
                            
                            <div className="profile-details">
                                <div className="profile-field">
                                    <label>Email:</label>
                                    <span>{userData.email}</span>
                                </div>
                                
                                <div className="profile-field">
                                    <label>Cafe Name:</label>
                                    {editMode ? (
                                        <input
                                            type="text"
                                            name="cafename"
                                            value={tempData.cafename}
                                            onChange={handleInputChange}
                                        />
                                    ) : (
                                        <span>{userData.cafename}</span>
                                    )}
                                </div>
                                
                                <div className="profile-field">
                                    <label>Phone Number:</label>
                                    {editMode ? (
                                        <input
                                            type="text"
                                            name="phone_number"
                                            value={tempData.phone_number}
                                            onChange={handleInputChange}
                                        />
                                    ) : (
                                        <span>{userData.phone_number}</span>
                                    )}
                                </div>
                                
                                <div className="profile-field">
                                    <label>Address:</label>
                                    {editMode ? (
                                        <textarea
                                            name="address"
                                            value={tempData.address}
                                            onChange={handleInputChange}
                                        />
                                    ) : (
                                        <span>{userData.address}</span>
                                    )}
                                </div>
                                
                                <div className="profile-field">
                                    <label>Member Since:</label>
                                    <span>{formatDate(userData.signupDate)}</span>
                                </div>
                                <div className="profile-field">
                                    <label>Subscription expires on:</label>
                                    <span>{formatDate(userData.enddate)}</span>
                                </div>
                                <div className="profile-actions">
                                    {editMode ? (
                                        <>
                                            <button onClick={handleSave}>Save</button>
                                            <button onClick={handleCancel}>Cancel</button>
                                        </>
                                    ) : (
                                        <button onClick={() => setEditMode(true)}>Edit Profile</button>
                                    )}
                                </div>
                            </div>
                        </div>
                    </>
                )}
            </div>
        </section>
    );
};

export default Profile;
