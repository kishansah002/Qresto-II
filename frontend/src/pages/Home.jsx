import React from 'react'
import Navbar from '../components/Navbar'
import '../css/home.css'
import Username from '../components/Username'

const Home = () => {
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
      </section>
    </div>

  )
}

export default Home
