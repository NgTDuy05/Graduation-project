'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '../../contexts/AuthContext';
import { ProtectedRoute } from '../../components/auth/ProtectedRoute';
import { StudentLayout } from '../../components/layout/StudentLayout';
import { authService } from '../../services/auth.service';
import { uploadService, resolveFileUrl } from '../../services/upload.service';
import {
  User as UserIcon,
  Mail,
  Phone,
  Shield,
  Lock,
  Save,
  Camera,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowLeft,
  Copy,
  Check,
  KeyRound,
  GraduationCap,
} from 'lucide-react';

function ProfileContent() {
  const { user, updateUserProfile } = useAuth();

  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName || '');
      setPhoneNumber(user.phoneNumber || '');
      setAvatarUrl(user.avatarUrl || '');
    }
  }, [user]);

  const roleLabel =
    user?.role === 'GIAO_VIEN'
      ? 'Giáo viên'
      : user?.role === 'PHU_HUYNH'
      ? 'Phụ huynh'
      : 'Học sinh';

  const backHref =
    user?.role === 'GIAO_VIEN'
      ? '/teacher'
      : user?.role === 'PHU_HUYNH'
      ? '/parent'
      : '/student';

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingAvatar(true);
    setProfileFeedback(null);
    try {
      const uploaded = await uploadService.uploadFile(file);
      setAvatarUrl(uploaded.url);
      const res = await authService.updateProfile({ avatarUrl: uploaded.url });
      updateUserProfile(res.user);
      setProfileFeedback({ type: 'success', text: 'Đã cập nhật ảnh đại diện!' });
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } } };
      setProfileFeedback({
        type: 'error',
        text: error.response?.data?.message || 'Không thể tải ảnh lên. Vui lòng thử lại!',
      });
    } finally {
      setIsUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    setIsSavingProfile(true);
    setProfileFeedback(null);
    try {
      const res = await authService.updateProfile({
        fullName: fullName.trim(),
        phoneNumber: phoneNumber.trim(),
        avatarUrl: avatarUrl.trim(),
      });
      updateUserProfile(res.user);
      setProfileFeedback({ type: 'success', text: res.message });
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string | string[] } } };
      const msg = error.response?.data?.message;
      setProfileFeedback({
        type: 'error',
        text: Array.isArray(msg) ? msg[0] : msg || 'Cập nhật hồ sơ thất bại!',
      });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);

    if (newPassword !== confirmNewPassword) {
      setPasswordFeedback({
        type: 'error',
        text: 'Mật khẩu xác nhận không khớp với mật khẩu mới!',
      });
      return;
    }

    setIsChangingPassword(true);
    try {
      const res = await authService.changePassword({
        currentPassword,
        newPassword,
        confirmNewPassword,
      });
      setPasswordFeedback({ type: 'success', text: res.message });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string | string[] } } };
      const msg = error.response?.data?.message;
      setPasswordFeedback({
        type: 'error',
        text: Array.isArray(msg) ? msg[0] : msg || 'Đổi mật khẩu thất bại!',
      });
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleCopyCode = () => {
    if (user?.studentCode) {
      navigator.clipboard.writeText(user.studentCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  const mainBody = (
    <div className="max-w-4xl mx-auto space-y-6 animate-fadeIn">
      {user?.role !== 'HOC_SINH' && (
        <div className="flex items-center justify-between">
          <Link
            href={backHref}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 shadow-xs transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Quay lại {user?.role === 'GIAO_VIEN' ? 'Cổng Giáo viên' : 'Cổng Phụ huynh'}</span>
          </Link>
        </div>
      )}

      {/* Header Profile Card */}
      <section className="bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 rounded-3xl p-6 sm:p-8 text-white shadow-xl shadow-blue-600/15 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="relative group">
            {avatarUrl ? (
              <img
                src={resolveFileUrl(avatarUrl)}
                alt={user?.fullName || 'Avatar'}
                className="w-20 h-20 rounded-3xl object-cover border-2 border-white/40 shadow-md bg-white/10"
              />
            ) : (
              <div className="w-20 h-20 rounded-3xl bg-white/20 backdrop-blur-md text-white font-black text-3xl flex items-center justify-center border border-white/30">
                {user?.fullName?.charAt(0).toUpperCase() || 'U'}
              </div>
            )}
            <label
              title="Đổi ảnh đại diện"
              className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-xl bg-white text-blue-700 flex items-center justify-center shadow-md cursor-pointer hover:bg-blue-50 transition-colors"
            >
              {isUploadingAvatar ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Camera className="w-4 h-4" />
              )}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleAvatarUpload}
                className="sr-only"
              />
            </label>
          </div>

          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-xs font-bold flex items-center gap-1">
                <Shield className="w-3 h-3" />
                <span>{roleLabel}</span>
              </span>
              {user?.studentCode && (
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="px-2.5 py-0.5 rounded-full bg-amber-400/90 text-slate-900 text-xs font-mono font-extrabold inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>Mã HS: {user.studentCode}</span>
                  {copiedCode ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                </button>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              {user?.fullName}
            </h1>
            <p className="text-xs sm:text-sm text-blue-100">
              @{user?.username} • {user?.email}
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Form 1: Update Profile */}
        <section className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <UserIcon className="w-5 h-5 text-blue-600" />
            <h2 className="font-bold text-base text-slate-900">Thông tin cá nhân</h2>
          </div>

          {profileFeedback && (
            <div
              role="status"
              className={`p-3 rounded-2xl text-xs flex items-center gap-2 ${
                profileFeedback.type === 'success'
                  ? 'bg-emerald-50 border border-emerald-200 text-emerald-700'
                  : 'bg-rose-50 border border-rose-200 text-rose-700'
              }`}
            >
              {profileFeedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
              )}
              <span>{profileFeedback.text}</span>
            </div>
          )}

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="space-y-1">
              <label htmlFor="profile-email" className="block text-xs font-semibold text-slate-600">
                Email đăng nhập
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="profile-email"
                  type="email"
                  disabled
                  value={user?.email || ''}
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-100 border border-slate-200 rounded-2xl text-xs sm:text-sm text-slate-500 cursor-not-allowed"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="profile-fullname" className="block text-xs font-semibold text-slate-700">
                Họ và tên
              </label>
              <input
                id="profile-fullname"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs sm:text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="profile-phone" className="block text-xs font-semibold text-slate-700">
                Số điện thoại
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="profile-phone"
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="VD: 0912345678"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs sm:text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSavingProfile}
              className="w-full py-3 px-4 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {isSavingProfile ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>Lưu thay đổi</span>
            </button>
          </form>
        </section>

        {/* Form 2: Change Password */}
        <section className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <KeyRound className="w-5 h-5 text-indigo-600" />
            <h2 className="font-bold text-base text-slate-900">Đổi mật khẩu</h2>
          </div>

          {passwordFeedback && (
            <div
              role="status"
              className={`p-3 rounded-2xl text-xs flex items-center gap-2 ${
                passwordFeedback.type === 'success'
                  ? 'bg-emerald-50 border border-emerald-200 text-emerald-700'
                  : 'bg-rose-50 border border-rose-200 text-rose-700'
              }`}
            >
              {passwordFeedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
              )}
              <span>{passwordFeedback.text}</span>
            </div>
          )}

          <form onSubmit={handleChangePassword} className="space-y-4">
            <div className="space-y-1">
              <label htmlFor="current-password" className="block text-xs font-semibold text-slate-700">
                Mật khẩu hiện tại
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="current-password"
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs sm:text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="new-password" className="block text-xs font-semibold text-slate-700">
                Mật khẩu mới (ít nhất 6 ký tự)
              </label>
              <input
                id="new-password"
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs sm:text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="confirm-new-password" className="block text-xs font-semibold text-slate-700">
                Xác nhận mật khẩu mới
              </label>
              <input
                id="confirm-new-password"
                type="password"
                required
                minLength={6}
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs sm:text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>

            <button
              type="submit"
              disabled={isChangingPassword}
              className="w-full py-3 px-4 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {isChangingPassword ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <KeyRound className="w-4 h-4" />
              )}
              <span>Cập nhật mật khẩu</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );

  if (user?.role === 'HOC_SINH') {
    return <StudentLayout pageTitle="Hồ sơ cá nhân">{mainBody}</StudentLayout>;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-slate-200/80 px-4 lg:px-8 py-3.5 flex items-center justify-between shadow-xs">
        <Link href={backHref} className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-sm">
            <GraduationCap className="w-5 h-5" />
          </div>
          <span className="font-extrabold text-base text-slate-900">SmartLearn</span>
          <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
            Hồ sơ cá nhân
          </span>
        </Link>
      </header>
      <main className="flex-1 p-4 sm:p-6 lg:p-8">{mainBody}</main>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <ProtectedRoute allowedRoles={['HOC_SINH', 'GIAO_VIEN', 'PHU_HUYNH']}>
      <ProfileContent />
    </ProtectedRoute>
  );
}
