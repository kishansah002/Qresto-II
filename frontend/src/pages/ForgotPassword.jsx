import React, { useState } from 'react';
import axios from 'axios';
import '../css/forgotPassword.css';

const ForgotPassword = () => {
    const [email, setEmail] = useState('');
    const [message, setMessage] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const response = await axios.post(`${import.meta.env.VITE_BACKEND_URL}/forgot-password`, { email });
            setMessage(response.data.message);
        } catch (error) {
            setMessage('Error sending password reset email.');
        }
    };

    return (
        <section id='forgotpassword-page'>
            <div id='namedes-box'>
                <h1 id='name'>QResto</h1>
                <p id='des'>Redefining the art of dining with top-notch service, gourmet dishes, and a seamless digital touch. Taste the difference!</p>
            </div>
            <div className="forgot-password-container">
                <h2>Forgot Password</h2>
                <form onSubmit={handleSubmit}>
                    <label htmlFor="email">Email:</label>
                    <input
                        type="email"
                        id="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                    />
                    <button type="submit">Send Reset Link</button>
                </form>
                {message && <p>{message}</p>}
            </div>
        </section>
    );
};

export default ForgotPassword;
