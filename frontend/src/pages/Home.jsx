import React, { useState, useEffect } from 'react'
import Navbar from '../components/Navbar'
import '../css/home.css'
import Username from '../components/Username'
import SubscriptionNotification from '../components/SubscriptionNotification'
import axios from 'axios'

const Home = () => {
  const [subscriptionEndDate, setSubscriptionEndDate] = useState(null)

  useEffect(() => {
    const fetchSubscription = async () => {
      try {
        const token = localStorage.getItem('token')
        if (!token) return
        const res = await axios.get(`${import.meta.env.VITE_BACKEND_URL}/api/user/subscription`, {
          headers: {
            Authorization: `Bearer ${token}`
          }
        })
        setSubscriptionEndDate(res.data.subscriptionEndDate)
      } catch (err) {
        console.error('Failed to fetch subscription:', err)
      }
    }
    fetchSubscription()
  }, [])

  return (
    <div>
      <section id='home-Area'>
        <Navbar />
        <Username />
        <div id="welcome-page">
          <h1>WELCOME</h1>
          <h2>To QResto..</h2>
          <p>Start converting your paper menu into a sleek digital experience.</p>
        </div>
        {subscriptionEndDate && <SubscriptionNotification subscriptionEndDate={subscriptionEndDate} />}
      </section>
    </div>
  )
}

export default Home
