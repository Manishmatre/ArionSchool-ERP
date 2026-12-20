import { useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { FiLock, FiMail } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { useAuth } from '../context/AuthContext';
import { useBranding } from '../context/BrandingContext';
import usePlatformSettings from '../hooks/usePlatformSettings';
import { getHomeRouteForRole } from '../utils/roles';
import { AuthLayout, AuthField, AuthSubmit, AuthError, signInCopy } from '../components/auth/AuthLayout';
import GoogleSignIn from '../components/auth/GoogleSignIn';

export default function Login() {
  const { user, login, googleLogin, logout } = useAuth();
  const { branding } = useBranding();
  const settings = usePlatformSettings();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState('');
  const [errors, setErrors] = useState({});
  const submitting = useRef(false);
  const home = getHomeRouteForRole(user?.role);
  if (home) return <Navigate to={home} replace />;

  async function signIn(method, credential) {
    if (submitting.current) return;
    const next = {};
    if (method === 'password') {
      if (!identifier.trim()) next.identifier = 'Enter your email or mobile number.';
      if (!password.trim()) next.password = 'Enter your password.';
    } else if (!credential) {
      next.form = 'Google could not confirm your account. Please try again.';
    }
    setErrors(next);
    if (Object.keys(next).length) return;

    submitting.current = true;
    setPending(method);
    try {
      const data = method === 'google' ? await googleLogin(credential) : await login(identifier.trim(), password);
      if (!getHomeRouteForRole(data.user?.role)) {
        logout();
        throw new Error('This account has no school workspace. Contact your administrator.');
      }
      toast.success('Signed in successfully.');
    } catch (error) {
      setErrors({ ...error.fieldErrors, form: error.message });
    } finally {
      submitting.current = false;
      setPending('');
    }
  }

  return (
    <AuthLayout {...signInCopy(branding.login)}>
      <GoogleSignIn disabled={!!pending} verifying={pending === 'google'} onCredential={value => signIn('google', value)} />
      <div className="auth-divider">or</div>
      <form className="auth-form" noValidate onSubmit={event => {
        event.preventDefault();
        signIn('password');
      }}>
        <AuthField label="Email or mobile" icon={FiMail} name="identifier" autoComplete="username"
          autoCapitalize="none" spellCheck={false} placeholder="Enter email or mobile"
          value={identifier} required error={errors.identifier} onChange={event => {
            setIdentifier(event.target.value);
            setErrors({ password: errors.password });
          }} />
        <AuthField label="Password" icon={FiLock} name="password" type="password" autoComplete="current-password"
          placeholder="Enter password" value={password} required error={errors.password}
          action={<Link to="/forgot-password">Forgot password?</Link>} onChange={event => {
            setPassword(event.target.value);
            setErrors({ identifier: errors.identifier });
          }} />
        <AuthError message={errors.form} />
        <AuthSubmit busy={pending === 'password'} disabled={!!pending} pending="Signing in…">Sign in</AuthSubmit>
      </form>
      <p className="auth-bottom">
        {settings?.allowSelfRegistration
          ? <>New here? <Link to="/register">Create an account</Link></>
          : 'Need access? Contact your school administrator.'}
      </p>
    </AuthLayout>
  );
}
