// Currency formatting utilities with full Hebrew Shekel (₪ / ILS) support

export function getCurrencySymbol(currency?: string): string {
  if (!currency) return '$';
  const c = currency.toUpperCase().trim();
  switch (c) {
    case 'ILS':
    case 'NIS':
    case 'SHEKEL':
    case '₪':
      return '₪';
    case 'EUR':
    case '€':
      return '€';
    case 'GBP':
    case '£':
      return '£';
    case 'JPY':
    case '¥':
      return '¥';
    case 'CAD':
      return 'CA$';
    case 'AUD':
      return 'A$';
    case 'USD':
    case '$':
    default:
      return '$';
  }
}

export function formatCurrency(amount: number, currency = 'USD'): string {
  const symbol = getCurrencySymbol(currency);
  const formattedNumber = Math.abs(amount).toFixed(2);
  const sign = amount < 0 ? '-' : '';

  if (currency.toUpperCase() === 'ILS' || currency.toUpperCase() === 'NIS' || symbol === '₪') {
    return `${sign}₪${formattedNumber}`;
  }
  return `${sign}${symbol}${formattedNumber}`;
}

export function isHebrewText(text?: string): boolean {
  if (!text) return false;
  return /[\u0590-\u05FF]/.test(text);
}
