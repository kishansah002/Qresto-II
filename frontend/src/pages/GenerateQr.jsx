import React, { useState } from 'react';
import QRCode from 'react-qr-code';
import { useParams } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Username from '../components/Username'
import MenuPage from './MenuPage';
import '../css/generateQr.css';
import '../css/menuPage.css';

const API_BASE_URL = 'http://localhost:3000';
console.log(API_BASE_URL);
const GenerateQr = () => {
  const { verificationToken } = useParams();
  const [showMenuPopup, setShowMenuPopup] = useState(false);

  const qrValue = `${API_BASE_URL}/menu/${verificationToken}`;

  const downloadQRCode = () => {
    const svg = document.getElementById('qrCodeCanvas');
    if (svg) {
      const serializer = new XMLSerializer();
      const svgString = serializer.serializeToString(svg);

      // Create an image from the SVG string
      const img = new Image();
      const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);

      img.onload = () => {
        // Create a square canvas with 1:1 aspect ratio, e.g., 800x800
        const canvasSize = 800;
        const canvas = document.createElement('canvas');
        canvas.width = canvasSize;
        canvas.height = canvasSize;
        const ctx = canvas.getContext('2d');

        // Fill background white
        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, canvasSize, canvasSize);

        // Calculate QR code size to cover 90% of the canvas
        const qrSize = canvasSize * 0.9;
        const x = (canvasSize - qrSize) / 2;
        const y = (canvasSize - qrSize) / 2;

        // Draw the QR code image on the canvas centered
        ctx.drawImage(img, x, y, qrSize, qrSize);

        // Convert canvas to JPEG blob and trigger download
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
      const printWindow = window.open('', '_blank');
      if (printWindow) {
        printWindow.document.write('<html><head><title>Print QR Code</title><style>');
        printWindow.document.write('html, body { height: 100%; margin: 0; }');
        printWindow.document.write('body { display: flex; justify-content: center; align-items: center; }');
        printWindow.document.write('</style></head><body>');
        printWindow.document.write(svg.outerHTML);
        printWindow.document.write('</body></html>');
        printWindow.document.close();
        printWindow.focus();
        printWindow.print();
        printWindow.close();
      }
    }
  };

  if (!verificationToken) {
  return (
    <section id="generate-qr-section" className="generate-qr-container">
      <Navbar />
      <Username />
      <div className="generateqr-container">
          <div className="generateqr-header">
            <h1>Generate Your QR Code</h1>
          </div>
          <div className="generateqr-content" style={{ textAlign: 'center' }}>
            <p>Verification token not found in URL.</p>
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
        <div className="generateqr-content" style={{ textAlign: 'center'}}>
          <QRCode
            id="qrCodeCanvas"
            value={qrValue}
            size={256}
            level="H"
          />
          <div className='qr-functions qr-buttons-container'>
            <div>
              <button onClick={() => setShowMenuPopup(true)}>Show Menu Preview</button>
            </div>
            <div>
              <button onClick={downloadQRCode}>Download QR Code</button>
              <button onClick={printQRCode}>Print QR Code</button>
            </div>
            <div>
              <p id='design-mssg'>Download this QR code and customize it using Canva.</p>
            </div>
          </div>
          {showMenuPopup && (
            <div className="modal-overlay" onClick={() => setShowMenuPopup(false)}>
              <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                <button onClick={() => setShowMenuPopup(false)} style={{
                  position: 'absolute',
                  top: '10px',
                  right: '10px',
                  fontSize: '16px',
                  fontWeight: 'bold',
                  border: 'none',
                  background: 'none',
                  cursor: 'pointer',
                }}>X</button>

                {/* Directly render the MenuPage with the verification token */} 
                <MenuPage verificationToken={verificationToken} />
              </div>
            </div>
          )}


        </div>
      </div>
    </section>
  );
};

export default GenerateQr;
