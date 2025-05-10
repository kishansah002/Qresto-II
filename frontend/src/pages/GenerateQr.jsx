import React, { useState } from 'react';
import QRCode from 'react-qr-code';
import { useParams } from 'react-router-dom';
import Navbar from '../components/Navbar';
import MenuPage from './MenuPage';
import '../css/generateQr.css';
import '../css/menuPage.css';

const API_BASE_URL = "http://localhost:3000";

const GenerateQr = () => {
  const { verificationToken } = useParams();
  const [showMenuPopup, setShowMenuPopup] = useState(false);

  const qrValue = `${API_BASE_URL}/menu/${verificationToken}`;

  const downloadQRCode = () => {
    const svg = document.getElementById('qrCodeCanvas');
    if (svg) {
      const serializer = new XMLSerializer();
      const svgString = serializer.serializeToString(svg);
      const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const downloadLink = document.createElement('a');
      downloadLink.href = url;
      downloadLink.download = 'menu_qr_code.svg';
      document.body.appendChild(downloadLink);
      downloadLink.click();
      document.body.removeChild(downloadLink);
      URL.revokeObjectURL(url);
    }
  };

  const printQRCode = () => {
    const svg = document.getElementById('qrCodeCanvas');
    if (svg) {
      const printWindow = window.open('', '_blank');
      if (printWindow) {
        printWindow.document.write('<html><head><title>Print QR Code</title></head><body>');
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
      <section id="generate-qr-section">
        <Navbar />
        <div className="profile-container">
          <div className="profile-header">
            <h1>Generate Your QR Code</h1>
          </div>
          <div className="profile-content" style={{ textAlign: 'center' }}>
            <p>Verification token not found in URL.</p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id="generate-qr-section">
      <Navbar />
      <div className="profile-container">
        <div className="profile-header">
          <h1>Generate Your QR Code</h1>
        </div>
        <div className="profile-content" style={{ textAlign: 'center' }}>
          <QRCode
            id="qrCodeCanvas"
            value={qrValue}
            size={256}
            level="H"
          />
          <div style={{ marginTop: '30px' }}>
            <button onClick={() => setShowMenuPopup(true)}>Show Menu Preview</button>
          </div>
          <div style={{ marginTop: '20px' }}>
            <button onClick={downloadQRCode} style={{ marginRight: '10px' }}>Download QR Code</button>
            <button onClick={printQRCode}>Print QR Code</button>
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
