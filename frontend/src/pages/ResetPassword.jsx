import React, { useState } from 'react';
import '../css/resetPassword.css';
import { Link, useNavigate } from 'react-router-dom';

const ResetPassword = () => {
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [message, setMessage] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        const queryParams = new URLSearchParams(window.location.search);
        const token = queryParams.get('token');

        if (newPassword !== confirmPassword) {
            setMessage('Passwords do not match.');
            return;
        }

        try {
            const response = await fetch(`${import.meta.env.VITE_BACKEND_URL}/reset-password`, { // Ensure correct URL
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token, newPassword })
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const result = await response.json();
            setMessage(result.message);
        } catch (err) {
            console.error('Error:', err.message);
            setMessage(`Internal Server Error: ${err.message}`);
        }
    };

    return (
        <section id='resetpassword-page'>
            <div id='namedes-box'>
                <h1 id='name'>QResto</h1>
                <p id='des'>Redefining the art of dining with top-notch service, gourmet dishes, and a seamless digital touch. Taste the difference!</p>
            </div>
            <div className="resetpassword-container">
                <h2>Reset Password</h2>
                <form onSubmit={handleSubmit}>
                    <div className="form-group">
                        <label htmlFor="newPassword">New Password:</label>
                        <input
                            type="password"
                            id="newPassword"
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            required
                        />
                    </div>
                    <div className="form-group">
                        <label htmlFor="confirmPassword">Confirm Password:</label>
                        <input
                            type="password"
                            id="confirmPassword"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            required
                        />
                    </div>
                    <button type="submit">Reset Password</button>
                </form>
                {message && <div id="message">{message}<Link to="/login"> login Now!</Link></div>}
            </div>
        </section>
    );
};

export default ResetPassword;
