/**
 * TableBox Component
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
  
  const getStatusLabel = () => {
    const statusMap = {
      white: 'Available',
      red: 'Pending',
      blue: 'Accepted',
      yellow: 'Preparing',
      green: 'Ready'
    };
    return statusMap[table.color] || 'Unknown';
  };

  return (
    <div
      className={`table-box color-${table.color}`}
      onClick={onClick}
    >
      <div className="table-number">
        {table.tableNumber}
      </div>

      {table.orderStatus && table.color !== 'white' && (
        <div className="table-status">
          {getStatusLabel()}
        </div>
      )}

      {table.color !== 'white' && table.itemCount > 0 && (
        <div className="table-info">
          <span className="item-count">{table.itemCount} items</span>
          <span className="item-total">₹{Math.floor(table.orderTotal)}</span>
        </div>
      )}
    </div>
  );
};

export default TableBox;
