import React, { useState, useEffect } from 'react';
import axios from 'axios';
import Navbar from '../components/Navbar';
import '../css/uploadBanner.css';
import Username from '../components/Username'

const UploadBanner = ({ onBannerChange }) => {
    const [bannerUrl, setBannerUrl] = useState('');
    const [filename, setFilename] = useState('');

    useEffect(() => {
        const fetchBanner = async () => {
            const token = localStorage.getItem('token');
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

                    // Save the banner URL and filename to localStorage
                    // localStorage.setItem('bannerUrl', storedBannerUrl);
                    // localStorage.setItem('bannerFilename', response.data.path);
                } else {
                    setBannerUrl('');
                    setFilename('');
                    // localStorage.removeItem('bannerUrl');
                    // localStorage.removeItem('bannerFilename');
                }
            } catch (error) {
                console.error('Error fetching banner:', error);
            }
        };

        fetchBanner();
    }, []);

    const handleUpload = async (event) => {
        const file = event.target.files[0];
        if (file) {
            const formData = new FormData();
            formData.append('banner', file);

            const token = localStorage.getItem('token');

            try {
                let response;
                if (filename) {
                    // Use the change-banner endpoint to update the banner
                    response = await axios.post(`${import.meta.env.VITE_BACKEND_URL}/change-banner`, formData, {
                        headers: {
                            'Content-Type': 'multipart/form-data',
                            'Authorization': `Bearer ${token}`
                        },
                        timeout: 300000
                    });
                } else {
                    // Use the upload-banner endpoint to upload a new banner
                    response = await axios.post(`${import.meta.env.VITE_BACKEND_URL}/upload-banner`, formData, {
                        headers: {
                            'Content-Type': 'multipart/form-data',
                            'Authorization': `Bearer ${token}`
                        },
                        timeout: 300000
                    });
                }

                const newBannerUrl = `${import.meta.env.VITE_BACKEND_URL}/${response.data.path}`;
                setBannerUrl(newBannerUrl); // For preview
                setFilename(response.data.path); // Store the file path

                // Save the banner URL and filename to localStorage
                // localStorage.setItem('bannerUrl', newBannerUrl);
                // localStorage.setItem('bannerFilename', response.data.path);
                
                // Notify parent component of banner change
                if (onBannerChange) onBannerChange();

            } catch (error) {
                console.error('Error uploading file:', error);
            }
        }
    };

    const handleRemove = async () => {
        const token = localStorage.getItem('token');
        const storedBannerFilename = filename;
        console.log('Removing banner:', storedBannerFilename); // Debugging log

        try {
            await axios.delete(`${import.meta.env.VITE_BACKEND_URL}/delete-banner`, {
                headers: {
                    'Authorization': `Bearer ${token}`
                },
                data: {
                    filename: storedBannerFilename // Send full path filename
                },
            });

            // Clear the local state and localStorage
            setBannerUrl('');
            setFilename('');
            // localStorage.removeItem('bannerUrl');
            // localStorage.removeItem('bannerFilename');
            
            // Notify parent component of banner change
            if (onBannerChange) onBannerChange();
        } catch (error) {
            console.error('Error removing banner:', error);
        }
    };

    const handleChange = () => {
        document.getElementById('bannerInput').click();
    };

    return (
        <section id='uploadBanner-page'>
            <Navbar />
            <Username />
            <div className="upload-banner-container">
                <h2>Upload Banner</h2>
                <div className="banner-preview">
                    {bannerUrl ? (
                        <img src={bannerUrl} alt="Banner" className="banner-image" />
                    ) : (
                        <p>No banner uploaded<p>please use 3:1 image ratio..</p></p>
                    )}
                </div>
                {!bannerUrl && (
                    <>
                <input 
                    type="file" 
                    id="bannerInput" 
                    accept="image/*" 
                    onChange={handleUpload}
                    style={{ display: 'none' }}
                />
                <button onClick={() => {
                    document.getElementById('bannerInput').value = ''; // Reset to allow same file re-upload
                    document.getElementById('bannerInput').click();
                }}>Upload Banner</button>
                    </>
                )}
                {bannerUrl && (
                    <button onClick={handleRemove}>Remove Banner</button>
                )}
            </div>
        </section>
    );
};

export default UploadBanner;
