import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import Navbar from '../components/Navbar';
import '../css/feedback.css';

const Feedback = () => {
  const [stars, setStars] = useState(0);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const formRef = useRef(null);

  const handleStarClick = (starValue) => {
    setStars(starValue);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (stars === 0) {
      alert('Please provide a star rating.');
      return;
    }
    setSubmitting(true);
    try {
      const token = localStorage.getItem('token');
      await axios.post(
        `${import.meta.env.VITE_BACKEND_URL}/api/feedback`,
        { stars, message },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        }
      );
      alert('Feedback submitted successfully!');
      // Stay on the same page after submission
      setStars(0);
      setMessage('');
    } catch (error) {
      console.error('Error submitting feedback:', error);
      alert('Failed to submit feedback. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClickOutside = (event) => {
    if (formRef.current && !formRef.current.contains(event.target)) {
      setStars(0);
      setMessage('');
    }
  };

  useEffect(() => {
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  return (
    <section id="feedback-section">
      <Navbar />
      <div className="feedback-container" ref={formRef}>
        <div className="feedback-header">
          <h1>Feedback</h1>
        </div>
        <form className="feedback-content" onSubmit={handleSubmit}>
          <div className="feedback-field">
            <label>Rate us (out of 5 stars):</label>
            <div style={{ display: 'flex', gap: '8px', fontSize: '24px', cursor: 'pointer' }}>
              {[1, 2, 3, 4, 5].map((star) => (
                <span
                  key={star}
                  onClick={() => handleStarClick(star)}
                  style={{ color: star <= stars ? '#ffc107' : '#e4e5e9' }}
                  role="button"
                  aria-label={`${star} star`}
                >
                  &#9733;
                </span>
              ))}
            </div>
          </div>
          <div className="feedback-field">
            <label>Message:</label>
            <textarea
              name="message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows="5"
              placeholder="Write your feedback here..."
              required
            />
          </div>
          <div className="feedback-actions">
            <button type="submit" disabled={submitting}>
              {submitting ? 'Submitting...' : 'Submit'}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
};

export default Feedback;
