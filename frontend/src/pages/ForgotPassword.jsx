import { useState } from 'react';
import { FiKey, FiMail } from 'react-icons/fi';
import api, { extractApiError } from '../api/axios';
import { AuthLayout, AuthField, AuthError, AuthSubmit, BackToLogin } from '../components/auth/AuthLayout';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      await api.post('/auth/forgot-password', { email: email.trim() });
      setSent(true);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setBusy(false);
    }
  }

  if (sent) return (
    <AuthLayout icon={FiMail} title="Check your inbox" description={
      <span role="status">If an account exists for <strong>{email}</strong>, you’ll receive a reset link by email. The link expires in 30 minutes.</span>
    }>
      <button className="auth-secondary" type="button" onClick={() => setSent(false)}>Try another email</button>
      <BackToLogin />
    </AuthLayout>
  );

  return (
    <AuthLayout icon={FiKey} title="Forgot password?" description="Enter the email linked to your school account to request a password reset link.">
      <form className="auth-form" onSubmit={submit}>
        <AuthField icon={FiMail} label="Email address" type="email" autoComplete="email" name="email"
          placeholder="Enter your email" value={email} required readOnly={busy}
          onChange={event => { setEmail(event.target.value); setError(''); }} />
        <AuthError message={error} />
        <AuthSubmit busy={busy} pending="Sending link…">Send reset link</AuthSubmit>
      </form>
      <BackToLogin />
    </AuthLayout>
  );
}
