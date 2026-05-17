export function formatDate(value?: string | null) {
  if (!value) {
    return 'No date';
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return parsed.toLocaleDateString();
}

export function formatRelativePercent(value?: number) {
  if (value === undefined) {
    return '0%';
  }
  return `${Math.round(value * 100)}%`;
}

export function toFiniteNumber(value?: number | string | null) {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

export function formatQuantityValue(value?: number | string | null, allowsDecimal = true) {
  const numeric = toFiniteNumber(value);
  if (numeric === null) {
    return '0';
  }

  if (!allowsDecimal) {
    return String(Math.round(numeric));
  }
  if (Number.isInteger(numeric)) {
    return String(numeric);
  }
  return numeric.toFixed(3).replace(/\.?0+$/, '');
}

export function formatNumberInputValue(value?: number | string | null, allowsDecimal = true) {
  const formatted = formatQuantityValue(value, allowsDecimal);
  return formatted === '0' && (value === undefined || value === null || value === '') ? '' : formatted;
}
