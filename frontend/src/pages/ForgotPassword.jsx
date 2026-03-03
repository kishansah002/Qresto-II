import React, { useState } from 'react';
import axios from 'axios';
import { Mail, ArrowLeft, CheckCircle, AlertCircle, Utensils } from 'lucide-react';
import '../css/forgotPassword.css';

const ForgotPassword = () => {
    const [email, setEmail] = useState('');
    const [message, setMessage] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);
    const [isError, setIsError] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        setIsError(false);
        setIsSuccess(false);
        
        try {
            const response = await axios.post(`${import.meta.env.VITE_BACKEND_URL}/api/auth/forgot-password`, { email });
            setMessage(response.data.message);
            setIsSuccess(true);
            setIsLoading(false);
        } catch (error) {
            setMessage('Error sending password reset email.');
            setIsError(true);
            setIsLoading(false);
        }
    };

    const handleBackToLogin = () => {
        // Navigate back to login
        window.history.back();
    };

    return (
        <section id='forgotpassword-page'>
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
            
            <div className="forgot-password-container">
                <div className="form-card">
                    {isSuccess ? (
                        <div className="success-state">
                            <div className="icon-wrapper success-icon">
                                <CheckCircle className="icon" />
                            </div>
                            
                            <h2 className="form-title">Check your email</h2>
                            
                            <p className="success-message">
                                We've sent a password reset link to <strong>{email}</strong>
                            </p>
                            
                            <div className="info-box">
                                <p className="info-text">
                                    Didn't receive the email? Check your spam folder or{' '}
                                    <button 
                                        onClick={() => {
                                            setIsSuccess(false);
                                            setMessage('');
                                            setEmail('');
                                        }}
                                        className="link-button"
                                    >
                                        try another email address
                                    </button>
                                </p>
                            </div>
                            
                            <button
                                onClick={handleBackToLogin}
                                className="back-button"
                            >
                                <ArrowLeft className="button-icon" />
                                Back to login
                            </button>
                        </div>
                    ) : (
                        <>
                            <div className="icon-wrapper">
                                <Mail className="icon" />
                            </div>
                            
                            <h2 className="form-title">Forgot your password?</h2>
                            
                            <p className="form-description">
                                No worries! Enter your email address and we'll send you a link to reset your password.
                            </p>
                            
                            <form onSubmit={handleSubmit} className="reset-form">
                                <div className="form-group">
                                    <label htmlFor="email" className="form-label">Email address</label>
                                    <div className="input-wrapper">
                                        <Mail className="input-icon" />
                                        <input
                                            type="email"
                                            id="email"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            placeholder="Enter your email"
                                            required
                                            className="form-input"
                                        />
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
                                            Sending...
                                        </span>
                                    ) : (
                                        'Send reset link'
                                    )}
                                </button>
                            </form>
                            
                            <div className="back-link">
                                <button onClick={handleBackToLogin} className="back-text-button">
                                    <ArrowLeft className="button-icon" />
                                    Back to login
                                </button>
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

export default ForgotPassword;
