import React from 'react';

const MONTH_OPTIONS = [1, 3, 6, 12];

const formatINR = (value) => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(value);
};

const PricingCard = ({
  plan,
  selectedMonths,
  onMonthChange,
  onPurchase,
  isProcessing
}) => {
  const totalPrice = plan.pricing[selectedMonths];

  return (
    <article className={`pricing-card ${plan.popular ? 'pricing-card-popular' : ''}`}>
      {plan.popular && <div className="popular-badge">Most Popular</div>}

      <header className="pricing-card-header">
        <h3>{plan.title}</h3>
        <p>{plan.subtitle}</p>
      </header>

      <div className="pricing-display">
        <div className="price-line">
          <span className="price-amount">{formatINR(totalPrice)}</span>
        </div>
        <p className="price-meta">Billed for selected duration ({selectedMonths} month{selectedMonths > 1 ? 's' : ''})</p>
        <p className="price-save-note">Save more with longer plans</p>
      </div>

      <div className="month-selector-wrap">
        <p className="selector-label">Choose duration</p>
        <div className="month-selector" role="tablist" aria-label={`${plan.title} duration selector`}>
          {MONTH_OPTIONS.map((months) => (
            <button
              key={`${plan.name}-${months}`}
              type="button"
              className={`month-chip ${selectedMonths === months ? 'month-chip-active' : ''}`}
              onClick={() => onMonthChange(plan.name, months)}
              aria-pressed={selectedMonths === months}
            >
              {months}M
            </button>
          ))}
        </div>
      </div>

      <ul className="feature-list">
        {plan.features.map((feature) => (
          <li key={`${plan.name}-${feature}`}>
            <span className="feature-check" aria-hidden="true">✓</span>
            <span>{feature}</span>
          </li>
        ))}
      </ul>

      <button
        type="button"
        className="purchase-btn"
        onClick={() => onPurchase(plan.name, selectedMonths, totalPrice)}
        disabled={isProcessing}
      >
        {isProcessing ? 'Processing...' : 'Purchase Plan'}
      </button>
    </article>
  );
};

export default PricingCard;
