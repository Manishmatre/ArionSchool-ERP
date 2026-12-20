import { useEffect, useRef, useState } from 'react';
import { FcGoogle } from 'react-icons/fc';
import { FiLoader } from 'react-icons/fi';

const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() ||
  '207858797235-1i5rnv0kehqaf34a3cj04el6r4i5rvng.apps.googleusercontent.com';

let sdkPromise;
let receiveCredential;

// The Google SDK keeps one callback per page. Only the mounted login form handles it.
function loadGoogle() {
  if (!sdkPromise) {
    sdkPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      const fail = () => {
        clearTimeout(timeout);
        script.remove();
        reject(new Error('Google sign-in unavailable'));
      };
      const timeout = window.setTimeout(fail, 10000);
      function initialize() {
        clearTimeout(timeout);
        try {
          const sdk = window.google.accounts.id;
          sdk.initialize({ client_id: clientId, auto_select: false,
            callback: response => receiveCredential?.(response?.credential) });
          resolve(sdk);
        } catch {
          fail();
        }
      }
      if (window.google?.accounts?.id) return initialize();
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.onload = initialize;
      script.onerror = fail;
      document.head.appendChild(script);
    }).catch(error => {
      sdkPromise = null;
      throw error;
    });
  }
  return sdkPromise;
}

export default function GoogleSignIn({ onCredential, disabled, verifying }) {
  const host = useRef(null);
  const [status, setStatus] = useState('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    receiveCredential = disabled ? undefined : onCredential;
    return () => { receiveCredential = undefined; };
  }, [disabled, onCredential]);

  useEffect(() => {
    const node = host.current;
    let active = true;
    let observer;
    let width = 0;
    setStatus('loading');
    loadGoogle().then(sdk => {
      if (!active) return;
      const render = () => {
        const next = Math.min(node.clientWidth, 400);
        if (!next || width === next) return;
        width = next;
        node.replaceChildren();
        try {
          sdk.renderButton(node, {
            type: 'standard', theme: 'outline', size: 'large', shape: 'rectangular',
            text: 'continue_with', logo_alignment: 'center', width
          });
          setStatus(node.childElementCount ? 'ready' : 'failed');
        } catch {
          setStatus('failed');
        }
      };
      render();
      observer = new ResizeObserver(render);
      observer.observe(node);
    }).catch(() => { if (active) setStatus('failed'); });
    return () => {
      active = false;
      observer?.disconnect();
      node.replaceChildren();
    };
  }, [attempt]);

  return <div className="auth-google">
    <div ref={host} id="googleSignInBtn" className={status !== 'ready' || verifying ? 'auth-google-hidden' : ''}
      inert={disabled || status !== 'ready' ? '' : undefined} />
    {verifying || status === 'loading' ? (
      <span role="status"><FiLoader className="animate-spin" />{verifying ? 'Signing in with Google…' : 'Loading Google sign-in…'}</span>
    ) : status === 'failed' && (
      <button type="button" disabled={disabled} onClick={() => setAttempt(value => value + 1)}>
        <FcGoogle aria-hidden="true" />Retry Google sign-in
      </button>
    )}
  </div>;
}
