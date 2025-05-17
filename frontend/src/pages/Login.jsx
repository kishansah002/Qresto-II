import React, { useState } from 'react';
import axios from 'axios';
import '../css/login.css';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

function Login() {
    const navigate = useNavigate();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [errorMessage, setErrorMessage] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        const user = { email, password };
        try {
          const res = await axios.post(`${import.meta.env.VITE_BACKEND_URL}/login`, user);
          if (res.data.message === 'Login successful') {
            localStorage.setItem('token', res.data.token);
            toast.info('Logged in successfully');
            setTimeout(() => {
              navigate('/');
            }, 1000); // Delay navigation by 1 second to allow toast to show
          } else {
            setErrorMessage(res.data.message);
          }
        } catch (err) {
          if (err.response && err.response.data && err.response.data.message) {
            setErrorMessage(err.response.data.message);
          } else {
            setErrorMessage('Login failed');
          }
        }
      };
      

    return (
        <section id='login-body'>
            <div id='namedes-box'>
                <h1 id='name'>QResto</h1>
                <p id='des'>Redefining the art of dining with top-notch service, gourmet dishes, and a seamless digital touch. Taste the difference!</p>
            </div>
            <div id='login-page'>
                <h2>Login</h2>
                <form onSubmit={handleSubmit} id='login-form'>
                    <label htmlFor="email">Email:</label>
                    <input type="email" id="email" name="email" placeholder='Enter Email' value={email} onChange={(e) => setEmail(e.target.value)} required />

                    <label htmlFor="password">Password:</label>
                    <input type="password" id="password" name="password" placeholder='Enter Password' value={password} onChange={(e) => setPassword(e.target.value)} required />
                    <p id='forgot-password'><Link to="/forgot-password">Forgot Password?</Link></p>
                    {errorMessage && <p className="error-message">{errorMessage}</p>}
                    <button type="submit">Login</button>
                </form>
                <p id='createAcc'>Don't have an account? <Link to="/signup">Create Now!</Link></p>
            </div>
        </section>
    );
}

export default Login;
