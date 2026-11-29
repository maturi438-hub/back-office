import React, { useState } from 'react';
import { AlertTriangle, ArrowLeft, CheckCircle2, Eye, EyeOff, Layers, Loader2, Shield } from 'lucide-react';
import { AppRoute } from '../types';
import { GoogleSignInButton } from './GoogleSignInButton';

interface LoginPageProps {
  onNavigate: (route: AppRoute) => void;
  onSignIn: (email: string, password: string) => Promise<void>;
  onCreateAccount: (data: { name: string; organization: string; email: string; password: string }) => Promise<void>;
  onDemoSignIn: () => Promise<void>;
  onGoogleSignIn: () => Promise<void>;
  isGoogleSigningIn: boolean;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  onNavigate,
  onSignIn,
  onCreateAccount,
  onDemoSignIn,
  onGoogleSignIn,
  isGoogleSigningIn,
}) => {
  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [showPassword, setShowPassword] = useState(false);
  const [forgotNotice, setForgotNotice] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [signInEmail, setSignInEmail] = useState('');
  const [signInPassword, setSignInPassword] = useState('');

  const [regName, setRegName] = useState('');
  const [regOrg, setRegOrg] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await onSignIn(signInEmail, signInPassword);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await onCreateAccount({
        name: regName.trim() || 'Workspace Admin',
        organization: regOrg.trim() || 'Operations Workspace',
        email: regEmail.trim(),
        password: regPassword,
      });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to create workspace account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoAction = async () => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await onDemoSignIn();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to launch demo workspace.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-surface text-on-surface p-4 md:p-6">
      {/* Minimal Top Bar */}
      <header className="max-w-7xl w-full mx-auto flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('landing')}
          className="flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded cursor-pointer"
        >
          <div className="w-8 h-8 rounded bg-primary flex items-center justify-center text-on-primary">
            <Layers className="w-4 h-4" aria-hidden="true" />
          </div>
          <span className="text-[16px] font-semibold tracking-tight text-on-surface">BackOffice AI</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('landing')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Home</span>
        </button>
      </header>

      {/* Centered Auth Card */}
      <main className="flex-1 flex items-center justify-center py-8">
        <section className="w-full max-w-md bg-surface-container border border-outline-variant rounded-lg p-6 md:p-8 shadow-2xl flex flex-col gap-6">
          <header className="flex flex-col gap-1.5 text-center">
            <h1 className="text-2xl font-semibold tracking-tight text-on-surface">
              {mode === 'signin' ? 'Sign in to BackOffice AI' : 'Create your BackOffice AI workspace'}
            </h1>
            <p className="text-sm text-on-surface-variant">
              Access your invoice processing, reconciliation, and exception review workspace.
            </p>
          </header>

          {/* Auth Mode Tabs */}
          <div role="tablist" aria-label="Authentication mode" className="grid grid-cols-2 p-1 rounded bg-surface-container-low border border-outline-variant">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signin'}
              onClick={() => {
                setMode('signin');
                setForgotNotice(false);
                setErrorMsg(null);
              }}
              className={`py-2 rounded-sm text-xs font-medium transition-colors cursor-pointer ${
                mode === 'signin'
                  ? 'bg-surface-container-high text-on-surface'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => {
                setMode('register');
                setForgotNotice(false);
                setErrorMsg(null);
              }}
              className={`py-2 rounded-sm text-xs font-medium transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'bg-surface-container-high text-on-surface'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Create Account
            </button>
          </div>

          {errorMsg && (
            <div role="alert" className="rounded bg-error-container/70 border border-error/40 px-3 py-2.5 flex items-start gap-2 text-xs text-on-error-container">
              <AlertTriangle className="w-4 h-4 text-error shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {mode === 'signin' ? (
            <form onSubmit={handleSignInSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="signin-email" className="text-xs font-medium text-on-surface">
                  Work Email
                </label>
                <input
                  id="signin-email"
                  type="email"
                  required
                  value={signInEmail}
                  onChange={(e) => setSignInEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="w-full rounded bg-surface-container-low border border-outline-variant px-3 py-2.5 text-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="signin-password" className="text-xs font-medium text-on-surface">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setForgotNotice(true)}
                    className="text-xs font-medium text-on-primary-container hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="signin-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={signInPassword}
                    onChange={(e) => setSignInPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded bg-surface-container-low border border-outline-variant px-3 py-2.5 pr-10 text-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 px-3 flex items-center text-on-surface-variant hover:text-on-surface cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {forgotNotice && (
                <div className="rounded bg-secondary-container/60 border border-secondary/30 px-3 py-2 flex items-center gap-2 text-xs text-on-secondary-container">
                  <CheckCircle2 className="w-4 h-4 text-secondary shrink-0" />
                  <span>Contact your workspace Admin or register a new workspace credential.</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-primary text-on-primary hover:bg-primary/90 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors text-sm font-medium mt-1 cursor-pointer"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Sign In to Workspace</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="reg-name" className="text-xs font-medium text-on-surface">
                  Full Name
                </label>
                <input
                  id="reg-name"
                  type="text"
                  required
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="Elena Chen"
                  className="w-full rounded bg-surface-container-low border border-outline-variant px-3 py-2.5 text-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="reg-org" className="text-xs font-medium text-on-surface">
                  Company Name
                </label>
                <input
                  id="reg-org"
                  type="text"
                  required
                  value={regOrg}
                  onChange={(e) => setRegOrg(e.target.value)}
                  placeholder="Northstar Operations Inc."
                  className="w-full rounded bg-surface-container-low border border-outline-variant px-3 py-2.5 text-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="reg-email" className="text-xs font-medium text-on-surface">
                  Work Email
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="w-full rounded bg-surface-container-low border border-outline-variant px-3 py-2.5 text-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="reg-password" className="text-xs font-medium text-on-surface">
                  Password
                </label>
                <input
                  id="reg-password"
                  type="password"
                  required
                  minLength={8}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full rounded bg-surface-container-low border border-outline-variant px-3 py-2.5 text-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-primary text-on-primary hover:bg-primary/90 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors text-sm font-medium mt-1 cursor-pointer"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Create Workspace</span>
              </button>
            </form>
          )}

          {/* Divider */}
          <div className="flex items-center gap-2">
            <div className="flex-1 h-px bg-outline-variant" />
            <span className="text-xs font-medium text-on-surface-variant">or continue with</span>
            <div className="flex-1 h-px bg-outline-variant" />
          </div>

          {/* Official Google Sign-In & Demo Workspace */}
          <div className="flex flex-col gap-2.5">
            <GoogleSignInButton
              fullWidth
              onClick={onGoogleSignIn}
              disabled={isGoogleSigningIn || submitting}
              label={isGoogleSigningIn ? 'Signing in with Google...' : 'Sign in with Google'}
            />
            <button
              type="button"
              disabled={submitting}
              onClick={handleDemoAction}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded bg-surface-container-low border border-outline-variant text-on-surface hover:bg-surface-container-high disabled:opacity-60 transition-colors text-xs font-medium cursor-pointer"
            >
              <Shield className="w-4 h-4" aria-hidden="true" />
              <span>Continue as Demo Finance Manager (Elena Chen)</span>
            </button>
          </div>
        </section>
      </main>

      {/* Minimal Footer */}
      <footer className="max-w-7xl w-full mx-auto flex flex-wrap items-center justify-between gap-2 text-on-surface-variant text-[13px]">
        <span>Protected by encrypted session &amp; role-based access control.</span>
        <span>BackOffice AI</span>
      </footer>
    </div>
  );
};
