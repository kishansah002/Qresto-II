import React from 'react';

const TopItemsList = ({ items }) => {
  return (
    <div className="analytics-top-items-block">
      <h4>Top 5 Selling Items</h4>

      {(!items || items.length === 0) ? (
        <p className="analytics-empty-text">No top-selling items in this date range.</p>
      ) : (
        <ul className="analytics-top-items-list">
          {items.map((item, index) => (
            <li key={item.itemId || `${item.itemName}-${index}`}>
              <span className="analytics-item-rank">#{index + 1}</span>
              <span className="analytics-item-name">{item.itemName || `Item #${item.itemId}`}</span>
              <span className="analytics-item-qty">{item.totalQuantity}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default TopItemsList;
