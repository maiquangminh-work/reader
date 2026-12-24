import { useEffect, useState, type ReactNode } from 'react';
import { ShieldCheck } from 'lucide-react';
import { AmoreLogo } from '../components/AmoreLogo.tsx';
import type { Session } from '@supabase/supabase-js';
import {
  isCloudAuthConfigured,
  signOutAndWipeLocalCache,
  supabase,
} from './supabaseClient.ts';

interface AuthGateProps {
  children: ReactNode;
}

type MfaStage = 'checking' | 'ok' | 'enroll' | 'verify';

export function AuthGate({ children }: AuthGateProps) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(isCloudAuthConfigured);
  const [mfaStage, setMfaStage] = useState<MfaStage>('checking');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [enrollQr, setEnrollQr] = useState<string | null>(null);
  const [enrollSecret, setEnrollSecret] = useState<string | null>(null);
  const [activeFactorId, setActiveFactorId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const evaluateMfa = async (currentSession: Session | null) => {
    if (!supabase || !currentSession) {
      setMfaStage('checking');
      return;
    }
    try {
      const [{ data: aalData }, { data: factorsData }] = await Promise.all([
        supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
        supabase.auth.mfa.listFactors(),
      ]);

      if (aalData?.currentLevel === 'aal2') {
        setMfaStage('ok');
        return;
      }

      const verifiedTotp = factorsData?.totp?.find(
        (f) => f.status === 'verified'
      );
      if (verifiedTotp) {
        setActiveFactorId(verifiedTotp.id);
        setMfaStage('verify');
        return;
      }

      setMfaStage('enroll');
    } catch {
      setErrorMsg('Không thể kiểm tra trạng thái xác thực 2 lớp (MFA).');
      setMfaStage('verify');
    }
  };

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;

    void supabase.auth.getSession().then(({ data }) => {
      if (cancelled) return;
      setSession(data.session);
      setIsLoading(false);
      void evaluateMfa(data.session);
    });

    const { data: sub } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        if (cancelled) return;
        setSession(nextSession);
        void evaluateMfa(nextSession);
      }
    );

    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  if (!isCloudAuthConfigured || !supabase) {
    return <>{children}</>;
  }
  const authClient = supabase;

  if (isLoading) {
    return (
      <div className="auth-screen">
        <div className="auth-card">
          <p className="auth-muted">Đang kiểm tra phiên đăng nhập...</p>
        </div>
      </div>
    );
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      const { error } = await authClient.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        setErrorMsg('Email hoặc mật khẩu không đúng.');
      }
      setPassword('');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStartEnroll = async () => {
    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      const { data, error } = await authClient.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: 'Amore Authenticator',
      });
      if (error || !data) {
        setErrorMsg(error?.message ?? 'Không thể khởi tạo mã MFA.');
        return;
      }
      setActiveFactorId(data.id);
      setEnrollQr(data.totp.qr_code);
      setEnrollSecret(data.totp.secret);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyTotp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFactorId || totpCode.trim().length !== 6) {
      setErrorMsg('Vui lòng nhập đủ 6 chữ số từ ứng dụng xác thực.');
      return;
    }
    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      const { data: challenge, error: chErr } =
        await authClient.auth.mfa.challenge({ factorId: activeFactorId });
      if (chErr || !challenge) {
        setErrorMsg(chErr?.message ?? 'Không thể tạo thử thách MFA.');
        return;
      }
      const { error: verErr } = await authClient.auth.mfa.verify({
        factorId: activeFactorId,
        challengeId: challenge.id,
        code: totpCode.trim(),
      });
      if (verErr) {
        setErrorMsg('Mã MFA không chính xác hoặc đã hết hạn.');
        return;
      }
      setTotpCode('');
      setEnrollQr(null);
      setEnrollSecret(null);
      setMfaStage('ok');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!session) {
    return (
      <div className="auth-screen">
        <div className="auth-card">
          <div className="auth-badge">
            <AmoreLogo size={26} />
          </div>
          <h1>Amore</h1>
          <p className="auth-muted">
            Không gian riêng tư dành cho 2 người dùng đã được cấp quyền.
          </p>

          <form className="auth-form" onSubmit={(e) => void handleLogin(e)}>
            <label>
              <span>Email</span>
              <input
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ban@example.com"
              />
            </label>
            <label>
              <span>Mật khẩu</span>
              <input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
              />
            </label>

            {errorMsg && <p className="auth-error">{errorMsg}</p>}

            <button
              type="submit"
              className="auth-submit"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Đang xác thực...' : 'Đăng nhập'}
            </button>
          </form>

          <p className="auth-footnote">
            Đăng ký công khai đã bị tắt. Mọi truy cập đều được bảo vệ bởi MFA &amp; RLS.
          </p>
        </div>
      </div>
    );
  }

  if (mfaStage === 'checking') {
    return (
      <div className="auth-screen">
        <div className="auth-card">
          <p className="auth-muted">Đang kiểm tra xác thực 2 lớp (MFA)...</p>
        </div>
      </div>
    );
  }

  if (mfaStage === 'enroll') {
    return (
      <div className="auth-screen">
        <div className="auth-card">
          <div className="auth-badge">
            <ShieldCheck size={18} />
          </div>
          <h1>Thiết lập MFA bắt buộc</h1>
          <p className="auth-muted">
            Để bảo vệ tuyệt đối tài khoản, bạn cần gắn ứng dụng xác thực (Google Authenticator / 1Password / Authy).
          </p>

          {!enrollQr ? (
            <button
              type="button"
              className="auth-submit"
              disabled={isSubmitting}
              onClick={() => void handleStartEnroll()}
            >
              {isSubmitting ? 'Đang tạo mã QR...' : 'Tạo mã QR MFA'}
            </button>
          ) : (
            <form
              className="auth-form"
              onSubmit={(e) => void handleVerifyTotp(e)}
            >
              <div className="auth-qr-box">
                <img src={enrollQr} alt="Mã QR thiết lập MFA" />
              </div>
              {enrollSecret && (
                <p className="auth-secret">
                  Mã thủ công: <code>{enrollSecret}</code>
                </p>
              )}
              <label>
                <span>Nhập mã 6 số xác nhận</span>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  value={totpCode}
                  onChange={(e) =>
                    setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                  }
                  placeholder="123456"
                />
              </label>
              {errorMsg && <p className="auth-error">{errorMsg}</p>}
              <button
                type="submit"
                className="auth-submit"
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Đang xác nhận...' : 'Kích hoạt MFA & Vào Amore'}
              </button>
            </form>
          )}

          <button
            type="button"
            className="auth-link-btn"
            onClick={() => void signOutAndWipeLocalCache()}
          >
            Đăng xuất &amp; xóa cache máy
          </button>
        </div>
      </div>
    );
  }

  if (mfaStage === 'verify') {
    return (
      <div className="auth-screen">
        <div className="auth-card">
          <div className="auth-badge">
            <ShieldCheck size={18} />
          </div>
          <h1>Xác thực 2 lớp (MFA)</h1>
          <p className="auth-muted">
            Nhập mã 6 chữ số trong ứng dụng xác thực của bạn để mở khóa <strong>Amore</strong>.
          </p>

          <form className="auth-form" onSubmit={(e) => void handleVerifyTotp(e)}>
            <label>
              <span>Mã TOTP (6 số)</span>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                autoFocus
                required
                value={totpCode}
                onChange={(e) =>
                  setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                }
                placeholder="123456"
              />
            </label>
            {errorMsg && <p className="auth-error">{errorMsg}</p>}
            <button
              type="submit"
              className="auth-submit"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Đang kiểm tra...' : 'Xác nhận mở khóa'}
            </button>
          </form>

          <button
            type="button"
            className="auth-link-btn"
            onClick={() => void signOutAndWipeLocalCache()}
          >
            Đăng xuất &amp; xóa cache máy
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
