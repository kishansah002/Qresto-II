import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import '../css/navbar.css';
import '../css/navbarres.css';
import Swal from 'sweetalert2';
import 'sweetalert2/dist/sweetalert2.min.css';


const Navbar = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const [isNavVisible, setIsNavVisible] = useState(false);

    useEffect(() => {
        if (isNavVisible) {
            document.body.classList.add('nav-visible-bg');
        } else {
            document.body.classList.remove('nav-visible-bg');
        }
        return () => {
            document.body.classList.remove('nav-visible-bg');
        };
    }, [isNavVisible]);

    const toggleNav = () => {
        setIsNavVisible(!isNavVisible);
    };

    const handleLogout = () => {
        setIsNavVisible(false);
        Swal.fire({
            title: 'Are you sure?',
            text: 'You will be logged out of your account!',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#3085d6',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Yes, log out!'
        }).then((result) => {
            if (result.isConfirmed) {
                localStorage.removeItem('token');
                navigate('/login');
                setIsNavVisible(false);
                Swal.fire('Logged Out!', 'You have been successfully logged out.', 'success');
            }
        });
    };

    const handleGenerateQrNavigation = async () => {
        try {
            const token = localStorage.getItem('token');
            if (!token) {
                alert('You must be logged in to generate QR code.');
                navigate('/login');
                setIsNavVisible(false);
                return;
            }
            const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/profile/token`, {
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
            setIsNavVisible(false);
        } catch (error) {
            console.error(error);
            alert('Error fetching verification token. Please try again.');
        }
    };

    const handleNavigation = (path) => {
        navigate(path);
        setIsNavVisible(false);
    };

    const isActive = (path) => {
        if (path === '/generate-qr') {
            return location.pathname.startsWith('/generate-qr');
        }
        return location.pathname === path;
    };

    return (
        <>
            <button
                className={`menu-bar-button ${isNavVisible ? 'open' : ''}`}
                onClick={toggleNav}
                aria-label="Toggle menu"
            >
                <span className="bar top-bar"></span>
                <span className="bar middle-bar"></span>
                <span className="bar bottom-bar"></span>
            </button>
            {isNavVisible && <div className="overlay" onClick={toggleNav}></div>}
            <nav className={`navbar ${isNavVisible ? 'visible' : 'hidden'}`}>
                <ul>
                    <img id="navLogo" src="/Graphics/cropped logo.png" alt="Logo" />
                    <li
                        id="home"
                        onClick={() => handleNavigation('/')}
                        className={isActive('/') ? 'active' : ''}
                        style={{ cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                    >
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="20"
                            height="20"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            style={{ marginRight: '6px' }}
                        >
                            <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2v-4H9v4a2 2 0 0 1-2 2H3z" />
                        </svg>
                        Home
                    </li>
                    {/* <li
                        onClick={() => handleNavigation('/upload-banner')}
                        className={isActive('/upload-banner') ? 'active' : ''}
                        style={{ cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                    >
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="20"
                            height="20"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            style={{ marginRight: '6px' }}
                        >
                            <rect x="2" y="7" width="20" height="10" rx="2" ry="2" />
                            <line x1="2" y1="7" x2="22" y2="7" />
                            <line x1="2" y1="17" x2="22" y2="17" />
                        </svg>
                        Upload Banner
                    </li> */}
                    <li
                        onClick={() => handleNavigation('/add-categories')}
                        className={isActive('/add-categories') ? 'active' : ''}
                        style={{ cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                    >
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="20"
                            height="20"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            style={{ marginRight: '6px' }}
                        >
                            <path d="M3 3h18v18H3z" />
                            <path d="M3 9h18" />
                            <path d="M9 21V9" />
                        </svg>
                        Add Categories
                    </li>
                    <li
                        onClick={() => handleNavigation('/add-menu')}
                        className={isActive('/add-menu') ? 'active' : ''}
                        style={{ cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                    >
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="20"
                            height="20"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            style={{ marginRight: '6px' }}
                        >
                            <rect x="3" y="4" width="18" height="4" />
                            <rect x="3" y="10" width="18" height="4" />
                            <rect x="3" y="16" width="18" height="4" />
                        </svg>
                        Add Menu Items
                    </li>
                    <li
                        onClick={handleGenerateQrNavigation}
                        className={isActive('/generate-qr') ? 'active' : ''}
                        style={{ cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                    >
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="20"
                            height="20"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            style={{ marginRight: '6px' }}
                        >
                            <rect x="3" y="3" width="7" height="7" />
                            <rect x="14" y="3" width="7" height="7" />
                            <rect x="14" y="14" width="7" height="7" />
                            <rect x="3" y="14" width="7" height="7" />
                            <line x1="10" y1="10" x2="14" y2="14" />
                            <line x1="14" y1="10" x2="10" y2="14" />
                        </svg>
                        Generate QR
                    </li>
                    <li
                        id="profile"
                        onClick={() => handleNavigation('/profile')}
                        className={isActive('/profile') ? 'active' : ''}
                        style={{ cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                    >
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="20"
                            height="20"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            style={{ marginRight: '6px' }}
                        >
                            <circle cx="12" cy="7" r="4" />
                            <path d="M5.5 21a6.5 6.5 0 0 1 13 0" />
                        </svg>
                        Profile
                    </li>
                    <li
                        onClick={() => handleNavigation('/feedback')}
                        className={isActive('/feedback') ? 'active' : ''}
                        style={{ cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                    >
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="20"
                            height="20"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            style={{ marginRight: '6px' }}
                        >
                            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                            <line x1="9" y1="9" x2="15" y2="9" />
                            <line x1="9" y1="13" x2="15" y2="13" />
                        </svg>
                        Feedback
                    </li>
                    <li
                        onClick={handleLogout}
                        className={isActive('/logout') ? 'active' : ''}
                        style={{ cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                    >
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="20"
                            height="20"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            style={{ marginRight: '6px' }}
                        >
                            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                            <polyline points="16 17 21 12 16 7" />
                            <line x1="21" y1="12" x2="9" y2="12" />
                        </svg>
                        Log Out
                    </li>
                </ul>
            </nav>
        </>
    );
};

export default Navbar;
