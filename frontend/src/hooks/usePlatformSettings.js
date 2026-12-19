import { useEffect, useState } from 'react';
import api from '../api/axios';

let value;
let checked = 0;
let request;
async function read() {
  if (value && Date.now() - checked < 55000) return value;
  if (!request) {
    request = api.get('/platform-admin/public/config').then(response => {
      value = response.data.data;
      checked = Date.now();
      return value;
    }).finally(() => { request = null; });
  }
  return request;
}

export default function usePlatformSettings() {
  const [settings, setSettings] = useState(value);
  useEffect(() => {
    let live = true;
    const refresh = () => read().then(data => { if (live) setSettings(data); })
      .catch(() => { /* Registration policy remains enforced on the API. */ });
    refresh();
    const interval = setInterval(refresh, 60000);
    return () => { live = false; clearInterval(interval); };
  }, []);
  return settings;
}
