import React, { useState, useEffect, useRef } from 'react';
import api from '../services/api';
import Navbar from '../components/Navbar';
import '../css/feedback.css';

const axios = api;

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
      const token = localStorage.getItem('accessToken');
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
    <section className="feedback-section">
      <Navbar />
      <div className="feedback-wrapper">
        <div className="feedback-container" ref={formRef}>
          {/* Left Section - Branding */}
          <div className="feedback-left">
            <div className="feedback-branding">
              <div className="feedback-icon-wrapper">
                <svg
                  className="feedback-icon"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"
                  />
                </svg>
              </div>
              <h2 className="feedback-branding-title">We Value Your Opinion</h2>
              <p className="feedback-branding-subtitle">
                Your feedback helps us improve QResto and provide better service
              </p>
              
              {/* Rating Preview */}
              <div className="rating-preview">
                {stars > 0 ? (
                  <p className="rating-text">
                    {stars === 5 && 'Excellent! ⭐'}
                    {stars === 4 && 'Great! 👍'}
                    {stars === 3 && 'Good! 😊'}
                    {stars === 2 && 'Fair 🙂'}
                    {stars === 1 && 'Poor 😞'}
                  </p>
                ) : (
                  <p className="rating-placeholder">Rate your experience</p>
                )}
              </div>
            </div>
          </div>

          {/* Right Section - Form */}
          <div className="feedback-right">
            <div className="feedback-form-wrapper">
              <div className="feedback-header">
                <h1>Share Your Feedback</h1>
                <p className="feedback-subtitle">Help us serve you better</p>
              </div>

              <form className="feedback-form" onSubmit={handleSubmit}>
                {/* Star Rating */}
                <div className="form-group">
                  <label className="form-label">
                    <svg
                      className="label-icon"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z"
                      />
                    </svg>
                    Rate Your Experience
                  </label>
                  <div className="star-rating">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        className={`star-button ${star <= stars ? 'active' : ''}`}
                        onClick={() => handleStarClick(star)}
                        aria-label={`${star} star`}
                      >
                        ★
                      </button>
                    ))}
                  </div>
                </div>

                {/* Message */}
                <div className="form-group">
                  <label className="form-label">
                    <svg
                      className="label-icon"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z"
                      />
                    </svg>
                    Your Message
                  </label>
                  <textarea
                    className="form-textarea"
                    name="message"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    rows="5"
                    placeholder="Tell us about your experience with QResto..."
                    required
                  />
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  className="submit-button"
                  disabled={submitting || stars === 0}
                >
                  {submitting ? (
                    <>
                      <svg className="spinner" viewBox="0 0 24 24">
                        <circle
                          className="spinner-circle"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                          fill="none"
                        />
                      </svg>
                      Submitting...
                    </>
                  ) : (
                    <>
                      <svg
                        className="button-icon"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"
                        />
                      </svg>
                      Submit Feedback
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Feedback;