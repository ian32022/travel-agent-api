import React from 'react';

const Toast = ({ show, message, type = 'success', onClose }) => {
  if (!show) return null;

  const bgType = type === 'success'
    ? 'bg-emerald-600 text-white'
    : 'bg-rose-600 text-white';

  return (
    <div className="fixed bottom-5 right-5 z-50 flex items-center gap-3 px-4 py-3 rounded-2xl shadow-xl transition-all duration-300 animate-bounce">
      <div className={`${bgType} px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 shadow-lg`}>
        {type === 'success' ? (
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
          </svg>
        ) : (
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        )}
        <span>{message}</span>
        {onClose && (
          <button type="button" onClick={onClose} className="ml-2 hover:opacity-80">
            &times;
          </button>
        )}
      </div>
    </div>
  );
};

export default Toast;
