import React, { useState, useEffect } from 'react';
import QRCode from 'react-qr-code';
import { useParams } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Username from '../components/Username';
import MenuPage from './MenuPage';
import '../css/generateQr.css';
import '../css/MenuPage.css';
import menuservice from '../services/menuservice';
import { Download, Printer, Eye, Palette } from 'lucide-react';

const API_BASE_URL = import.meta.env.VITE_FRONTEND_URL;

const GenerateQr = () => {
  const { email } = useParams();
  const [showMenuPopup, setShowMenuPopup] = useState(false);
  const [themeId, setThemeId] = useState(2);

  useEffect(() => {
    // Fetch current user theme from backend on component mount
    const fetchUserTheme = async () => {
      try {
        const token = localStorage.getItem('accessToken');
        if (token) {
          const response = await menuservice.getUserTheme(token);
          if (response && response.data && response.data.theme_id) {
            setThemeId(response.data.theme_id);
          }
        }
      } catch (error) {
        console.error('Failed to fetch user theme:', error);
      }
    };
    fetchUserTheme();
  }, []);

  const handleThemeChange = async (event) => {
    const selectedThemeId = parseInt(event.target.value, 10);
    setThemeId(selectedThemeId);
    try {
      const token = localStorage.getItem('accessToken');
      if (token) {
        await menuservice.updateUserTheme(selectedThemeId, token);
      }
    } catch (error) {
      console.error('Failed to update user theme:', error);
    }
  };

  const qrValue = `${API_BASE_URL}/menu/${email}`;

  const downloadQRCode = () => {
    const svg = document.getElementById('qrCodeCanvas');
    if (svg) {
      const serializer = new XMLSerializer();
      const svgString = serializer.serializeToString(svg);

      const img = new Image();
      const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);

      img.onload = () => {
        const canvasSize = 500;
        const padding = 15; // 15px padding all around
        const canvas = document.createElement('canvas');
        canvas.width = canvasSize;
        canvas.height = canvasSize;
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, canvasSize, canvasSize);

        const qrSize = canvasSize - padding * 2;
        const x = padding;
        const y = padding;
        ctx.drawImage(img, x, y, qrSize, qrSize);

        // Same styling as above
        const text = 'QResto.in';
        const fontSize = 30;
        const fontWeight = 'bold';
        const fontFamily = 'Arial';

        ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'center';

        const textMetrics = ctx.measureText(text);
        const textWidth = textMetrics.width;
        const paddingX = 10;
        const paddingY = 10;

        const rectWidth = textWidth + paddingX * 2;
        const rectHeight = fontSize + paddingY * 2;

        const rectX = canvasSize / 2 - rectWidth / 2;
        const rectY = canvasSize * 0.5 - rectHeight / 2;

        ctx.fillStyle = 'white';
        ctx.fillRect(rectX, rectY, rectWidth, rectHeight);

        ctx.fillStyle = 'black';
        ctx.fillText(text, canvasSize / 2, canvasSize * 0.5);

        // Export as JPEG
        canvas.toBlob((blob) => {
          if (blob) {
            const jpgUrl = URL.createObjectURL(blob);
            const downloadLink = document.createElement('a');
            downloadLink.href = jpgUrl;
            downloadLink.download = 'menu_qr_code.jpg';
            document.body.appendChild(downloadLink);
            downloadLink.click();
            document.body.removeChild(downloadLink);
            URL.revokeObjectURL(jpgUrl);
          }
        }, 'image/jpeg', 1.0);

        URL.revokeObjectURL(url);
      };

      img.src = url;
    }
  };

  const printQRCode = () => {
    const svg = document.getElementById('qrCodeCanvas');
    if (svg) {
      const serializer = new XMLSerializer();
      const svgString = serializer.serializeToString(svg);

      const img = new Image();
      const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);

      img.onload = () => {
        const canvasSize = 500;
        const canvas = document.createElement('canvas');
        canvas.width = canvasSize;
        canvas.height = canvasSize;
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, canvasSize, canvasSize);

        const qrSize = canvasSize * 0.8;
        const x = (canvasSize - qrSize) / 2;
        const y = (canvasSize - qrSize) / 2;
        ctx.drawImage(img, x, y, qrSize, qrSize);

        // Same styling as above
        const text = 'QResto.in';
        const fontSize = 30;
        const fontWeight = 'bold';
        const fontFamily = 'Arial';

        ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'center';

        const textMetrics = ctx.measureText(text);
        const textWidth = textMetrics.width;
        const paddingX = 10;
        const paddingY = 10;

        const rectWidth = textWidth + paddingX * 2;
        const rectHeight = fontSize + paddingY * 2;

        const rectX = canvasSize / 2 - rectWidth / 2;
        const rectY = canvasSize * 0.5 - rectHeight / 2;

        ctx.fillStyle = 'white';
        ctx.fillRect(rectX, rectY, rectWidth, rectHeight);

        ctx.fillStyle = 'black';
        ctx.fillText(text, canvasSize / 2, canvasSize * 0.5);

        // Prepare data url for print
        const dataUrl = canvas.toDataURL('image/png');
        const printWindow = window.open('', '_blank');
        if (printWindow) {
          printWindow.document.write(`<html><head><title>Print QR Code</title></head><body style="margin:0;display:flex;justify-content:center;align-items:center;height:100vh;background:#fff;">`);
          printWindow.document.write(`<img src="${dataUrl}" style="max-width:100%;height:auto;" />`);
          printWindow.document.write('</body></html>');
          printWindow.document.close();
          printWindow.focus();
          printWindow.print();
          printWindow.close();
        }

        URL.revokeObjectURL(url);
      };

      img.src = url;
    }
  };

  if (!email) {
    return (
      <section id="generate-qr-section" className="generate-qr-wrapper">
        <Navbar />
        <Username />
        <div className="generateqr-container">
          <div className="generateqr-header">
            <h1>Generate Your QR Code</h1>
          </div>
          <div className="generateqr-content">
            <p className="error-text">Email not found in URL.</p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id="generate-qr-section" className="generate-qr-wrapper">
      <Navbar />
      <div className="generateqr-container">
        {/* Left Section - QR Code Display */}
        <div className="generateqr-left">
          <div className="qr-display-section">
            <div className="qr-code-wrapper">
              <QRCode id="qrCodeCanvas" value={qrValue} size={256} level="H" />
              <div className="qr-branding-overlay">
                QResto.in
              </div>
            </div>
            <h2 className="qr-title">Your Menu QR Code</h2>
            <p className="qr-scan-message">Scan to view your digital menu</p>
          </div>
        </div>

        {/* Right Section - Controls */}
        <div className="generateqr-right">
          <div className="controls-wrapper">
            <div className="generateqr-header">
              <h1>QR Code Manager</h1>
              <p className="generateqr-subtitle">Customize and download your restaurant's QR code</p>
            </div>

            {/* Theme Selector */}
            {/* <div className="control-section">
              <div className="section-header">
                <Palette className="section-icon" />
                <h3>Menu Theme</h3>
              </div>
              <select 
                value={themeId} 
                onChange={handleThemeChange} 
                className="theme-select"
              >
                <option value={1}>Theme 1 - Classic</option>
                <option value={2}>Theme 2 - Modern</option>
              </select>
            </div> */}

            {/* Action Buttons */}
            <div className="control-section">
              <div className="section-header">
                <Download className="section-icon" />
                <h3>Actions</h3>
              </div>
              <div className="actions-group">
                <button onClick={downloadQRCode} className="action-button action-button-primary">
                  <Download className="button-icon" />
                  <span>Download QR Code</span>
                </button>
                <button onClick={printQRCode} className="action-button action-button-secondary">
                  <Printer className="button-icon" />
                  <span>Print QR Code</span>
                </button>
              </div>
            </div>

            {/* Info Section */}
            <div className="control-section">
              <div className="info-box">
                <div className="info-header">
                  <svg className="info-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <h4>Quick Guide</h4>
                </div>
                <ul className="info-list">
                  {/* <li>Choose your preferred menu theme</li> */}
                  <li>Download or print your QR code</li>
                  <li>Place it on restaurant tables</li>
                  <li>Customers scan to view menu</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Menu Preview Modal */}
      {showMenuPopup && (
        <div className="modal-overlay" onClick={() => setShowMenuPopup(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setShowMenuPopup(false)} className="modal-close-button">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
            <MenuPage email={email} />
          </div>
        </div>
      )}
    </section>
  );
};

export default GenerateQr;