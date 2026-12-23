# Hướng dẫn thiết lập bảo mật nhiều lớp (2 người dùng)

> **Quy tắc vàng:** Không bao giờ commit file `.env` lên Git và **không bao giờ dán API key / `SERVICE_ROLE_KEY` / mật khẩu vào chat**.

---

## Bước 1 — Tạo & khóa chặt Supabase (Database + Auth + Storage)

1. Tạo project mới tại [supabase.com](https://supabase.com) (chọn vùng Singapore cho độ trễ thấp tại Việt Nam).
2. Vào **Authentication → Providers → Email**:
   - **TẮT** `Allow new users to sign up` (Enable Signups = OFF).
   - Bật xác minh email.
3. Vào **Authentication → Multi-Factor Auth (MFA)**:
   - Bật **TOTP (App Authenticator)**.
4. Vào **Authentication → Users → Add user**:
   - Tạo thủ công đúng **2 tài khoản** cho bạn và người dùng thứ 2 (dùng mật khẩu dài, duy nhất, lưu trong trình quản lý mật khẩu).
   - Copy lại **2 `User UID` (UUID)**.
5. Vào **SQL Editor**, chạy toàn bộ nội dung file [001_initial_schema.sql](file:///d:/VS%20Code/FileReader/supabase/migrations/001_initial_schema.sql).
6. Chèn đúng 2 UUID vào bảng allowlist:
   ```sql
   insert into public.allowed_users (user_id, email, display_name) values
     ('<UUID_1>', '<email-1>', '<Tên 1>'),
     ('<UUID_2>', '<email-2>', '<Tên 2>');
   ```
7. Vào **Project Settings → API**, lấy:
   - `Project URL` → dùng cho `VITE_SUPABASE_URL` và `SUPABASE_URL`.
   - `anon public key` → dùng cho `VITE_SUPABASE_ANON_KEY` và `SUPABASE_ANON_KEY`.
   - **Không** đưa `service_role` key vào frontend hay Vercel.

---

## Bước 2 — Cấu hình Environment Variables trên Vercel

Trong **Vercel → Project Settings → Environment Variables** (Production & Preview):

| Biến | Giá trị |
| :--- | :--- |
| `VITE_SUPABASE_URL` | `https://<project>.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | Supabase anon public key |
| `SUPABASE_URL` | `https://<project>.supabase.co` |
| `SUPABASE_ANON_KEY` | Supabase anon public key |
| `ALLOWED_USER_IDS` | `<UUID_1>,<UUID_2>` |
| `REQUIRE_MFA` | `true` |
| `ALLOWED_ORIGINS` | `https://ten-mien-cua-ban.com` |
| `GEMINI_API_KEY` | *(tùy chọn, server-side only)* |
| `CF_ACCESS_TEAM_DOMAIN` | *(nếu bật Bước 3)* `<team>.cloudflareaccess.com` |
| `CF_ACCESS_AUD` | *(nếu bật Bước 3)* Application Audience (AUD) tag |

---

## Bước 3 — Lớp bảo vệ cứng ngoài cùng: Cloudflare Access (Zero Trust)

1. Trỏ tên miền riêng (custom domain) của bạn qua **Cloudflare DNS** (chế độ Proxied — đám mây cam).
2. Vào **Cloudflare Zero Trust → Access → Applications → Add an application → Self-hosted**.
3. Đặt domain ứng dụng (ví dụ `home.ten-mien-cua-ban.com`).
4. Tạo **Policy**:
   - Action: **Allow**
   - Include → **Emails**: điền **chính xác 2 email** của bạn và người dùng thứ 2.
5. Bật xác thực One-time PIN (hoặc Google/GitHub SSO nếu đã cấu hình) và thời lượng phiên ngắn (ví dụ 24h hoặc 7 ngày).
6. Copy **Application Audience (AUD) Tag** + Team Domain vào Vercel Env (`CF_ACCESS_AUD`, `CF_ACCESS_TEAM_DOMAIN`) và redeploy.

---

## Bước 4 — Cài thử lên iOS & Android (PWA)

- **iPhone (Safari):** Mở URL web → bấm nút **Chia sẻ (Share)** → **Thêm vào Màn hình chính (Add to Home Screen)** → Mở biểu tượng **Home** từ màn hình chính.
- **Android (Chrome):** Mở URL web → bấm menu **⋮** → **Cài đặt ứng dụng / Thêm vào màn hình chính**.

Mỗi lần đăng xuất (**Cài đặt → Đăng xuất & xóa cache máy**), toàn bộ dữ liệu cache trong IndexedDB và Service Worker trên thiết bị đó sẽ được xóa sạch.
