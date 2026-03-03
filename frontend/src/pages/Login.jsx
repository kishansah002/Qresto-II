import { useState } from 'react';
import api from '../services/api';
import { Link, useNavigate } from 'react-router-dom';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import '../css/login.css';
import { Eye, EyeOff, Mail, Lock, Utensils, AlertCircle } from 'lucide-react';

function Login() {
    const navigate = useNavigate();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [errorMessage, setErrorMessage] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [isLoading, setIsLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setErrorMessage('');
        setIsLoading(true);
        
        const user = { email, password };
        try {
            const res = await api.post('/api/auth/login', user);
            if (res.data.message === 'Login successful') {
                localStorage.setItem('accessToken', res.data.accessToken);
                localStorage.setItem('refreshToken', res.data.refreshToken);
                localStorage.setItem('user', JSON.stringify(res.data.user));
                toast.info('Logged in successfully');
                setTimeout(() => {
                    navigate('/');
                }, 1000);
            } else {
                setErrorMessage(res.data.message);
            }
        } catch (err) {
            if (err.response && err.response.data && err.response.data.message) {
                setErrorMessage(err.response.data.message);
            } else {
                setErrorMessage('Login failed');
            }
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="login-container">
            <ToastContainer position="top-right" autoClose={3000} className="toast-container" />
            
            {/* Left Section - Branding */}
            <div className="login-branding">
                <div className="branding-content">
                    {/* Logo */}
                    <div className="logo-section">
                        <div className="logo-icon">
                            <Utensils />
                        </div>
                        <h1 className="brand-name">QResto</h1>
                    </div>

                    {/* Description */}
                    <div className="description-section">
                        <h2>Welcome Back!</h2>
                        <p className="description-text">
                            Redefining the art of dining with top-notch service, gourmet dishes, and a seamless digital touch. Taste the difference!
                        </p>
                        
                        {/* Features */}
                        <div className="features-list">
                            <div className="feature-item">
                                <div className="feature-dot"></div>
                                <span className="feature-text">Digital menu management</span>
                            </div>
                            <div className="feature-item">
                                <div className="feature-dot"></div>
                                <span className="feature-text">Seamless ordering experience</span>
                            </div>
                            <div className="feature-item">
                                <div className="feature-dot"></div>
                                <span className="feature-text">Real-time order tracking</span>
                            </div>
                        </div>
                    </div>

                    {/* Decorative Circles */}
                    <div className="decorative-elements">
                        <div className="decorative-circle circle-1"></div>
                        <div className="decorative-circle circle-2"></div>
                        <div className="decorative-circle circle-3"></div>
                    </div>
                </div>
            </div>

            {/* Right Section - Login Form */}
            <div className="login-form-section">
                <div className="form-wrapper">
                    <div className="form-card">
                        {/* Header */}
                        <div className="form-header">
                            <h2 className="form-title">Login</h2>
                            <p className="form-subtitle">Enter your credentials to access your account</p>
                        </div>

                        {/* Error Message */}
                        {errorMessage && (
                            <div className="error-message-box">
                                <AlertCircle className="error-icon" />
                                <p className="error-text">{errorMessage}</p>
                            </div>
                        )}

                        {/* Form */}
                        <form onSubmit={handleSubmit} className="login-form">
                            {/* Email Field */}
                            <div className="form-group">
                                <label htmlFor="email" className="form-label">
                                    Email
                                </label>
                                <div className="input-wrapper">
                                    <input
                                        type="email"
                                        id="email"
                                        name="email"
                                        placeholder="Enter Email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        className="form-input"
                                        required
                                    />
                                    <Mail className="input-icon" />
                                </div>
                            </div>

                            {/* Password Field */}
                            <div className="form-group">
                                <label htmlFor="password" className="form-label">
                                    Password
                                </label>
                                <div className="input-wrapper">
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        id="password"
                                        name="password"
                                        placeholder="Enter Password"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        className="form-input password-input"
                                        required
                                    />
                                    <Lock className="input-icon" />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="password-toggle"
                                    >
                                        {showPassword ? <EyeOff /> : <Eye />}
                                    </button>
                                </div>
                            </div>

                            {/* Forgot Password */}
                            <div className="forgot-password-wrapper">
                                <Link to="/forgot-password" className="forgot-password-link">
                                    Forgot Password?
                                </Link>
                            </div>

                            {/* Submit Button */}
                            <button
                                type="submit"
                                disabled={isLoading}
                                className="submit-button"
                            >
                                {isLoading ? (
                                    <span className="loading-content">
                                        <svg className="spinner" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                            <circle className="spinner-circle" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                            <path className="spinner-path" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                        </svg>
                                        Logging in...
                                    </span>
                                ) : (
                                    'Login'
                                )}
                            </button>
                        </form>

                        {/* Sign Up Link */}
                        <div className="signup-section">
                            <p className="signup-text">
                                Don't have an account?{' '}
                                <Link to="/signup" className="signup-link">
                                    Create Now!
                                </Link>
                            </p>
                        </div>
                    </div>

                    {/* Mobile Branding Description */}
                    <div className="mobile-branding">
                        <p className="mobile-branding-text">
                            Redefining the art of dining with top-notch service, gourmet dishes, and a seamless digital touch.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default Login;