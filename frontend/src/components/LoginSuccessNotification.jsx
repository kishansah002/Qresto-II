import React, { useEffect } from 'react';
import { toast } from 'react-toastify';

const LoginSuccessNotification = () => {
  useEffect(() => {
    toast.success('You have logged in successfully!');
  }, []);

  return null; // This component does not render anything visible
};

export default LoginSuccessNotification;
