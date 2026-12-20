import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FiUser, FiLock, FiMail, FiPhone, FiBookOpen, FiUsers } from 'react-icons/fi';
import { toast } from 'react-toastify';
import usePlatformSettings from '../hooks/usePlatformSettings';
import { useAuth } from '../context/AuthContext';
import { getHomeRouteForRole } from '../utils/roles';
import { AuthLayout, AuthField, AuthSubmit, AuthError, validatePassword, BackToLogin } from '../components/auth/AuthLayout';

export default function Register() {
  const [values, setValues] = useState({
    role: 'student', name: '', email: '', mobile: '', password: '', confirmPassword: ''
  });
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});
  const { register } = useAuth();
  const navigate = useNavigate();
  const settings = usePlatformSettings();

  function field(name) {
    return {
      name, value: values[name], error: errors[name], readOnly: busy,
      onChange: event => {
        setValues({ ...values, [name]: event.target.value });
        setErrors({ ...errors, [name]: '', form: '', ...(name === 'password' && { confirmPassword: '' }) });
      }
    };
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const { name, email, mobile, password, confirmPassword, role } = values;
    const next = validatePassword(password, confirmPassword);
    if (!name.trim()) next.name = 'Enter your full name.';
    if (!email.trim() || !event.currentTarget.elements.email.validity.valid) next.email = 'Enter a valid email address.';
    if (mobile.trim() && !/^[0-9]{10}$/.test(mobile.trim())) next.mobile = 'Enter a 10-digit mobile number.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      const { user } = await register({ name: name.trim(), email: email.trim(), mobile: mobile.trim(), role, password });
      toast.success('Account created.');
      navigate(getHomeRouteForRole(user.role), { replace: true });
    } catch (error) {
      setErrors({ ...error.fieldErrors, form: error.message });
    } finally {
      setBusy(false);
    }
  }

  if (settings?.allowSelfRegistration === false) return (
    <AuthLayout icon={FiLock} title="Public registration is closed" description="Contact your school administrator to request access.">
      {settings.supportEmail && <a className="auth-secondary" href={'mailto:' + settings.supportEmail}>{settings.supportEmail}</a>}
      <BackToLogin />
    </AuthLayout>
  );

  return (
    <AuthLayout title="Create an account" description="Choose how you’ll use the school portal.">
      <form className="auth-form auth-register" onSubmit={submit} noValidate>
        <div className="auth-roles" role="radiogroup" aria-label="Account type">
          {[['student', 'Student', FiBookOpen], ['parent', 'Parent', FiUsers]].map(([role, label, Icon]) => (
            <label key={role}>
              <input type="radio" name="role" value={role} checked={values.role === role}
                disabled={busy} onChange={field('role').onChange} />
              <span><Icon aria-hidden="true" />{label}</span>
            </label>
          ))}
        </div>
        <AuthField icon={FiUser} label="Full name" placeholder="Enter your name" autoComplete="name" required {...field('name')} />
        <AuthField icon={FiMail} type="email" label="Email" placeholder="Enter your email" autoComplete="email" required {...field('email')} />
        <AuthField icon={FiPhone} type="tel" label="Mobile (optional)" placeholder="10-digit mobile number" autoComplete="tel-national" {...field('mobile')} />
        <AuthField icon={FiLock} type="password" label="Password" placeholder="At least 6 characters" autoComplete="new-password" required {...field('password')} />
        <AuthField icon={FiLock} type="password" label="Confirm password" placeholder="Re-enter password" autoComplete="new-password" required {...field('confirmPassword')} />
        <AuthError message={errors.form} />
        <AuthSubmit busy={busy} pending="Creating account…">Create account</AuthSubmit>
      </form>
      <p className="auth-bottom">Already have an account? <Link to="/login">Sign in</Link></p>
    </AuthLayout>
  );
}
