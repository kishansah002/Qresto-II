import { useState } from 'react';
import axios from 'axios';
import { Link, useNavigate } from 'react-router';
import '../css/signup.css';
import { Eye, EyeOff, Mail, Lock, Building2, Phone, MapPin, Utensils, CheckCircle, AlertCircle, ArrowRight, ArrowLeft } from 'lucide-react';

function Signup() {
    const navigate = useNavigate();
    const [step, setStep] = useState(1); // Step 1 or Step 2
    const [cafename, setCafename] = useState('');
    const [email, setEmail] = useState('');
    const [phoneNumber, setPhoneNumber] = useState('');
    const [address, setAddress] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [message, setMessage] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [isLoading, setIsLoading] = useState(false);

    const handleContinue = (e) => {
        e.preventDefault();
        
        // Validate Step 1 fields
        if (!cafename.trim()) {
            setMessage('Business name is required');
            return;
        }
        if (!email.trim()) {
            setMessage('Email is required');
            return;
        }
        if (!phoneNumber.trim()) {
            setMessage('Phone number is required');
            return;
        }
        if (!address.trim()) {
            setMessage('Address is required');
            return;
        }

        // Clear message and move to step 2
        setMessage('');
        setStep(2);
    };

    const handleBack = () => {
        setMessage('');
        setStep(1);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (password !== confirmPassword) {
            setMessage('Passwords do not match');
            return;
        }

        setIsLoading(true);
        setMessage('');

        const user = { cafename, email, phone_number: phoneNumber, address, password };
        try {
            const res = await axios.post(`${import.meta.env.VITE_BACKEND_URL}/signup`, user);
            setMessage(res.data.message);
            if (res.data.message === 'Registration successful! Please check your email to verify your account before logging in.') {
                // Optionally navigate after a delay
                // setTimeout(() => navigate('/login'), 3000);
            }
        } catch (err) {
            console.error(err);
            if (err.response && err.response.data) {
                setMessage(err.response.data.message);
            } else {
                setMessage('Signup failed');
            }
        } finally {
            setIsLoading(false);
        }
    };

    const isSuccessMessage = message === 'Registration successful! Please check your email to verify your account before logging in.';

    return (
        <div className="signup-container">
            {/* Left Section - Branding */}
            <div className="signup-branding">
                <div className="signup-branding-content">
                    {/* Logo */}
                    <div className="signup-logo-section">
                        <div className="signup-logo-icon">
                            <Utensils />
                        </div>
                        <h1 className="signup-brand-name">QResto</h1>
                    </div>

                    {/* Description */}
                    <div className="signup-description-section">
                        <h2>Join QResto Today!</h2>
                        <p className="signup-description-text">
                            Redefining the art of dining with top-notch service, gourmet dishes, and a seamless digital touch. Taste the difference!
                        </p>
                        
                        {/* Benefits */}
                        <div className="signup-benefits-list">
                            <div className="signup-benefit-item">
                                <div className="signup-benefit-dot"></div>
                                <span className="signup-benefit-text">Easy digital menu setup</span>
                            </div>
                            <div className="signup-benefit-item">
                                <div className="signup-benefit-dot"></div>
                                <span className="signup-benefit-text">Manage orders efficiently</span>
                            </div>
                            <div className="signup-benefit-item">
                                <div className="signup-benefit-dot"></div>
                                <span className="signup-benefit-text">Grow your restaurant business</span>
                            </div>
                        </div>
                    </div>

                    {/* Decorative Circles */}
                    <div className="signup-decorative-elements">
                        <div className="signup-decorative-circle signup-circle-1"></div>
                        <div className="signup-decorative-circle signup-circle-2"></div>
                        <div className="signup-decorative-circle signup-circle-3"></div>
                    </div>
                </div>
            </div>

            {/* Right Section - Signup Form */}
            <div className="signup-form-section">
                <div className="signup-form-wrapper">
                    <div className="signup-form-card">
                        {/* Header */}
                        <div className="signup-form-header">
                            <h2 className="signup-form-title">Sign Up</h2>
                            <p className="signup-form-subtitle">
                                {step === 1 ? 'Enter your business details' : 'Set up your password'}
                            </p>
                            
                            {/* Step Indicator */}
                            <div className="signup-step-indicator">
                                <div className={`signup-step-dot ${step === 1 ? 'active' : 'completed'}`}>
                                    {step === 2 ? '✓' : '1'}
                                </div>
                                <div className={`signup-step-line ${step === 2 ? 'active' : ''}`}></div>
                                <div className={`signup-step-dot ${step === 2 ? 'active' : ''}`}>2</div>
                            </div>
                        </div>

                        {/* Step 1 Form */}
                        {step === 1 && (
                            <form onSubmit={handleContinue} className="signup-form">
                                {/* Business Name Field */}
                                <div className="signup-form-group">
                                    <label htmlFor="cafename" className="signup-form-label">
                                        Your Business Name
                                    </label>
                                    <div className="signup-input-wrapper">
                                        <Building2 className="signup-input-icon" />
                                        <input
                                            type="text"
                                            id="cafename"
                                            name="cafename"
                                            placeholder="Enter Your Business Name"
                                            value={cafename}
                                            onChange={(e) => setCafename(e.target.value)}
                                            className="signup-form-input"
                                            required
                                        />
                                    </div>
                                </div>

                                {/* Email Field */}
                                <div className="signup-form-group">
                                    <label htmlFor="email" className="signup-form-label">
                                        Email
                                    </label>
                                    <div className="signup-input-wrapper">
                                        <Mail className="signup-input-icon" />
                                        <input
                                            type="email"
                                            id="email"
                                            name="email"
                                            placeholder="Enter Email"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            className="signup-form-input"
                                            required
                                        />
                                    </div>
                                </div>

                                {/* Phone Number Field */}
                                <div className="signup-form-group">
                                    <label htmlFor="phone-number" className="signup-form-label">
                                        Phone Number
                                    </label>
                                    <div className="signup-input-wrapper">
                                        <Phone className="signup-input-icon" />
                                        <input
                                            type="tel"
                                            id="phone-number"
                                            name="phone-number"
                                            placeholder="Enter Your Mobile Number"
                                            value={phoneNumber}
                                            onChange={(e) => setPhoneNumber(e.target.value)}
                                            className="signup-form-input"
                                            required
                                        />
                                    </div>
                                </div>

                                {/* Address Field */}
                                <div className="signup-form-group">
                                    <label htmlFor="address" className="signup-form-label">
                                        Address
                                    </label>
                                    <div className="signup-input-wrapper">
                                        <MapPin className="signup-input-icon" />
                                        <input
                                            type="text"
                                            id="address"
                                            name="address"
                                            placeholder="Enter Your Address"
                                            value={address}
                                            onChange={(e) => setAddress(e.target.value)}
                                            className="signup-form-input"
                                            required
                                        />
                                    </div>
                                </div>

                                {/* Continue Button */}
                                <button type="submit" className="signup-submit-button">
                                    <span className="signup-button-content">
                                        Continue
                                        <ArrowRight className="signup-button-icon" />
                                    </span>
                                </button>

                                {/* Message */}
                                {message && (
                                    <div className="signup-message-box signup-message-error">
                                        <AlertCircle className="signup-message-icon signup-message-icon-error" />
                                        <p className="signup-message-text signup-message-text-error">
                                            {message}
                                        </p>
                                    </div>
                                )}
                            </form>
                        )}

                        {/* Step 2 Form */}
                        {step === 2 && (
                            <form onSubmit={handleSubmit} className="signup-form">
                                {/* Password Field */}
                                <div className="signup-form-group">
                                    <label htmlFor="password" className="signup-form-label">
                                        Password
                                    </label>
                                    <div className="signup-input-wrapper">
                                        <Lock className="signup-input-icon" />
                                        <input
                                            type={showPassword ? 'text' : 'password'}
                                            id="password"
                                            name="password"
                                            placeholder="Password"
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            className="signup-form-input signup-password-input"
                                            required
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            className="signup-password-toggle"
                                        >
                                            {showPassword ? <EyeOff /> : <Eye />}
                                        </button>
                                    </div>
                                </div>

                                {/* Confirm Password Field */}
                                <div className="signup-form-group">
                                    <label htmlFor="confirm-password" className="signup-form-label">
                                        Confirm Password
                                    </label>
                                    <div className="signup-input-wrapper">
                                        <Lock className="signup-input-icon" />
                                        <input
                                            type={showConfirmPassword ? 'text' : 'password'}
                                            id="confirm-password"
                                            name="confirm-password"
                                            placeholder="Confirm Password"
                                            value={confirmPassword}
                                            onChange={(e) => setConfirmPassword(e.target.value)}
                                            className="signup-form-input signup-password-input"
                                            required
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                            className="signup-password-toggle"
                                        >
                                            {showConfirmPassword ? <EyeOff /> : <Eye />}
                                        </button>
                                    </div>
                                </div>

                                {/* Action Buttons */}
                                <div className="signup-action-buttons">
                                    <button
                                        type="button"
                                        onClick={handleBack}
                                        className="signup-back-button"
                                    >
                                        <ArrowLeft className="signup-button-icon" />
                                        Back
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={isLoading}
                                        className="signup-submit-button signup-submit-button-primary"
                                    >
                                        {isLoading ? (
                                            <span className="signup-loading-content">
                                                <svg className="signup-spinner" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                                    <circle className="signup-spinner-circle" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                                    <path className="signup-spinner-path" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                                </svg>
                                                Signing up...
                                            </span>
                                        ) : (
                                            'Sign Up'
                                        )}
                                    </button>
                                </div>

                                {/* Message */}
                                {message && (
                                    <div className={`signup-message-box ${isSuccessMessage ? 'signup-message-success' : 'signup-message-error'}`}>
                                        {isSuccessMessage ? (
                                            <CheckCircle className="signup-message-icon signup-message-icon-success" />
                                        ) : (
                                            <AlertCircle className="signup-message-icon signup-message-icon-error" />
                                        )}
                                        <p className={`signup-message-text ${isSuccessMessage ? 'signup-message-text-success' : 'signup-message-text-error'}`}>
                                            {message}
                                        </p>
                                    </div>
                                )}
                            </form>
                        )}

                        {/* Login Link */}
                        <div className="signup-login-section">
                            <p className="signup-login-text">
                                Have an account?{' '}
                                <Link to="/login" className="signup-login-link">
                                    Login Now!
                                </Link>
                            </p>
                        </div>
                    </div>

                    {/* Mobile Branding Description */}
                    <div className="signup-mobile-branding">
                        <p className="signup-mobile-branding-text">
                            Redefining the art of dining with top-notch service, gourmet dishes, and a seamless digital touch.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default Signup;
