import { useState } from 'react';
import { ArrowRight, LockKeyhole, Mail, ShieldCheck } from 'lucide-react';
import saferouteLogo from '../assets/saferoute-logo.png';
import { supabase } from '../data/supabaseClient.js';

export default function AdminSignIn({ error, onSignedIn }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    setFormError('');
    setSubmitting(true);
    const { data, error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setSubmitting(false);
    if (signInError) {
      setFormError(signInError.message);
      return;
    }
    onSignedIn(data.session);
  };

  return <main className="auth-screen">
    <section className="auth-card" aria-labelledby="admin-sign-in-title">
      <div className="auth-brand"><img src={saferouteLogo} alt="SafeRoute" /><span>SafeRoute<strong>ADMIN PORTAL</strong></span></div>
      <div className="auth-icon"><ShieldCheck size={21} /></div>
      <p className="auth-eyebrow">SECURE WORKSPACE</p>
      <h1 id="admin-sign-in-title">Administrator sign in</h1>
      <p className="auth-description">Sign in with an administrator account for this SafeRoute project.</p>
      <form onSubmit={submit} className="auth-form">
        <label className="field-label">Email address<span className="auth-input-wrap"><Mail size={16} /><input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="admin@example.com" required /></span></label>
        <label className="field-label">Password<span className="auth-input-wrap"><LockKeyhole size={16} /><input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" required /></span></label>
        {(formError || error) && <p className="auth-error" role="alert">{formError || error}</p>}
        <button className="button button-primary auth-submit" type="submit" disabled={submitting}>{submitting ? 'Signing in…' : 'Sign in'} {!submitting && <ArrowRight size={16} />}</button>
      </form>
      <p className="auth-footnote">Your account must have <code>role = admin</code> in the SafeRoute profiles table.</p>
    </section>
  </main>;
}
