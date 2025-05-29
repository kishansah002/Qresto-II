import React, { useState, useEffect } from 'react';
import QRCode from 'react-qr-code';
import { useParams } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Username from '../components/Username';
import MenuPage from './MenuPage';
import '../css/generateQr.css';
import '../css/MenuPage.css';
import menuservice from '../services/menuservice';

const API_BASE_URL = import.meta.env.VITE_FRONTEND_URL;

const GenerateQr = () => {
  const { email } = useParams();
  const [showMenuPopup, setShowMenuPopup] = useState(false);
  const [themeId, setThemeId] = useState(1);

  useEffect(() => {
    // Fetch current user theme from backend on component mount
    const fetchUserTheme = async () => {
      try {
        const token = localStorage.getItem('token');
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
      const token = localStorage.getItem('token');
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
      <section id="generate-qr-section" className="generate-qr-container">
        <Navbar />
        <Username />
        <div className="generateqr-container">
          <div className="generateqr-header">
            <h1>Generate Your QR Code</h1>
          </div>
          <div className="generateqr-content" style={{ textAlign: 'center' }}>
            <p>Email not found in URL.</p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id="generate-qr-section">
      <Navbar />
      <Username />
      <div className="generateqr-container">
        <div className="generateqr-header">
          <h1>Generate Your QR Code</h1>
        </div>
        <div className="generateqr-content" style={{ textAlign: 'center' }}>
          <div style={{ marginBottom: '20px' }}>
            <label>
              <input
                type="radio"
                name="theme"
                value="1"
                checked={themeId === 1}
                onChange={handleThemeChange}
              />
              Theme 1
            </label>
            <label style={{ marginLeft: '20px' }}>
              <input
                type="radio"
                name="theme"
                value="2"
                checked={themeId === 2}
                onChange={handleThemeChange}
              />
              Theme 2
            </label>
          </div>
          <div style={{ position: 'relative', display: 'inline-block' }}>
            <QRCode id="qrCodeCanvas" value={qrValue} size={256} level="H" />
            <div
              style={{
                position: 'absolute',
                top: '45%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                backgroundColor: 'white',
                padding: '7px 10px',
                fontWeight: 'bold',
                fontSize: '14px',
                color: 'black',
              }}
            >
              QResto.in
            </div>
          </div>
          <div className="qr-functions qr-buttons-container">
            <div>
              <button onClick={() => setShowMenuPopup(true)}>Show Menu Preview</button>
            </div>
            <div>
              <button onClick={downloadQRCode}>Download QR Code</button>
              <button onClick={printQRCode}>Print QR Code</button>
            </div>
            <div>
              <p id="design-mssg">Download this QR code and customize it using Canva.</p>
            </div>
          </div>
          {showMenuPopup && (
            <div className="modal-overlay" onClick={() => setShowMenuPopup(false)}>
              <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                <button onClick={() => setShowMenuPopup(false)} className="close-button">X</button>
                <MenuPage email={email} />
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default GenerateQr;
