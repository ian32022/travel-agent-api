export const formatLocalDate = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const futureDate = (days = 14) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return formatLocalDate(date);
};

export const pastDate = (days = 1) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return formatLocalDate(date);
};

export const uniqueEmail = (prefix = 'pelanggan') =>
  `${prefix}.${Date.now()}.${Math.floor(Math.random() * 10000)}@example.test`;

export const rupiah = (value) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  })
    .format(value)
    .replace(/\s+/g, '');
