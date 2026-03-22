import React from 'react';

const FILTER_OPTIONS = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'last_week', label: 'Last Week' },
  { value: 'last_month', label: 'Last Month' },
  { value: 'last_year', label: 'Last Year' },
  { value: 'custom', label: 'Custom' }
];

const AnalyticsFilterBar = ({ filter, from, to, onFilterChange, onFromChange, onToChange }) => {
  return (
    <div className="analytics-filter-bar">
      <div className="analytics-filter-group">
        <label htmlFor="analytics-filter">Date Range</label>
        <select
          id="analytics-filter"
          value={filter}
          onChange={(event) => onFilterChange(event.target.value)}
        >
          {FILTER_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      {filter === 'custom' && (
        <>
          <div className="analytics-filter-group">
            <label htmlFor="analytics-from">From</label>
            <input
              id="analytics-from"
              type="date"
              value={from}
              onChange={(event) => onFromChange(event.target.value)}
            />
          </div>

          <div className="analytics-filter-group">
            <label htmlFor="analytics-to">To</label>
            <input
              id="analytics-to"
              type="date"
              value={to}
              onChange={(event) => onToChange(event.target.value)}
            />
          </div>
        </>
      )}
    </div>
  );
};

export default AnalyticsFilterBar;
