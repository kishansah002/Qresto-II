import React, { useState, useEffect } from 'react';
import api from '../services/api';
import '../css/profile.css';

const axios = api;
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

    const isPlanExpired = (dateString) => {
        if (!dateString) return false;
        const expiryDate = new Date(dateString);
        if (Number.isNaN(expiryDate.getTime())) return false;
        return new Date() > expiryDate;
    };

    const [userData, setUserData] = useState({
        email: '',
        cafename: '',
        phone_number: '',
        address: '',
        signupDate: '',
        banner: '',
        enddate: '',
        gst_type: 'none',
        gst_number: ''
    });
    const [editMode, setEditMode] = useState(false);
    const [tempData, setTempData] = useState({});
    const navigate = useNavigate();

    useEffect(() => {
        const fetchProfile = async () => {
            try {
                const token = localStorage.getItem('accessToken');
                const response = await axios.get(`${import.meta.env.VITE_BACKEND_URL}/api/profile`, {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                });
                console.log('API Response:', response.data);
                
                const profileData = {
                    ...response.data,
                    gst_type: response.data.gst_type || 'none',
                    gst_number: response.data.gst_number || ''
                };
                
                setUserData(profileData);
                setTempData(profileData);
            } catch (error) {
                console.error('Profile Error:', {
                    message: error.message,
                    status: error.response?.status,
                    data: error.response?.data
                });
                
                if (error.response?.status === 401) {
                    localStorage.removeItem('accessToken');
                    localStorage.removeItem('refreshToken');
                    localStorage.removeItem('user');
                    navigate('/login');
                }
            }
        };
        fetchProfile();
    }, [navigate]);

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
                    Authorization: `Bearer ${localStorage.getItem('accessToken')}`,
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

    return (
        <section className="profile-section">
            <Navbar />
            <div className="profile-wrapper">
                <div className="profile-container">
                    {/* Left Section - Branding & Banner */}
                    <div className="profile-left">
                        <div className="profile-branding">
                            <h2 className="profile-branding-title">Your Profile</h2>
                            <p className="profile-branding-subtitle">
                                Manage your QResto account settings
                            </p>

                            {/* Banner Preview */}
                            <div className="banner-preview">
                                {userData.banner ? (
                                    <img 
                                        src={`${import.meta.env.VITE_BACKEND_URL}/${userData.banner}`} 
                                        alt="Profile Banner" 
                                        className="banner-circle"
                                        onError={(e) => {
                                            e.target.style.display = 'none';
                                            e.target.nextSibling.style.display = 'flex';
                                        }}
                                    />
                                ) : null}
                                <div className={`banner-placeholder ${userData.banner ? 'hidden' : ''}`}>
                                    <svg
                                        className="banner-placeholder-icon"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2}
                                            d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                                        />
                                    </svg>
                                    <p>No Banner</p>
                                </div>
                                <Link to="/upload-banner" className="upload-banner-btn">
                                    <svg
                                        className="upload-icon"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2}
                                            d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
                                        />
                                    </svg>
                                    Upload Banner
                                </Link>
                            </div>
                        </div>
                    </div>

                    {/* Right Section - Profile Details */}
                    <div className="profile-right">
                        <div className="profile-form-wrapper">
                            {!userData.email ? (
                                <div className="loading-state">
                                    <div className="spinner-large"></div>
                                    <p>Loading profile...</p>
                                </div>
                            ) : (
                                <>
                                    <div className="profile-header">
                                        <h1>{userData.cafename || 'Your Cafe'}</h1>
                                        <p className="profile-subtitle">Account Information</p>
                                    </div>

                                    <div className="profile-form">
                                        {/* Email Field (Read-only) */}
                                        <div className="form-group">
                                            <label className="form-label">
                                                <svg
                                                    className="label-icon"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    viewBox="0 0 24 24"
                                                >
                                                    <path
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        strokeWidth={2}
                                                        d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                                                    />
                                                </svg>
                                                Email Address
                                            </label>
                                            <div className="form-input readonly">{userData.email}</div>
                                        </div>

                                        {/* Cafe Name Field */}
                                        <div className="form-group">
                                            <label className="form-label">
                                                <svg
                                                    className="label-icon"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    viewBox="0 0 24 24"
                                                >
                                                    <path
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        strokeWidth={2}
                                                        d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
                                                    />
                                                </svg>
                                                Cafe Name
                                            </label>
                                            {editMode ? (
                                                <input
                                                    type="text"
                                                    name="cafename"
                                                    className="form-input"
                                                    value={tempData.cafename}
                                                    onChange={handleInputChange}
                                                />
                                            ) : (
                                                <div className="form-input readonly">{userData.cafename}</div>
                                            )}
                                        </div>

                                        {/* Phone Number Field */}
                                        <div className="form-group">
                                            <label className="form-label">
                                                <svg
                                                    className="label-icon"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    viewBox="0 0 24 24"
                                                >
                                                    <path
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        strokeWidth={2}
                                                        d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"
                                                    />
                                                </svg>
                                                Phone Number
                                            </label>
                                            {editMode ? (
                                                <input
                                                    type="text"
                                                    name="phone_number"
                                                    className="form-input"
                                                    value={tempData.phone_number}
                                                    onChange={handleInputChange}
                                                />
                                            ) : (
                                                <div className="form-input readonly">{userData.phone_number}</div>
                                            )}
                                        </div>

                                        {/* Address Field */}
                                        <div className="form-group">
                                            <label className="form-label">
                                                <svg
                                                    className="label-icon"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    viewBox="0 0 24 24"
                                                >
                                                    <path
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        strokeWidth={2}
                                                        d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                                                    />
                                                    <path
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        strokeWidth={2}
                                                        d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                                                    />
                                                </svg>
                                                Address
                                            </label>
                                            {editMode ? (
                                                <textarea
                                                    name="address"
                                                    className="form-textarea"
                                                    value={tempData.address}
                                                    onChange={handleInputChange}
                                                    rows="3"
                                                />
                                            ) : (
                                                <div className="form-input readonly address">{userData.address}</div>
                                            )}
                                        </div>

                                        {/* GST Type Dropdown */}
                                        <div className="form-group">
                                            <label className="form-label">
                                                <svg
                                                    className="label-icon"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    viewBox="0 0 24 24"
                                                >
                                                    <path
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        strokeWidth={2}
                                                        d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                                                    />
                                                </svg>
                                                GST Type
                                            </label>
                                            {editMode ? (
                                                <select
                                                    name="gst_type"
                                                    className="form-input"
                                                    value={tempData.gst_type}
                                                    onChange={handleInputChange}
                                                >
                                                    <option value="none">No GST</option>
                                                    <option value="5">5% GST</option>
                                                    <option value="18">18% GST</option>
                                                </select>
                                            ) : (
                                                <div className="form-input readonly">
                                                    {userData.gst_type === 'none' ? 'No GST' : `${userData.gst_type}% GST`}
                                                </div>
                                            )}
                                        </div>

                                        {/* GST Number Field */}
                                        <div className="form-group">
                                            <label className="form-label">
                                                <svg
                                                    className="label-icon"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    viewBox="0 0 24 24"
                                                >
                                                    <path
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        strokeWidth={2}
                                                        d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z"
                                                    />
                                                </svg>
                                                GST Number
                                            </label>
                                            {editMode ? (
                                                <input
                                                    type="text"
                                                    name="gst_number"
                                                    className="form-input"
                                                    value={tempData.gst_number}
                                                    onChange={handleInputChange}
                                                    placeholder="Enter GST number"
                                                />
                                            ) : (
                                                <div className="form-input readonly">{userData.gst_number || 'Not provided'}</div>
                                            )}
                                        </div>

                                        {/* Info Cards Row */}
                                        <div className="info-cards-row">
                                            <div className="info-card">
                                                <svg
                                                    className="info-card-icon"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    viewBox="0 0 24 24"
                                                >
                                                    <path
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        strokeWidth={2}
                                                        d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                                                    />
                                                </svg>
                                                <div className="info-card-content">
                                                    <p className="info-card-label">Member Since</p>
                                                    <p className="info-card-value">{formatDate(userData.signupDate)}</p>
                                                </div>
                                            </div>

                                            <div className="info-card">
                                                <svg
                                                    className="info-card-icon"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    viewBox="0 0 24 24"
                                                >
                                                    <path
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        strokeWidth={2}
                                                        d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                                                    />
                                                </svg>
                                                <div className="info-card-content">
                                                    <p className="info-card-label">Subscription Expires</p>
                                                    <p className="info-card-value">{formatDate(userData.enddate)}</p>
                                                    {isPlanExpired(userData.enddate) && (
                                                        <p className="plan-expired-message">Plan expired. Please renew your subscription.</p>
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Action Buttons */}
                                        <div className="profile-actions">
                                            {editMode ? (
                                                <>
                                                    <button className="btn-save" onClick={handleSave}>
                                                        <svg
                                                            className="button-icon"
                                                            fill="none"
                                                            stroke="currentColor"
                                                            viewBox="0 0 24 24"
                                                        >
                                                            <path
                                                                strokeLinecap="round"
                                                                strokeLinejoin="round"
                                                                strokeWidth={2}
                                                                d="M5 13l4 4L19 7"
                                                            />
                                                        </svg>
                                                        Save Changes
                                                    </button>
                                                    <button className="btn-cancel" onClick={handleCancel}>
                                                        <svg
                                                            className="button-icon"
                                                            fill="none"
                                                            stroke="currentColor"
                                                            viewBox="0 0 24 24"
                                                        >
                                                            <path
                                                                strokeLinecap="round"
                                                                strokeLinejoin="round"
                                                                strokeWidth={2}
                                                                d="M6 18L18 6M6 6l12 12"
                                                            />
                                                        </svg>
                                                        Cancel
                                                    </button>
                                                </>
                                            ) : (
                                                <button className="btn-edit" onClick={() => setEditMode(true)}>
                                                    <svg
                                                        className="button-icon"
                                                        fill="none"
                                                        stroke="currentColor"
                                                        viewBox="0 0 24 24"
                                                    >
                                                        <path
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                            strokeWidth={2}
                                                            d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                                                        />
                                                    </svg>
                                                    Edit Profile
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
};

export default Profile;
