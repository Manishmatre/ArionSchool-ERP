import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FiLock, FiCheck, FiClock } from 'react-icons/fi';
import api, { extractApiError } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { AuthLayout, AuthField, AuthSubmit, BackToLogin, AuthError, validatePassword } from '../components/auth/AuthLayout';

export default function ResetPassword() {
  const { token } = useParams();
  const { logout } = useAuth();
  const [values, setValues] = useState({ password: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('idle');

  function change({ target: { name, value } }) {
    setValues({ ...values, [name]: value });
    setErrors(name === 'password' ? {} : { password: errors.password });
  }

  async function submit(event) {
    event.preventDefault();
    if (status === 'busy') return;
    const next = validatePassword(values.password, values.confirmPassword);
    setErrors(next);
    if (Object.keys(next).length) return;
    setStatus('busy');
    try {
      await api.post('/auth/reset-password/' + encodeURIComponent(token), { password: values.password });
      // Require a fresh sign-in and discard any session invalidated by the reset.
      logout({ revoked: true });
      setValues({ password: '', confirmPassword: '' });
      setStatus('done');
    } catch (error) {
      const { status, message } = extractApiError(error);
      setStatus(status === 400 && /token|expired/i.test(message) ? 'expired' : 'idle');
      setErrors({ form: message });
    }
  }

  if (status === 'done') return (
    <AuthLayout icon={FiCheck} title="Password updated" description="You can now sign in with your new password.">
      <Link className="auth-submit" to="/login" replace>Sign in</Link>
    </AuthLayout>
  );
  if (!token || status === 'expired') return (
    <AuthLayout icon={FiClock} title="This link is no longer valid" description="The link may have expired or already been used. Request a new one to reset your password.">
      <Link className="auth-submit" to="/forgot-password" replace>Request a new link</Link>
      <BackToLogin />
    </AuthLayout>
  );

  return (
    <AuthLayout icon={FiLock} title="Reset password" description="Choose a new password with at least 6 characters.">
      <form className="auth-form" onSubmit={submit} noValidate>
        <AuthField type="password" icon={FiLock} name="password" label="New password" autoComplete="new-password"
          placeholder="Enter new password" value={values.password} error={errors.password} onChange={change} required />
        <AuthField type="password" icon={FiLock} name="confirmPassword" label="Confirm password" autoComplete="new-password"
          placeholder="Confirm new password" value={values.confirmPassword} error={errors.confirmPassword} onChange={change} required />
        <AuthError message={errors.form} />
        <AuthSubmit busy={status === 'busy'} pending="Updating password…">Update password</AuthSubmit>
      </form>
      <BackToLogin />
    </AuthLayout>
  );
}
