import { useCallback, useEffect, useRef, useState } from 'react';

const useToast = (duration = 4000) => {
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });
  const timerRef = useRef(null);

  const hideToast = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setToast((prev) => ({ ...prev, show: false }));
  }, []);

  const showToast = useCallback(
    (message, type = 'success') => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }

      setToast({ show: true, message, type });
      timerRef.current = setTimeout(() => {
        setToast((prev) => ({ ...prev, show: false }));
        timerRef.current = null;
      }, duration);
    },
    [duration]
  );

  useEffect(
    () => () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    },
    []
  );

  return { toast, showToast, hideToast };
};

export default useToast;
