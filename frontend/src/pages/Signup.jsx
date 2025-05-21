import React, { useState } from 'react';
import axios from 'axios';
import '../css/signup.css';
import { Link, useNavigate } from 'react-router-dom';

function Signup() {
    const navigate = useNavigate();
    const [cafename, setCafename] = useState('');
    const [email, setEmail] = useState('');
    const [phoneNumber, setPhoneNumber] = useState('');
    const [address, setAddress] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [message, setMessage] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        console.log("Form submitted!");
        if (password !== confirmPassword) {
            alert('Passwords do not match');
            return;
        }
        const user = { cafename, email, phone_number: phoneNumber, address, password };
        try {
            const res = await axios.post(`${import.meta.env.VITE_BACKEND_URL}/signup`, user);
            setMessage(res.data.message); // Set the message
            if (res.data.message === 'Registration successful! Please check your email to verify your account before logging in.') {
                // navigate('/login');
            }
        } catch (err) {
            console.error(err);
            if (err.response && err.response.data) {
                setMessage(err.response.data.message); // Set the error message
            } else {
                setMessage('Signup failed');
            }
        }
    };

    return (
        <section id='signup-body'>
            <div id='signup-page'>
                <div id='namedes-box'>
                    <h1 id='name'>QResto</h1>
                    <p id='des'>Redefining the art of dining with top-notch service, gourmet dishes, and a seamless digital touch. Taste the difference!</p>
                </div>
                <div id='signup-box'>
                    <h2>Sign Up</h2>
                    <form onSubmit={handleSubmit} id='signup-form'>
                        <label htmlFor="cafename">Your Business Name:</label>
                        <input type="text" id="cafename" name="cafename" placeholder='Enter Your Business Name' value={cafename} onChange={(e) => setCafename(e.target.value)} required />

                        <label htmlFor="email">Email:</label>
                        <input type="email" id="email" name="email" placeholder='Enter Email' value={email} onChange={(e) => setEmail(e.target.value)} required />

                        <label htmlFor="phone-number">Phone Number:</label>
                        <input type="tel" id="phone-number" name="phone-number" placeholder='Enter Your Mobile Number' value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} required />

                        <label htmlFor="address">Address:</label>
                        <input type="text" id="address" name="address" placeholder='Enter Your Address' value={address} onChange={(e) => setAddress(e.target.value)} required />

                        <label htmlFor="password">Password:</label>
                        <input type="password" id="password" name="password" placeholder='Password' value={password} onChange={(e) => setPassword(e.target.value)} required />

                        <label htmlFor="confirm-password">Confirm Password:</label>
                        <input type="password" id="confirm-password" name="confirm-password" placeholder='Confirm Password' value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
                        {message && <p className="verification-message">{message}</p>}
                        <button type="submit">Sign Up</button>
                    </form>
                    <p id='haveAcc'>Have an account? <Link to="/login">Login Now!</Link></p>
                </div>
            </div>
        </section>
    );
}

export default Signup;
