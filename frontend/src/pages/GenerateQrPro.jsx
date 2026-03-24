import React, { useEffect, useState } from 'react';
import QRCode from 'react-qr-code';
import { useParams } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Username from '../components/Username';
import MenuPage from './MenuPage';
import '../css/generateQr.css';
import '../css/MenuPage.css';
import menuservice from '../services/menuservice';
import api from '../services/api';
import { Download, Printer, Palette, Table } from 'lucide-react';
import Swal from 'sweetalert2';
import 'sweetalert2/dist/sweetalert2.min.css';

const API_BASE_URL = import.meta.env.VITE_FRONTEND_URL;

const GenerateQrPro = () => {
  const { email } = useParams();
  const [showMenuPopup, setShowMenuPopup] = useState(false);
  const [themeId, setThemeId] = useState(2);
  const [tableCount, setTableCount] = useState('');
  const [isSavingTables, setIsSavingTables] = useState(false);
  const [tableStatus, setTableStatus] = useState({ type: '', message: '' });
  const [tables, setTables] = useState([]);
  const [loadingTables, setLoadingTables] = useState(false);
  const [downloadingAll, setDownloadingAll] = useState(false);
  const [restaurantId, setRestaurantId] = useState(null);

  useEffect(() => {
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
    
    const fetchRestaurantId = async () => {
      try {
        const token = localStorage.getItem('accessToken');
        if (token) {
          const response = await api.get('/api/profile');
          if (response.data && response.data.restaurant_id) {
            setRestaurantId(response.data.restaurant_id);
          }
        }
      } catch (error) {
        console.error('Failed to fetch restaurant ID:', error);
      }
    };

    fetchUserTheme();
    fetchRestaurantId();
  }, []);

  const fetchTables = async () => {
    try {
      setLoadingTables(true);
      const response = await api.get('/api/tables');
      const fetchedTables = response.data.tables || [];
      setTables(fetchedTables);
      // Update tableCount to show current number of tables
      setTableCount(fetchedTables.length.toString());
    } catch (error) {
      console.error('Failed to fetch tables:', error);
      setTableStatus({ type: 'error', message: 'Failed to fetch tables.' });
    } finally {
      setLoadingTables(false);
    }
  };

  useEffect(() => {
    fetchTables();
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

  const downloadTableQRCode = (table) => {
    const svgElement = document.getElementById(`qrCodeCanvas-${table.table_id}`);
    if (svgElement) {
      const serializer = new XMLSerializer();
      const svgString = serializer.serializeToString(svgElement);

      const img = new Image();
      const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);

      img.onload = () => {
        const canvasSize = 500;
        const padding = 15;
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

        canvas.toBlob((blob) => {
          if (blob) {
            const jpgUrl = URL.createObjectURL(blob);
            const downloadLink = document.createElement('a');
            downloadLink.href = jpgUrl;
            downloadLink.download = `table_${table.table_number}_qr.jpg`;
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

  const downloadAllQRCodes = async () => {
    setDownloadingAll(true);
    try {
      for (const table of tables) {
        await new Promise((resolve) => {
          const svgElement = document.getElementById(`qrCodeCanvas-${table.table_id}`);
          if (svgElement) {
            const serializer = new XMLSerializer();
            const svgString = serializer.serializeToString(svgElement);

            const img = new Image();
            const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
            const url = URL.createObjectURL(svgBlob);

            img.onload = () => {
              const canvasSize = 500;
              const padding = 15;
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

              canvas.toBlob((blob) => {
                if (blob) {
                  const jpgUrl = URL.createObjectURL(blob);
                  const downloadLink = document.createElement('a');
                  downloadLink.href = jpgUrl;
                  downloadLink.download = `table_${table.table_number}_qr.jpg`;
                  document.body.appendChild(downloadLink);
                  downloadLink.click();
                  document.body.removeChild(downloadLink);
                  URL.revokeObjectURL(jpgUrl);
                  setTimeout(resolve, 500);
                }
              }, 'image/jpeg', 1.0);

              URL.revokeObjectURL(url);
            };

            img.src = url;
          } else {
            resolve();
          }
        });
      }
      setTableStatus({ type: 'success', message: `Downloaded ${tables.length} QR codes successfully.` });
    } catch (error) {
      console.error('Error downloading QR codes:', error);
      setTableStatus({ type: 'error', message: 'Failed to download QR codes.' });
    } finally {
      setDownloadingAll(false);
    }
  };

  const handleCreateTables = async () => {
    const parsedCount = parseInt(tableCount, 10);
    const currentCount = Number(tables.length || 0);

    if (!Number.isInteger(parsedCount) || parsedCount <= 0 || parsedCount > 500) {
      setTableStatus({ type: 'error', message: 'Enter a valid number between 1 and 500.' });
      return;
    }

    if (parsedCount < currentCount) {
      const fromTable = parsedCount + 1;
      const toTable = currentCount;

      const result = await Swal.fire({
        icon: 'warning',
        title: 'Reduce tables?',
        html: `
          <div style="text-align:left; line-height:1.5;">
            <p>Reducing the number of tables will deactivate QR codes for tables <strong>${fromTable}–${toTable}</strong>.</p>
            <p>These tables will no longer be accessible.</p>
            <p><strong>Are you sure you want to continue?</strong></p>
          </div>
        `,
        showCancelButton: true,
        confirmButtonText: 'Yes, continue',
        cancelButtonText: 'No',
        confirmButtonColor: '#ff6b35',
        cancelButtonColor: '#6b7280'
      });

      if (!result.isConfirmed) {
        setTableCount(String(currentCount));
        return;
      }
    }

    try {
      setIsSavingTables(true);
      setTableStatus({ type: '', message: '' });
      await api.post('/api/tables/bulk-create', { tableCount: parsedCount });
      setTableStatus({ type: 'success', message: `Created ${parsedCount} tables successfully.` });
      setTableCount('');
      await fetchTables();
    } catch (error) {
      console.error('Failed to create tables:', error);
      setTableStatus({ type: 'error', message: 'Failed to create tables. Please try again.' });
    } finally {
      setIsSavingTables(false);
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
        <div className="generateqr-left">
          <div className="qr-display-section">
            <h2 className="qr-title">Table QR Codes ({tables.length})</h2>
            {loadingTables ? (
              <p style={{ textAlign: 'center', color: '#666', padding: '2rem' }}>Loading tables...</p>
            ) : tables.length === 0 ? (
              <p style={{ textAlign: 'center', color: '#999', padding: '2rem' }}>No tables created yet</p>
            ) : (
              <div className="tables-qr-list-left">
                {tables.map((table) => (
                  <div key={table.table_id} className="table-qr-item-left">
                    <div className="table-qr-code-left">
                      <QRCode 
                        id={`qrCodeCanvas-${table.table_id}`} 
                        value={`${API_BASE_URL}/menu/${restaurantId}?table=${table.table_code}`} 
                        size={150} 
                        level="H" 
                      />
                    </div>
                    <div className="table-qr-info-left">
                      <h4>Table {table.table_number}</h4>
                      <p className="table-code">{table.table_code}</p>
                    </div>
                    <button
                      onClick={() => downloadTableQRCode(table)}
                      className="action-button action-button-secondary action-button-small"
                    >
                      <Download className="button-icon" />
                      <span>Download</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="generateqr-right">
          <div className="controls-wrapper">
            <div className="generateqr-header">
              <h1>QR Code Manager</h1>
              <p className="generateqr-subtitle">Manage table-specific setup and QR tools</p>
            </div>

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

            <div className="control-section">
              <div className="section-header">
                <Table className="section-icon" />
                <h3>Tables Setup</h3>
              </div>
              <div className="actions-group">
                <input
                  type="number"
                  min="1"
                  max="500"
                  value={tableCount}
                  onChange={(event) => setTableCount(event.target.value)}
                  placeholder="Number of tables"
                  className="theme-select"
                />
                <button
                  onClick={handleCreateTables}
                  className="action-button action-button-primary"
                  disabled={isSavingTables}
                >
                  <span>{isSavingTables ? 'Saving...' : 'Save Tables'}</span>
                </button>
              </div>
              {tableStatus.message && (
                <p className={tableStatus.type === 'error' ? 'error-text' : 'success-text'}>
                  {tableStatus.message}
                </p>
              )}
            </div>

            <div className="control-section">
              <div className="section-header">
                <Download className="section-icon" />
                <h3>Download All</h3>
              </div>
              {tables.length > 0 && (
                <button
                  onClick={downloadAllQRCodes}
                  className="action-button action-button-primary"
                  disabled={downloadingAll}
                  style={{ width: '100%' }}
                >
                  <Download className="button-icon" />
                  <span>{downloadingAll ? 'Downloading...' : 'Download All QR Codes'}</span>
                </button>
              )}
            </div>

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
                  <li>Set how many tables your restaurant has</li>
                  <li>Download individual or all table QR codes</li>
                  <li>Place them on restaurant tables</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>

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

export default GenerateQrPro;

