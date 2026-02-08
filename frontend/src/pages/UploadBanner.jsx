import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { Upload, Trash2, Image as ImageIcon, Check, AlertCircle } from 'lucide-react';
import Navbar from '../components/Navbar';
import Username from '../components/Username';
import '../css/uploadBanner.css';

const axios = api;

const UploadBanner = ({ onBannerChange }) => {
    const [bannerUrl, setBannerUrl] = useState('');
    const [filename, setFilename] = useState('');
    const [isUploading, setIsUploading] = useState(false);
    const [message, setMessage] = useState({ type: '', text: '' });

    useEffect(() => {
        const fetchBanner = async () => {
            const token = localStorage.getItem('accessToken');
            try {
                const response = await axios.get(`${import.meta.env.VITE_BACKEND_URL}/api/banners/check`, {
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                });

                if (response.data.exists) {
                    const storedBannerUrl = `${import.meta.env.VITE_BACKEND_URL}/${response.data.path}`;
                    setBannerUrl(storedBannerUrl);
                    setFilename(response.data.path);
                }
            } catch (error) {
                console.error('Error fetching banner:', error);
                setMessage({ type: 'error', text: 'Failed to load banner' });
            }
        };

        fetchBanner();
    }, []);

    const handleUpload = async (event) => {
        const file = event.target.files[0];
        if (!file) return;

        // Validate file type
        if (!file.type.startsWith('image/')) {
            setMessage({ type: 'error', text: 'Please upload an image file' });
            return;
        }

        // Validate file size (max 5MB)
        if (file.size > 5 * 1024 * 1024) {
            setMessage({ type: 'error', text: 'Image size should be less than 5MB' });
            return;
        }

        const formData = new FormData();
        formData.append('banner', file);

        const token = localStorage.getItem('accessToken');
        setIsUploading(true);
        setMessage({ type: '', text: '' });

        try {
            let response;
            if (filename) {
                response = await axios.post(`${import.meta.env.VITE_BACKEND_URL}/change-banner`, formData, {
                    headers: {
                        'Content-Type': 'multipart/form-data',
                        'Authorization': `Bearer ${token}`
                    },
                    timeout: 300000
                });
            } else {
                response = await axios.post(`${import.meta.env.VITE_BACKEND_URL}/upload-banner`, formData, {
                    headers: {
                        'Content-Type': 'multipart/form-data',
                        'Authorization': `Bearer ${token}`
                    },
                    timeout: 300000
                });
            }

            const newBannerUrl = `${import.meta.env.VITE_BACKEND_URL}/${response.data.path}`;
            setBannerUrl(newBannerUrl);
            setFilename(response.data.path);
            setMessage({ type: 'success', text: 'Banner uploaded successfully!' });

            if (onBannerChange) onBannerChange();

        } catch (error) {
            console.error('Error uploading file:', error);
            setMessage({ type: 'error', text: 'Failed to upload banner. Please try again.' });
        } finally {
            setIsUploading(false);
        }
    };

    const handleRemove = async () => {
        const token = localStorage.getItem('accessToken');
        const storedBannerFilename = filename;
        setIsUploading(true);
        setMessage({ type: '', text: '' });

        try {
            await axios.delete(`${import.meta.env.VITE_BACKEND_URL}/delete-banner`, {
                headers: {
                    'Authorization': `Bearer ${token}`
                },
                data: {
                    filename: storedBannerFilename
                },
            });

            setBannerUrl('');
            setFilename('');
            setMessage({ type: 'success', text: 'Banner removed successfully!' });
            
            if (onBannerChange) onBannerChange();
        } catch (error) {
            console.error('Error removing banner:', error);
            setMessage({ type: 'error', text: 'Failed to remove banner. Please try again.' });
        } finally {
            setIsUploading(false);
        }
    };

    const triggerFileInput = () => {
        const input = document.getElementById('bannerInput');
        if (input) {
            input.value = '';
            input.click();
        }
    };

    return (
        <>
            <div className="upload-banner-wrapper">
                <div className="upload-banner-container">
                    {/* Left Section - Banner Preview */}
                    <div className="upload-banner-left">
                        <div className="banner-preview-section">
                            <div className="banner-preview-header">
                                <h2 className="preview-title">Your Banner Preview</h2>
                                <p className="preview-subtitle">How your banner will appear</p>
                            </div>
                            <div className="banner-preview-wrapper">
                                <div className="banner-preview-display">
                                    {bannerUrl ? (
                                        <img src={bannerUrl} alt="Restaurant Banner" className="banner-image" />
                                    ) : (
                                        <div className="banner-placeholder">
                                            <ImageIcon className="placeholder-icon" />
                                            <p className="placeholder-text">No banner uploaded</p>
                                            <span className="placeholder-hint">Upload to see preview</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Right Section - Actions */}
                    <div className="upload-banner-right">
                        <div className="upload-banner-content">
                            <div className="upload-banner-header">
                                <h1>Manage Banner</h1>
                                <p className="upload-description">
                                    Upload or change your restaurant banner image. This will be displayed on your digital menu.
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

                            {/* Action Buttons */}
                            <div className="banner-actions">
                                <input 
                                    type="file" 
                                    id="bannerInput" 
                                    accept="image/*" 
                                    onChange={handleUpload}
                                    style={{ display: 'none' }}
                                    disabled={isUploading}
                                />
                                
                                <button 
                                    className="action-button upload-btn"
                                    onClick={triggerFileInput}
                                    disabled={isUploading}
                                >
                                    <Upload className="button-icon" />
                                    {isUploading ? 'Processing...' : (bannerUrl ? 'Change Banner' : 'Upload Banner')}
                                </button>

                                {bannerUrl && (
                                    <button 
                                        className="action-button remove-btn"
                                        onClick={handleRemove}
                                        disabled={isUploading}
                                    >
                                        <Trash2 className="button-icon" />
                                        Remove Banner
                                    </button>
                                )}
                            </div>

                            {/* Info Box */}
                            <div className="info-box">
                                <div className="info-header">
                                    <AlertCircle className="info-icon" />
                                    <h4 className="info-title">Banner Guidelines</h4>
                                </div>
                                <div className="info-content">
                                    <ul className="info-list">
                                        <li>Use 3:1 aspect ratio for best results</li>
                                        <li>Maximum file size: 5MB</li>
                                        <li>Supported formats: JPG, PNG, WebP</li>
                                        <li>Recommended size: 1920x640px</li>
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

export default UploadBanner;
