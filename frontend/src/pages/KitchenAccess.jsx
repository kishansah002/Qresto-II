import React, { useState, useEffect } from 'react';
import Navbar from '../components/Navbar';
import Username from '../components/Username';
import api from '../services/api';
import '../css/kitchenAccess.css';
import {
  ChefHat,
  User,
  Lock,
  Eye,
  EyeOff,
  KeyRound,
  CheckCircle,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';

const KitchenAccess = () => {
  const [loading, setLoading] = useState(true);
  const [kitchenUser, setKitchenUser] = useState(null); // null = not fetched yet, false = doesn't exist

  // Create form
  const [createUsername, setCreateUsername] = useState('');
  const [createPassword, setCreatePassword] = useState('');
  const [showCreatePassword, setShowCreatePassword] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  // Change password
  const [showChangePasswordForm, setShowChangePasswordForm] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  // Status
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  // Alert
  const [alert, setAlert] = useState(null); // { type: 'success' | 'error', message: '' }

  const showAlert = (type, message) => {
    setAlert({ type, message });
    setTimeout(() => setAlert(null), 4000);
  };

  const fetchKitchenUser = async () => {
    try {
      setLoading(true);
      const res = await api.get('/api/kitchen');
      if (res.data.exists) {
        setKitchenUser(res.data);
      } else {
        setKitchenUser(false);
      }
    } catch (err) {
      console.error('Error fetching kitchen user:', err);
      showAlert('error', 'Failed to load kitchen access data.');
      setKitchenUser(false);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchKitchenUser();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!createUsername.trim() || !createPassword.trim()) {
      showAlert('error', 'Username and password are required.');
      return;
    }
    if (/\s/.test(createUsername)) {
      showAlert('error', 'Username must not contain spaces.');
      return;
    }
    if (createPassword.length < 6) {
      showAlert('error', 'Password must be at least 6 characters.');
      return;
    }

    try {
      setIsCreating(true);
      await api.post('/api/kitchen', {
        username: createUsername.trim(),
        password: createPassword,
      });
      showAlert('success', 'Kitchen access created successfully!');
      setCreateUsername('');
      setCreatePassword('');
      await fetchKitchenUser();
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to create kitchen access.';
      showAlert('error', msg);
    } finally {
      setIsCreating(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!newPassword.trim()) {
      showAlert('error', 'New password is required.');
      return;
    }
    if (newPassword.length < 6) {
      showAlert('error', 'Password must be at least 6 characters.');
      return;
    }

    try {
      setIsChangingPassword(true);
      await api.put('/api/kitchen/password', { newPassword });
      showAlert('success', 'Password changed successfully!');
      setNewPassword('');
      setShowChangePasswordForm(false);
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to change password.';
      showAlert('error', msg);
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleStatusUpdate = async (status) => {
    try {
      setIsUpdatingStatus(true);
      const res = await api.put('/api/kitchen/status', { status });
      showAlert('success', res.data.message);
      setKitchenUser((prev) => ({ ...prev, status }));
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to update status.';
      showAlert('error', msg);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  return (
    <section className="kitchen-access-wrapper">
      <Navbar />
      <div className="kitchen-access-container">

        {/* Left Section */}
        <div className="kitchen-access-left">
          <div className="kitchen-display-section">
            <div className="kitchen-icon-wrapper">
              <ChefHat strokeWidth={1.5} />
            </div>
            <h2 className="kitchen-left-title">Kitchen Access</h2>
            <p className="kitchen-left-subtitle">
              Manage your kitchen staff login credentials and access control
            </p>
            {kitchenUser && (
              <div className="kitchen-status-display">
                <span className={`status-badge-large ${kitchenUser.status}`}>
                  <span className={`status-dot ${kitchenUser.status}`}></span>
                  {kitchenUser.status === 'active' ? 'Active' : 'Disabled'}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Right Section */}
        <div className="kitchen-access-right">
          <div className="kitchen-controls-wrapper">

            <div className="kitchen-access-header">
              <h1>
                {loading
                  ? 'Kitchen Access Manager'
                  : kitchenUser
                  ? 'Manage Kitchen Access'
                  : 'Setup Kitchen Access'}
              </h1>
              <p className="kitchen-access-subtitle">
                {kitchenUser
                  ? 'View and manage your kitchen staff credentials'
                  : 'Create login credentials for your kitchen staff'}
              </p>
            </div>

            {/* Alert */}
            {alert && (
              <div className={`kitchen-alert ${alert.type}`}>
                {alert.type === 'success' ? (
                  <CheckCircle className="kitchen-alert-icon" />
                ) : (
                  <AlertCircle className="kitchen-alert-icon" />
                )}
                {alert.message}
              </div>
            )}

            {/* Loading state */}
            {loading && (
              <div className="kitchen-loading-state">
                <div className="kitchen-spinner"></div>
                <p className="kitchen-loading-text">Loading kitchen access...</p>
              </div>
            )}

            {/* Create Form - no kitchen user exists */}
            {!loading && kitchenUser === false && (
              <form onSubmit={handleCreate}>
                <div className="kitchen-control-section">
                  <div className="kitchen-section-header">
                    <User className="kitchen-section-icon" />
                    <h3>Create Kitchen Login</h3>
                  </div>

                  <div className="kitchen-form-group">
                    <label htmlFor="k-username">Username</label>
                    <div className="kitchen-input-wrapper">
                      <input
                        id="k-username"
                        type="text"
                        className="kitchen-input"
                        placeholder="e.g., kitchen_staff"
                        value={createUsername}
                        onChange={(e) => setCreateUsername(e.target.value.replace(/\s/g, ''))}
                        autoComplete="off"
                      />
                      <User className="kitchen-input-icon" />
                    </div>
                    <p style={{ fontSize: '0.75rem', color: '#9ca3af', marginTop: '0.3rem' }}>
                      Spaces are not allowed in username
                    </p>
                  </div>

                  <div className="kitchen-form-group">
                    <label htmlFor="k-password">Password</label>
                    <div className="kitchen-input-wrapper">
                      <input
                        id="k-password"
                        type={showCreatePassword ? 'text' : 'password'}
                        className="kitchen-input"
                        placeholder="Minimum 6 characters"
                        value={createPassword}
                        onChange={(e) => setCreatePassword(e.target.value)}
                        autoComplete="new-password"
                      />
                      <button
                        type="button"
                        className="kitchen-password-toggle"
                        onClick={() => setShowCreatePassword((v) => !v)}
                        tabIndex={-1}
                      >
                        {showCreatePassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="kitchen-control-section">
                  <div className="kitchen-actions-group">
                    <button
                      type="submit"
                      className="kitchen-action-button btn-primary"
                      disabled={isCreating}
                    >
                      <ChefHat className="kitchen-button-icon" />
                      <span>{isCreating ? 'Creating...' : 'Create Kitchen Access'}</span>
                    </button>
                  </div>
                </div>

                <div className="kitchen-control-section">
                  <div className="kitchen-info-box">
                    <div className="kitchen-info-header">
                      <ShieldCheck className="kitchen-info-icon" />
                      <h4>Security Note</h4>
                    </div>
                    <ul className="kitchen-info-list">
                      <li>Password is stored with bcrypt encryption</li>
                      <li>Kitchen staff can only view orders</li>
                      <li>You can disable access anytime</li>
                    </ul>
                  </div>
                </div>
              </form>
            )}

            {/* Management View - kitchen user exists */}
            {!loading && kitchenUser && (
              <>
                {/* Username & Status info */}
                <div className="kitchen-control-section">
                  <div className="kitchen-section-header">
                    <User className="kitchen-section-icon" />
                    <h3>Kitchen Account</h3>
                  </div>

                  <div className="kitchen-actions-group" style={{ gap: '0.5rem' }}>
                    <div className="kitchen-info-row">
                      <span className="kitchen-info-label">Username</span>
                      <span className="kitchen-info-value">{kitchenUser.username}</span>
                    </div>
                    <div className="kitchen-info-row">
                      <span className="kitchen-info-label">Status</span>
                      <span className={`status-badge-inline ${kitchenUser.status}`}>
                        <span className={`status-dot-inline ${kitchenUser.status}`}></span>
                        {kitchenUser.status === 'active' ? 'Active' : 'Disabled'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="kitchen-divider"></div>

                {/* Actions */}
                <div className="kitchen-control-section">
                  <div className="kitchen-section-header">
                    <KeyRound className="kitchen-section-icon" />
                    <h3>Actions</h3>
                  </div>

                  <div className="kitchen-actions-group">
                    {/* Change Password */}
                    <button
                      type="button"
                      className="kitchen-action-button btn-secondary"
                      onClick={() => {
                        setShowChangePasswordForm((v) => !v);
                        setNewPassword('');
                      }}
                    >
                      <Lock className="kitchen-button-icon" />
                      <span>{showChangePasswordForm ? 'Cancel' : 'Change Password'}</span>
                    </button>

                    {showChangePasswordForm && (
                      <form
                        onSubmit={handleChangePassword}
                        className="kitchen-change-password-form"
                      >
                        <div className="kitchen-form-group">
                          <label htmlFor="k-new-password">New Password</label>
                          <div className="kitchen-input-wrapper">
                            <input
                              id="k-new-password"
                              type={showNewPassword ? 'text' : 'password'}
                              className="kitchen-input"
                              placeholder="Minimum 6 characters"
                              value={newPassword}
                              onChange={(e) => setNewPassword(e.target.value)}
                              autoComplete="new-password"
                            />
                            <button
                              type="button"
                              className="kitchen-password-toggle"
                              onClick={() => setShowNewPassword((v) => !v)}
                              tabIndex={-1}
                            >
                              {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                          </div>
                        </div>
                        <button
                          type="submit"
                          className="kitchen-action-button btn-primary"
                          disabled={isChangingPassword}
                        >
                          <KeyRound className="kitchen-button-icon" />
                          <span>{isChangingPassword ? 'Saving...' : 'Save New Password'}</span>
                        </button>
                      </form>
                    )}

                    {/* Enable / Disable Toggle */}
                    <div className="kitchen-toggle-row">
                      <div className="kitchen-toggle-info">
                        <span className="kitchen-toggle-label">Kitchen Access</span>
                        <span className={`kitchen-toggle-status ${kitchenUser.status}`}>
                          {kitchenUser.status === 'active' ? 'Enabled' : 'Disabled'}
                        </span>
                      </div>
                      <button
                        type="button"
                        className={`kitchen-toggle-switch ${kitchenUser.status === 'active' ? 'on' : 'off'}`}
                        disabled={isUpdatingStatus}
                        onClick={() =>
                          handleStatusUpdate(kitchenUser.status === 'active' ? 'disabled' : 'active')
                        }
                        aria-label="Toggle kitchen access"
                      >
                        <span className="kitchen-toggle-thumb"></span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="kitchen-control-section">
                  <div className="kitchen-info-box">
                    <div className="kitchen-info-header">
                      <ShieldCheck className="kitchen-info-icon" />
                      <h4>Quick Guide</h4>
                    </div>
                    <ul className="kitchen-info-list">
                      <li>Use these credentials to log in on kitchen displays</li>
                      <li>Disable access to block kitchen staff login</li>
                      <li>Change password regularly for security</li>
                    </ul>
                  </div>
                </div>
              </>
            )}

          </div>
        </div>
      </div>
    </section>
  );
};

export default KitchenAccess;

