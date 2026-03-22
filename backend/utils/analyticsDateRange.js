/**
 * Analytics Date Range Utility
 * Generates [startDate, endDate] for supported filters.
 */

const SUPPORTED_ANALYTICS_FILTERS = new Set([
  'today',
  'yesterday',
  'last_week',
  'last_month',
  'last_year',
  'custom'
]);

const toMysqlDateTime = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');

  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
};

const startOfDay = (date) => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
};

const endOfDay = (date) => {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
};

const shiftDays = (date, days) => {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
};

const parseCustomDate = (value, end = false) => {
  if (!value || typeof value !== 'string') {
    return null;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  // YYYY-MM-DD input from HTML date picker
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return end
      ? endOfDay(new Date(`${trimmed}T00:00:00`))
      : startOfDay(new Date(`${trimmed}T00:00:00`));
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return end ? endOfDay(parsed) : startOfDay(parsed);
};

const getAnalyticsDateRange = ({ filter = 'today', from, to } = {}) => {
  const normalizedFilter = String(filter || 'today').toLowerCase();

  if (!SUPPORTED_ANALYTICS_FILTERS.has(normalizedFilter)) {
    throw new Error('INVALID_FILTER');
  }

  const now = new Date();
  let startDate;
  let endDate;

  switch (normalizedFilter) {
    case 'today':
      startDate = startOfDay(now);
      endDate = endOfDay(now);
      break;

    case 'yesterday': {
      const yesterday = shiftDays(now, -1);
      startDate = startOfDay(yesterday);
      endDate = endOfDay(yesterday);
      break;
    }

    case 'last_week':
      startDate = startOfDay(shiftDays(now, -6));
      endDate = endOfDay(now);
      break;

    case 'last_month':
      startDate = startOfDay(shiftDays(now, -29));
      endDate = endOfDay(now);
      break;

    case 'last_year':
      startDate = startOfDay(shiftDays(now, -364));
      endDate = endOfDay(now);
      break;

    case 'custom':
      startDate = parseCustomDate(from, false);
      endDate = parseCustomDate(to, true);

      if (!startDate || !endDate) {
        throw new Error('INVALID_CUSTOM_RANGE');
      }

      if (startDate > endDate) {
        throw new Error('INVALID_CUSTOM_RANGE_ORDER');
      }
      break;

    default:
      throw new Error('INVALID_FILTER');
  }

  return {
    filter: normalizedFilter,
    startDate: toMysqlDateTime(startDate),
    endDate: toMysqlDateTime(endDate)
  };
};

module.exports = {
  getAnalyticsDateRange,
  SUPPORTED_ANALYTICS_FILTERS
};
