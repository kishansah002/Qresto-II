import api from '../services/api';
import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { 
    LayoutDashboard, 
    ChefHat,
    UtensilsCrossed, 
    QrCode, 
    BarChart3, 
    MessageSquare, 
    CreditCard, 
    User, 
    LogOut,
    X
} from 'lucide-react';
import styles from '../css/navbar.module.css';
import Swal from 'sweetalert2';
import 'sweetalert2/dist/sweetalert2.min.css';

const Navbar = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const [isNavVisible, setIsNavVisible] = useState(false);
    const [subscriptionPlan, setSubscriptionPlan] = useState(null);

    useEffect(() => {
        let mounted = true;

        const fetchPlan = async () => {
            try {
                const token = localStorage.getItem('accessToken');
                if (!token) return;

                const response = await api.get('/api/subscription/plan');
                if (!mounted) return;

                setSubscriptionPlan(String(response?.data?.plan || '').toLowerCase());
            } catch (error) {
                // Keep nav functional even if plan lookup fails
                console.error('Failed to fetch subscription plan in navbar:', error);
            }
        };

        fetchPlan();

        return () => {
            mounted = false;
        };
    }, []);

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
            confirmButtonColor: '#ff6b35',
            cancelButtonColor: '#6b7280',
            confirmButtonText: 'Yes, log out!',
            cancelButtonText: 'Cancel'
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    await api.post('/api/auth/logout');
                } catch (error) {
                    // Continue local cleanup even if server logout fails
                }
                localStorage.removeItem('accessToken');
                localStorage.removeItem('refreshToken');
                localStorage.removeItem('user');
                navigate('/login');
                setIsNavVisible(false);
                Swal.fire({
                    title: 'Logged Out!',
                    text: 'You have been successfully logged out.',
                    icon: 'success',
                    confirmButtonColor: '#ff6b35'
                });
            }
        });
    };

    const handleGenerateQrNavigation = async () => {
        try {
            const token = localStorage.getItem('accessToken');
            if (!token) {
                Swal.fire({
                    title: 'Authentication Required',
                    text: 'You must be logged in to generate QR code.',
                    icon: 'warning',
                    confirmButtonColor: '#ff6b35'
                });
                navigate('/login');
                setIsNavVisible(false);
                return;
            }
            const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/profile`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                },
            });
            if (!response.ok) {
                throw new Error('Failed to fetch profile');
            }
            const data = await response.json();
            const email = data.email;
            
            navigate(`/generate-qr/${email}`);
            setIsNavVisible(false);
        } catch (error) {
            console.error(error);
            Swal.fire({
                title: 'Error',
                text: 'Error fetching profile. Please try again.',
                icon: 'error',
                confirmButtonColor: '#ff6b35'
            });
        }
    };

    const handleNavigation = (path) => {
        navigate(path);
        setIsNavVisible(false);
    };

    const handleMenuItemClick = (item) => {
        const plan = String(subscriptionPlan || '').toLowerCase();
        const isBasePlan = plan === 'base';

        if (isBasePlan && item.id === 'kitchen-access') {
            setIsNavVisible(false);
            Swal.fire({
                title: 'Upgrade Required',
                text: 'Upgrade to Pro plan to unlock this feature',
                icon: 'info',
                confirmButtonColor: '#ff6b35'
            });
            return;
        }

        if (isBasePlan && item.id === 'analytics') {
            setIsNavVisible(false);
            Swal.fire({
                title: 'Upgrade Required',
                text: 'Upgrade to Mid or Pro plan to unlock this feature',
                icon: 'info',
                confirmButtonColor: '#ff6b35'
            });
            return;
        }

        if (item.onClick) {
            item.onClick();
            return;
        }

        handleNavigation(item.path);
    };

    const isActive = (path) => {
        if (path === '/generate-qr') {
            return location.pathname.startsWith('/generate-qr');
        }
        return location.pathname === path;
    };

    const menuItems = [
        { 
            id: 'dashboard', 
            label: 'Dashboard', 
            path: '/', 
            icon: LayoutDashboard 
        },
        { 
            id: 'create-menu', 
            label: 'Create Menu', 
            path: '/create-menu', 
            icon: UtensilsCrossed 
        },
        { 
            id: 'generate-qr', 
            label: 'Generate QR', 
            path: '/generate-qr', 
            icon: QrCode,
            onClick: handleGenerateQrNavigation 
        },
        { 
            id: 'kitchen-access', 
            label: 'Kitchen Access', 
            path: '/kitchen-access', 
            icon: ChefHat,
        },
        { 
            id: 'analytics', 
            label: 'Analytics', 
            path: '/analytics', 
            icon: BarChart3 
        },
        { 
            id: 'feedback', 
            label: 'Feedback', 
            path: '/feedback', 
            icon: MessageSquare 
        },
        { 
            id: 'subscription', 
            label: 'Subscription', 
            path: '/subscription', 
            icon: CreditCard 
        },
        { 
            id: 'profile', 
            label: 'Profile', 
            path: '/profile', 
            icon: User 
        },
    ];

    return (
        <>
            <button
                className={`${styles.menuBarButton} ${isNavVisible ? `${styles.open} ${styles.hidden}` : ''}`}
                onClick={toggleNav}
                aria-label="Toggle menu"
            >
                <span className={`${styles.bar} ${styles.topBar}`}></span>
                <span className={`${styles.bar} ${styles.middleBar}`}></span>
                <span className={`${styles.bar} ${styles.bottomBar}`}></span>
            </button>

            {isNavVisible && <div className={styles.overlay} onClick={toggleNav}></div>}

            <nav className={`${styles.navbar} ${isNavVisible ? styles.visible : styles.hidden}`}>
                <div className={styles.navbarHeader}>
                    <div className={styles.logoContainer}>
                        <div className={styles.logoIcon}>
                            <svg 
                                className={styles.logoSvg} 
                                viewBox="0 0 24 24" 
                                fill="none" 
                                stroke="white" 
                                strokeWidth="2" 
                                strokeLinecap="round" 
                                strokeLinejoin="round"
                            >
                                <path d="m16 2-2.3 2.3a3 3 0 0 0 0 4.2l1.8 1.8a3 3 0 0 0 4.2 0L22 8"></path>
                                <path d="M15 15 3.3 3.3a4.2 4.2 0 0 0 0 6l7.3 7.3c.7.7 2 .7 2.8 0L15 15Zm0 0 7 7"></path>
                                <path d="m2.1 21.8 6.4-6.3"></path>
                                <path d="m19 5-7 7"></path>
                            </svg>
                        </div>
                        <h1 className={styles.brandName}>QResto</h1>
                    </div>
                    <button className={styles.closeButton} onClick={toggleNav} aria-label="Close menu">
                        <X size={24} />
                    </button>
                </div>

                <div className={styles.navbarContent}>
                    <ul className={styles.navMenu}>
                        {menuItems.map((item) => {
                            const Icon = item.icon;
                            return (
                                <li
                                    key={item.id}
                                    className={`${styles.navItem} ${isActive(item.path) ? styles.active : ''}`}
                                    onClick={() => handleMenuItemClick(item)}
                                >
                                    <Icon className={styles.navIcon} size={20} />
                                    <span className={styles.navLabel}>{item.label}</span>
                                </li>
                            );
                        })}
                    </ul>

                    <div className={styles.navbarFooter}>
                        <div className={styles.divider}></div>
                        <button className={styles.logoutButton} onClick={handleLogout}>
                            <LogOut className={styles.navIcon} size={20} />
                            <span className={styles.navLabel}>Log Out</span>
                        </button>
                    </div>
                </div>
            </nav>
        </>
    );
};

export default Navbar;