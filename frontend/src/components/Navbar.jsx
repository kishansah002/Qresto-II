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
                    <li onClick={() => handleNavigation('/generate-qr')} style={{ cursor: 'pointer' }}>Generate Your QR</li>
                    <li id="profile" onClick={() => handleNavigation('/profile')} style={{ cursor: 'pointer' }}>Profile</li>
                    <li onClick={handleLogout} style={{ cursor: 'pointer' }}>Log Out</li>
                </ul>
            </nav>
        </>
    );
};

export default Navbar;