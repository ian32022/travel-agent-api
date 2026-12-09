import React from 'react';
import { mapStatusPembayaran, mapStatusBooking } from '../../utils/formatters';

export const PaymentBadge = ({ status }) => {
  const { label, color, dot } = mapStatusPembayaran(status);
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${color}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${dot}`}></span>
      {label}
    </span>
  );
};

export const BookingBadge = ({ status }) => {
  const { label, color, dot } = mapStatusBooking(status);
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${color}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${dot}`}></span>
      {label}
    </span>
  );
};
