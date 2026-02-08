import React, { useEffect, useState } from 'react';
import api from '../services/api';
import '../css/userName.css';
const axios = api;
const Username = () => {
    const [username, setUsername] = useState('');

    useEffect(() => {
        const fetchUsername = async () => {
            const token = localStorage.getItem('accessToken');
            try {
                const response = await axios.get(`${import.meta.env.VITE_BACKEND_URL}/user`, {
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                });
                setUsername(response.data.username);
            } catch (error) {
                console.error('Error fetching user data:', error);
            }
        };

        fetchUsername();
    }, []);

    return (
        <div id='username' style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {username ? (
                <>
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="24"
                        height="24"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        style={{ marginRight: '8px' }}
                    >
                        <circle cx="12" cy="7" r="4" />
                        <path d="M5.5 21a6.5 6.5 0 0 1 13 0" />
                    </svg>
                    <span>{username}</span>
                </>
            ) : (
                <p>Loading...</p>
            )}
        </div>
    );
}

export default Username;
