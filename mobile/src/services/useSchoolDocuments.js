import { useCallback, useEffect, useState } from 'react';
import api from '../config/api';

export default function useSchoolDocuments(type, pupil) {
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const endpoint = '/' + type + '/my' + (pupil ? '?student=' + encodeURIComponent(pupil) : '');
  useEffect(() => {
    const controller = new AbortController();
    api.get(endpoint, { signal: controller.signal }).then(({ data }) => {
      if (controller.signal.aborted) return;
      if (!data?.success) throw new Error('Unable to load records');
      setResult({ endpoint, attempt, data: data.data });
    }).catch(error => {
      if (controller.signal.aborted) return;
      const missing = error.response?.status === 404;
      setResult({ endpoint, attempt, error: missing ? 'No document available for this student.' :
        'Unable to load records. Check your connection and try again.' });
    });
    return () => controller.abort();
  }, [endpoint, attempt]);
  const retry = useCallback(() => setAttempt(i => i + 1), []);
  const current = result?.endpoint === endpoint ? result : null;
  return {
    data: current?.data, error: current?.error, retry,
    loading: !current, refreshing: !!current && attempt !== current.attempt
  };
}
