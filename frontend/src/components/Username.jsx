import React, { useEffect, useState } from 'react';
import axios from 'axios';
import '../css/userName.css';
const Username = () => {
    const [username, setUsername] = useState('');

    useEffect(() => {
        const fetchUsername = async () => {
            const token = localStorage.getItem('token');
            try {
                const response = await axios.get('http://localhost:3000/user', {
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
        <div id='username'>
            {username ? <p>Logged In user: {username}</p> : <p>Loading...</p>}
        </div>
    );
}

export default Username;
