import React from 'react';
import { useNavigate } from 'react-router-dom';
import '../css/navbar.css';

const Navbar = () => {
    const navigate = useNavigate();

    const handleLogout = () => {
        const confirmed = window.confirm('Are you sure you want to log out?');
        if (confirmed) {
            localStorage.removeItem('token');
            navigate('/login');
        }
    };

    const handleGenerateQrNavigation = async () => {
        try {
            const token = localStorage.getItem('token');
            if (!token) {
                alert('You must be logged in to generate QR code.');
                navigate('/login');
                return;
            }
            const response = await fetch('http://localhost:3000/api/profile/token', {
                headers: {
                    'Authorization': `Bearer ${token}`,
                },
            });
            if (!response.ok) {
                throw new Error('Failed to fetch verification token');
            }
            const data = await response.json();
            const verificationToken = data.verificationToken;
            navigate(`/generate-qr/${verificationToken}`);
        } catch (error) {
            console.error(error);
            alert('Error fetching verification token. Please try again.');
        }
    };

    const handleNavigation = (path) => {
      console.log('Navigating to:', path);
        navigate(path);
    };

    return (
        <>
            <nav>
                <ul>
                    <img id="navLogo" src="/Graphics/cropped logo.png" alt="" />
                    <li id="home" onClick={() => handleNavigation('/')} style={{ cursor: 'pointer' }}>Home</li>
                    <li onClick={() => handleNavigation('/upload-banner')} style={{ cursor: 'pointer' }}>Upload Your Banner</li>
                    <li onClick={() => handleNavigation('/add-categories')} style={{ cursor: 'pointer' }}>Start Adding Categories</li>
                    <li onClick={() => handleNavigation('/add-menu')} style={{ cursor: 'pointer' }}>Start Adding Menu Items</li>
                    <li onClick={handleGenerateQrNavigation} style={{ cursor: 'pointer' }}>Generate Your QR</li>
                    <li id="profile" onClick={() => handleNavigation('/profile')} style={{ cursor: 'pointer' }}>Profile</li>
                    <li onClick={handleLogout} style={{ cursor: 'pointer' }}>Log Out</li>
                </ul>
            </nav>
        </>
    );
};

export default Navbar;
