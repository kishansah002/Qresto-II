import React, { useState, useEffect } from 'react'
import Navbar from '../components/Navbar'
import '../css/home.css'
import Username from '../components/Username'
import SubscriptionNotification from '../components/SubscriptionNotification'
import api from '../services/api'
const axios = api

const Home = () => {
  const [subscriptionEndDate, setSubscriptionEndDate] = useState(null)

  useEffect(() => {
    const fetchSubscription = async () => {
      try {
        const token = localStorage.getItem('accessToken')
        if (!token) return
        const res = await axios.get('/api/subscription/plan')
        setSubscriptionEndDate(res.data.endDate)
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
