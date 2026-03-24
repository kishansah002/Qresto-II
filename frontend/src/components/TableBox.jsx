/**
 * TableBox Component - Modern Design
 * Represents a single table in the dashboard grid
 * 
 * Color mapping:
 * - white: available
 * - red: pending (decide later)
 * - blue: accepted
 * - yellow: preparing
 * - green: ready/served
 */

import React from 'react';
import './TableBox.css';

const TableBox = ({ table, onClick }) => {
  console.log(`🎨 Rendering TableBox ${table.tableNumber}: color=${table.color}, status=${table.orderStatus}`);
  
  const getStatusConfig = () => {
    const statusMap = {
      white: {
        label: 'Available',
        icon: '✓',
        gradient: false
      },
      orange: {
        label: 'Viewing Menu',
        icon: '👀',
        gradient: true
      },
      red: {
        label: 'New Order',
        icon: '🔔',
        gradient: true
      },
      blue: {
        label: 'Sent To Kitchen',
        icon: '🧑‍🍳',
        gradient: true
      },
      yellow: {
        label: 'Preparing',
        icon: '🍳',
        gradient: true
      },
      green: {
        label: 'Ready',
        icon: '✨',
        gradient: true
      }
    };
    return statusMap[table.color] || statusMap.white;
  };

  const statusConfig = getStatusConfig();

  return (
    <div
      className={`table-box color-${table.color}`}
      onClick={onClick}
    >
      {/* Status Badge */}
      {table.color !== 'white' && (
        <div className="table-badge">
          <span className="badge-icon">{statusConfig.icon}</span>
        </div>
      )}

      {/* Active Indicator Pulse */}
      {table.color === 'orange' && (
        <div className="table-active-pulse"></div>
      )}

      {/* Table Number - Main Focus */}
      <div className="table-number-wrapper">
        <div className="table-label">Table</div>
        <div className="table-number">{table.tableNumber}</div>
      </div>

      {/* Status Label */}
      <div className="table-status">
        {statusConfig.label}
      </div>

      {/* Order Info */}
      {/* {table.color !== 'white' && table.itemCount > 0 && (
        <div className="table-info">
          <div className="info-row">
            <span className="info-icon">📦</span>
            <span className="item-count">{table.itemCount} {table.itemCount === 1 ? 'item' : 'items'}</span>
          </div>
          <div className="info-row info-total">
            <span className="info-icon">💰</span>
            <span className="item-total">₹{Math.floor(table.orderTotal)}</span>
          </div>
        </div>
      )} */}

      {/* Decorative Corner Element */}
      {table.color !== 'white' && (
        <div className="table-corner-decoration"></div>
      )}
    </div>
  );
};

export default TableBox;
