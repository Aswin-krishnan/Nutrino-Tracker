/**
 * Returns a standardized YYYY-MM-DD date string based on the local time of the device.
 * Using getFullYear/getMonth/getDate is safer than shifting UTC timestamps.
 */
export const getLocalDateString = (date: Date = new Date()): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};
