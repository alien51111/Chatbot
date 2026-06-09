export type FreeTextValidationType = 'none' | 'number' | 'date' | 'phone';

export function isValidFreeTextAnswer(
  text: string,
  validationType: string | undefined,
): boolean {
  const value = text.trim();
  const type = (validationType ?? 'none') as FreeTextValidationType;
  if (type === 'none') return true;
  if (!value) return false;

  switch (type) {
    case 'number':
      return isValidNumber(value);
    case 'date':
      return isValidDate(value);
    case 'phone':
      return isValidPhone(value);
    default:
      return true;
  }
}

export function freeTextValidationMessage(validationType: string): string {
  switch (validationType) {
    case 'number':
      return 'Please enter a valid number.';
    case 'date':
      return 'Please enter a valid date (e.g. YYYY-MM-DD or DD/MM/YYYY).';
    case 'phone':
      return 'Please enter a valid phone number.';
    default:
      return 'Please check your answer and try again.';
  }
}

function isValidNumber(value: string): boolean {
  const normalized = value.replace(/,/g, '');
  return /^-?\d+(?:\.\d+)?$/.test(normalized);
}

function isValidDate(value: string): boolean {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const d = new Date(`${value}T00:00:00`);
    return !Number.isNaN(d.getTime());
  }

  const dmy = value.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const year = Number(dmy[3]);
    const d = new Date(year, month - 1, day);
    return d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day;
  }

  return false;
}

function isValidPhone(value: string): boolean {
  const digits = value.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
}
