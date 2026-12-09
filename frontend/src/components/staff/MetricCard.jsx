import React from 'react';
import { Link } from 'react-router-dom';
import StaffIcon from './StaffIcon';

const ACCENTS = {
  blue: {
    icon: 'bg-brand-blue-50 text-brand-blue-700',
    ring: 'group-hover:border-brand-blue-500',
  },
  amber: {
    icon: 'bg-amber-50 text-amber-700',
    ring: 'group-hover:border-amber-200',
  },
  emerald: {
    icon: 'bg-emerald-50 text-emerald-700',
    ring: 'group-hover:border-emerald-200',
  },
  purple: {
    icon: 'bg-brand-purple-50 text-brand-purple-700',
    ring: 'group-hover:border-brand-purple-500',
  },
};

const MetricCard = ({ label, value, hint, icon = 'dashboard', accent = 'blue', to }) => {
  const tone = ACCENTS[accent] || ACCENTS.blue;

  const content = (
    <div
      className={`group h-full bg-white rounded-3xl border border-slate-200/80 p-5 shadow-soft transition-all ${
        to ? `hover:shadow-soft-hover ${tone.ring}` : ''
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-bold text-slate-500 uppercase tracking-wider leading-relaxed">
            {label}
          </p>
          <p className="mt-2 text-3xl font-black text-slate-900 tracking-tight break-words">
            {value}
          </p>
          {hint && <p className="mt-2 text-xs text-slate-500 leading-relaxed">{hint}</p>}
        </div>
        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 ${tone.icon}`}>
          <StaffIcon name={icon} className="w-6 h-6" />
        </div>
      </div>
    </div>
  );

  if (to) {
    return (
      <Link to={to} className="block h-full">
        {content}
      </Link>
    );
  }

  return content;
};

export default MetricCard;
