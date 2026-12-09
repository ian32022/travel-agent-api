import React from 'react';

const EmptyState = ({ title = 'Data belum tersedia', description, actionText, onAction, icon }) => {
  return (
    <div className="text-center py-12 px-4 bg-white border border-slate-200/80 rounded-2xl shadow-soft my-6 max-w-lg mx-auto">
      <div className="w-16 h-16 bg-brand-blue-50 text-brand-blue-600 rounded-2xl mx-auto flex items-center justify-center mb-4">
        {icon || (
          <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.75" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
          </svg>
        )}
      </div>
      <h3 className="text-lg font-bold text-slate-800">{title}</h3>
      {description && <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">{description}</p>}
      {actionText && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-brand-blue-600 hover:bg-brand-blue-700 rounded-xl shadow-sm transition"
        >
          {actionText}
        </button>
      )}
    </div>
  );
};

export default EmptyState;
