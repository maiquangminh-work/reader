import { useState } from 'react';
import {
  Download,
  LogOut,
  Palette,
  ShieldCheck,
  Upload,
  Users,
} from 'lucide-react';
import { APP_MODULES } from '../../shared/config/appConfig.ts';
import {
  isCloudAuthConfigured,
  signOutAndWipeLocalCache,
} from '../../shared/auth/supabaseClient.ts';
import {
  exportWorkspaceBackup,
  importWorkspaceBackup,
} from '../../shared/db/hubDb.ts';
import { useAppStore, type AppTheme } from '../../shared/store/useAppStore.ts';

const THEME_OPTIONS: Array<{
  id: AppTheme;
  label: string;
  swatch: string;
}> = [
  { id: 'light', label: 'Sáng', swatch: '#c85a7c' },
  { id: 'dark', label: 'Tối', swatch: '#1f191d' },
];

export function SettingsPage() {
  const theme = useAppStore((s) => s.theme);
  const activeProfile = useAppStore((s) => s.activeProfile);
  const enabledModules = useAppStore((s) => s.enabledModules);
  const privacyMask = useAppStore((s) => s.privacyMask);

  const setTheme = useAppStore((s) => s.setTheme);
  const setActiveProfile = useAppStore((s) => s.setActiveProfile);
  const setModuleEnabled = useAppStore((s) => s.setModuleEnabled);
  const togglePrivacyMask = useAppStore((s) => s.togglePrivacyMask);

  const [feedback, setFeedback] = useState<{
    text: string;
    isError?: boolean;
  } | null>(null);

  const handleExport = async () => {
    setFeedback(null);
    try {
      await exportWorkspaceBackup();
      setFeedback({ text: 'Đã xuất file sao lưu JSON thành công.' });
    } catch {
      setFeedback({ text: 'Không thể xuất file sao lưu.', isError: true });
    }
  };

  const handleImport = async (file: File) => {
    setFeedback(null);
    try {
      const res = await importWorkspaceBackup(file);
      setFeedback({
        text: `Đã khôi phục: ${res.frameCount} khung, ${res.inlineCount} từ đánh dấu, ${res.taskCount} việc.`,
      });
    } catch (err) {
      setFeedback({
        text:
          err instanceof Error
            ? err.message
            : 'Không thể nhập file sao lưu.',
        isError: true,
      });
    }
  };

  const handleSignOut = async () => {
    await signOutAndWipeLocalCache();
    window.location.href = '/';
  };

  const toggleableModules = APP_MODULES.filter((m) => !m.alwaysEnabled);

  return (
    <div className="hub-page">
      <div className="hub-page-inner">
        <header className="home-hero">
          <h1>Cài đặt</h1>
        </header>

        <div className="settings-grid">
          <section className="hub-card">
            <div className="hub-card-header">
              <h2>
                <Palette size={16} /> Giao diện
              </h2>
            </div>
            <div className="settings-theme-row">
              {THEME_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`theme-choice ${theme === opt.id ? 'is-selected' : ''}`}
                  onClick={() => setTheme(opt.id)}
                >
                  <span
                    className="theme-swatch"
                    style={{ backgroundColor: opt.swatch }}
                  />
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
            <p className="settings-note">
              Đơn vị tiền tệ mặc định: <strong>VND (₫)</strong> · Múi giờ:{' '}
              <strong>Asia/Ho_Chi_Minh</strong>.
            </p>
          </section>

          <section className="hub-card">
            <div className="hub-card-header">
              <h2>
                <Users size={16} /> Không gian Sophie &amp; Lawrence
              </h2>
            </div>
            <div className="settings-toggle-list">
              <div className="settings-toggle-row">
                <span>Mặc định khi tạo mục mới</span>
                <select
                  value={activeProfile}
                  onChange={(e) =>
                    setActiveProfile(
                      e.target.value === 'private' ? 'private' : 'shared'
                    )
                  }
                >
                  <option value="shared">Sophie</option>
                  <option value="private">Lawrence</option>
                </select>
              </div>
              <label className="settings-toggle-row">
                <span>Che số dư tài chính nhanh (••••••)</span>
                <input
                  type="checkbox"
                  checked={privacyMask}
                  onChange={togglePrivacyMask}
                />
              </label>
            </div>
            <p className="settings-note">
              Nội dung của <strong>Sophie</strong> dùng tone hồng pastel; nội dung của{' '}
              <strong>Lawrence</strong> dùng tone xanh dương trắng tương phản pastel.
            </p>
          </section>

          <section className="hub-card">
            <div className="hub-card-header">
              <h2>Hiển thị module</h2>
            </div>
            <div className="settings-toggle-list">
              {toggleableModules.map((mod) => (
                <label key={mod.id} className="settings-toggle-row">
                  <span>{mod.label}</span>
                  <input
                    type="checkbox"
                    checked={enabledModules[mod.id]}
                    onChange={(e) => setModuleEnabled(mod.id, e.target.checked)}
                  />
                </label>
              ))}
            </div>
          </section>

          <section className="hub-card">
            <div className="hub-card-header">
              <h2>
                <ShieldCheck size={16} /> Bảo mật &amp; Sao lưu
              </h2>
            </div>
            <p className="settings-note">
              Trạng thái Cloud Auth:{' '}
              <strong>
                {isCloudAuthConfigured
                  ? 'Đã bật Supabase Auth + MFA'
                  : 'Chế độ local (chưa điền VITE_SUPABASE_URL)'}
              </strong>
            </p>
            <div className="settings-actions">
              <button
                type="button"
                className="hub-btn is-primary"
                onClick={() => void handleExport()}
              >
                <Download size={14} /> Xuất backup (.json)
              </button>
              <label className="hub-btn">
                <Upload size={14} /> Nhập backup
                <input
                  type="file"
                  accept=".json,application/json"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleImport(file);
                    e.target.value = '';
                  }}
                />
              </label>
              <button
                type="button"
                className="hub-btn is-danger"
                onClick={() => void handleSignOut()}
              >
                <LogOut size={14} /> Đăng xuất &amp; xóa cache máy
              </button>
            </div>
            {feedback && (
              <p
                className={`settings-feedback ${
                  feedback.isError ? 'is-error' : ''
                }`}
              >
                {feedback.text}
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
