import { Link } from 'react-router-dom';
import { FiAlertCircle, FiArrowLeft, FiArrowRight, FiLoader } from 'react-icons/fi';
import { useBranding } from '../../context/BrandingContext';
import { ARION_DEFAULT_BRANDING } from '../../config/branding';
import { APP_NAME, APP_VERSION } from '../../config/version';
import campus from '../../assets/school-morning.webp';
import PasswordInput from '../PasswordInput';
import './AuthLayout.css';

export function signInCopy(login = {}) {
  const defaults = ARION_DEFAULT_BRANDING.login;
  return {
    title: login.welcomeTitle && login.welcomeTitle !== defaults.welcomeTitle
      ? login.welcomeTitle : 'Welcome back',
    description: login.welcomeSubtitle && login.welcomeSubtitle !== defaults.welcomeSubtitle
      ? login.welcomeSubtitle : 'Sign in to your school portal.'
  };
}

export function AuthLayout({ title, description, children, icon: Icon }) {
  const { branding, schoolName, logoUrl, showPlatformAttribution } = useBranding();
  const loginLogo = branding.visual?.loginLogoUrl;
  const logo = loginLogo && loginLogo !== ARION_DEFAULT_BRANDING.visual.loginLogoUrl ? loginLogo : logoUrl;
  const attribution = showPlatformAttribution && (schoolName === APP_NAME ? 'by ArionexTech' : APP_NAME + ' by ArionexTech');

  return (
    <div className="auth-page">
      <header className="auth-top">
        <Link className="auth-brand" to="/">
          <img src={logo} alt="" />
          <span>{schoolName}{attribution && <small>{attribution}</small>}</span>
        </Link>
        <Link className="auth-home" to="/"><FiArrowLeft aria-hidden="true" /><span>Home</span></Link>
      </header>
      <main className="auth-panel">
        <div className="auth-art">
          <img src={branding.login?.bannerImageUrl || campus} alt="" />
          {!branding.login?.bannerImageUrl && <p>Your school,<br /><span>all in one place.</span></p>}
        </div>
        <div className="auth-content">
          <div className="auth-body">
            {Icon && <span className="auth-icon"><Icon aria-hidden="true" /></span>}
            <h1>{title}</h1>
            <p className="auth-description">{description}</p>
            {children}
          </div>
        </div>
      </main>
      <footer className="auth-footer">
        <span>© {new Date().getFullYear()} {schoolName}</span>
        <span>v{APP_VERSION}</span>
      </footer>
    </div>
  );
}

export function AuthField({ name, icon: Icon, label, error, action, type = 'text', ...props }) {
  const Input = type === 'password' ? PasswordInput : 'input';
  return (
    <div className="auth-field">
      <div className="auth-label">
        <label htmlFor={name}>{label}</label>
        {action}
      </div>
      <div className="auth-input">
        <Icon aria-hidden="true" />
        <Input {...(type === 'password' ? {} : { type })} id={name} name={name}
          aria-invalid={!!error} aria-describedby={error ? name + '-error' : undefined} {...props} />
      </div>
      {error && <p className="auth-invalid" id={name + '-error'} role="alert">{error}</p>}
    </div>
  );
}

export function AuthError({ message }) {
  return message ? <div className="auth-error" role="alert"><FiAlertCircle aria-hidden="true" />{message}</div> : null;
}

export function AuthSubmit({ children, busy, pending, disabled = false }) {
  return <button type="submit" className="auth-submit" disabled={busy || disabled} aria-busy={busy}>
    {busy ? <><FiLoader className="animate-spin" aria-hidden="true" />{pending}</>
      : <>{children}<FiArrowRight aria-hidden="true" /></>}
  </button>;
}

export function BackToLogin() {
  return <p className="auth-bottom"><Link to="/login"><FiArrowLeft aria-hidden="true" />Back to sign in</Link></p>;
}

export function validatePassword(password, confirmation) {
  const errors = {};
  if (password.trim().length < 6) errors.password = 'Use at least 6 characters.';
  else if (new TextEncoder().encode(password).length > 72) errors.password = 'This password is too long. Use up to 72 bytes.';
  if (!confirmation) errors.confirmPassword = 'Confirm your new password.';
  else if (password !== confirmation) errors.confirmPassword = 'Passwords do not match.';
  return errors;
}
