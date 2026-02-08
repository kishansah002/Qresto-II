import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, ArrowLeft, CheckCircle, AlertCircle, Utensils, Eye, EyeOff } from 'lucide-react';
import '../css/resetPassword.css';

const ResetPassword = () => {
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [message, setMessage] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);
    const [isError, setIsError] = useState(false);
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        setIsError(false);
        setIsSuccess(false);
        
        const queryParams = new URLSearchParams(window.location.search);
        const token = queryParams.get('token');

        if (newPassword !== confirmPassword) {
            setMessage('Passwords do not match.');
            setIsError(true);
            setIsLoading(false);
            return;
        }

        try {
            const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/api/auth/reset-password`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token, newPassword })
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const result = await response.json();
            setMessage(result.message);
            setIsSuccess(true);
            setIsLoading(false);
        } catch (err) {
            console.error('Error:', err.message);
            setMessage(`Internal Server Error: ${err.message}`);
            setIsError(true);
            setIsLoading(false);
        }
    };

    const handleBackToLogin = () => {
        window.location.href = '/login';
    };

    return (
        <section id='resetpassword-page'>
            <div id='namedes-box'>
                <div className="brand-content">
                    <div className="logo-container">
                        <div className="logo-icon">
                            <Utensils className="utensils-icon" />
                        </div>
                        <h1 id='name'>QResto</h1>
                    </div>
                    <p id='des'>Redefining the art of dining with top-notch service, gourmet dishes, and a seamless digital touch. Taste the difference!</p>
                    <div className="decorative-elements">
                        <div className="decorative-circle circle-1"></div>
                        <div className="decorative-circle circle-2"></div>
                        <div className="decorative-circle circle-3"></div>
                    </div>
                </div>
            </div>
            
            <div className="resetpassword-container">
                <div className="form-card">
                    {isSuccess ? (
                        <div className="success-state">
                            <div className="icon-wrapper success-icon">
                                <CheckCircle className="icon" />
                            </div>
                            
                            <h2 className="form-title">Password Reset Successful!</h2>
                            
                            <p className="success-message">
                                {message}
                            </p>
                            
                            <div className="info-box">
                                <p className="info-text">
                                    Your password has been successfully reset. You can now log in with your new password.
                                </p>
                            </div>
                            
                            <Link to="/login" className="login-button">
                                <ArrowLeft className="button-icon" />
                                Go to Login
                            </Link>
                        </div>
                    ) : (
                        <>
                            <div className="icon-wrapper">
                                <Lock className="icon" />
                            </div>
                            
                            <h2 className="form-title">Reset your password</h2>
                            
                            <p className="form-description">
                                Please enter your new password below. Make sure it's strong and secure.
                            </p>
                            
                            <form onSubmit={handleSubmit} className="reset-form">
                                <div className="form-group">
                                    <label htmlFor="newPassword" className="form-label">New Password</label>
                                    <div className="input-wrapper">
                                        <Lock className="input-icon" />
                                        <input
                                            type={showNewPassword ? "text" : "password"}
                                            id="newPassword"
                                            value={newPassword}
                                            onChange={(e) => setNewPassword(e.target.value)}
                                            placeholder="Enter new password"
                                            required
                                            className="form-input"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowNewPassword(!showNewPassword)}
                                            className="toggle-password"
                                        >
                                            {showNewPassword ? <EyeOff className="eye-icon" /> : <Eye className="eye-icon" />}
                                        </button>
                                    </div>
                                </div>
                                
                                <div className="form-group">
                                    <label htmlFor="confirmPassword" className="form-label">Confirm Password</label>
                                    <div className="input-wrapper">
                                        <Lock className="input-icon" />
                                        <input
                                            type={showConfirmPassword ? "text" : "password"}
                                            id="confirmPassword"
                                            value={confirmPassword}
                                            onChange={(e) => setConfirmPassword(e.target.value)}
                                            placeholder="Confirm new password"
                                            required
                                            className="form-input"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                            className="toggle-password"
                                        >
                                            {showConfirmPassword ? <EyeOff className="eye-icon" /> : <Eye className="eye-icon" />}
                                        </button>
                                    </div>
                                </div>
                                
                                {isError && message && (
                                    <div className="error-message">
                                        <AlertCircle className="error-icon" />
                                        <p>{message}</p>
                                    </div>
                                )}
                                
                                <button type="submit" disabled={isLoading} className="submit-button">
                                    {isLoading ? (
                                        <span className="loading-content">
                                            <svg className="spinner" viewBox="0 0 24 24">
                                                <circle className="spinner-circle" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                                                <path className="spinner-path" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                            </svg>
                                            Resetting...
                                        </span>
                                    ) : (
                                        'Reset Password'
                                    )}
                                </button>
                            </form>
                            
                            <div className="back-link">
                                <Link to="/login" className="back-text-button">
                                    <ArrowLeft className="button-icon" />
                                    Back to login
                                </Link>
                            </div>
                        </>
                    )}
                </div>
                
                <p className="support-text">
                    Need help? <a href="#" className="support-link">Contact support</a>
                </p>
            </div>
        </section>
    );
};

export default ResetPassword;
