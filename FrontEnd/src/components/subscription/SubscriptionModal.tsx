'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  subscriptionService,
  SubscriptionPlan,
  UserSubscription,
  PlanType,
} from '../../services/subscription.service';
import {
  Crown,
  CheckCircle2,
  Sparkles,
  ShieldCheck,
  Zap,
  Loader2,
  X,
  Calendar,
  QrCode,
  ArrowLeft,
} from 'lucide-react';

interface SubscriptionPanelProps {
  onUpdated?: (planType: PlanType) => void;
}

export const SubscriptionPanel: React.FC<SubscriptionPanelProps> = ({ onUpdated }) => {
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [currentSub, setCurrentSub] = useState<UserSubscription | null>(null);
  const [history, setHistory] = useState<UserSubscription[]>([]);
  const [durationMonths, setDurationMonths] = useState<1 | 12>(1);
  const [isLoading, setIsLoading] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [checkoutOrderRef, setCheckoutOrderRef] = useState<string | null>(null);
  const [qrImgFailed, setQrImgFailed] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [plansData, mySub] = await Promise.all([
        subscriptionService.getPlans(),
        subscriptionService.getMySubscription(),
      ]);
      setPlans(plansData);
      setCurrentSub(mySub.current);
      setHistory(mySub.history);
    } catch {
      setFeedback({ type: 'error', text: 'Không thể tải thông tin gói tài khoản.' });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleStartCheckout = () => {
    setFeedback(null);
    setQrImgFailed(false);
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    setCheckoutOrderRef(`SLPRO${durationMonths}M${randomSuffix}`);
  };

  const handleConfirmQrPayment = async () => {
    setIsProcessing(true);
    setFeedback(null);
    try {
      const res = await subscriptionService.upgrade(
        'PRO',
        durationMonths,
        checkoutOrderRef || undefined,
      );
      setCurrentSub(res.subscription);
      setCheckoutOrderRef(null);
      setFeedback({ type: 'success', text: res.message });
      onUpdated?.('PRO');
      await loadData();
    } catch {
      setFeedback({ type: 'error', text: 'Nâng cấp gói thất bại. Vui lòng thử lại!' });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCancel = async () => {
    if (!confirm('Bạn có chắc muốn chuyển về gói Miễn phí (FREE)?')) return;
    setIsProcessing(true);
    setFeedback(null);
    try {
      const res = await subscriptionService.cancel();
      setCurrentSub(res.subscription);
      setFeedback({ type: 'success', text: res.message });
      onUpdated?.('FREE');
      await loadData();
    } catch {
      setFeedback({ type: 'error', text: 'Không thể chuyển gói. Vui lòng thử lại!' });
    } finally {
      setIsProcessing(false);
    }
  };

  if (isLoading) {
    return (
      <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
        <span>Đang tải thông tin gói tài khoản...</span>
      </div>
    );
  }

  const isPro = currentSub?.planType === 'PRO';

  return (
    <div className="space-y-6">
      {/* Current Status Banner */}
      <div
        className={`rounded-3xl p-5 sm:p-6 border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          isPro
            ? 'bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 text-white border-amber-400 shadow-lg shadow-amber-500/20'
            : 'bg-slate-50 border-slate-200 text-slate-900'
        }`}
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Crown className={`w-5 h-5 ${isPro ? 'text-yellow-200' : 'text-slate-500'}`} />
            <span className="text-xs font-bold uppercase tracking-wider opacity-90">
              Gói hiện tại của bạn
            </span>
          </div>
          <h3 className="text-xl font-extrabold">
            {isPro ? 'SmartLearn PRO ✨' : 'SmartLearn Miễn phí (FREE)'}
          </h3>
          <p className={`text-xs ${isPro ? 'text-amber-100' : 'text-slate-500'}`}>
            {isPro && currentSub?.endDate
              ? `Hiệu lực đến: ${new Date(currentSub.endDate).toLocaleDateString('vi-VN')}`
              : 'Nâng cấp lên PRO để mở khóa không giới hạn Gia sư AI Gemini và đề thi nâng cao.'}
          </p>
        </div>

        {/* Billing Cycle Toggle */}
        <div className="inline-flex items-center bg-white/90 text-slate-800 p-1 rounded-2xl border border-slate-200/80 text-xs font-bold self-start sm:self-center">
          <button
            type="button"
            onClick={() => setDurationMonths(1)}
            className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
              durationMonths === 1
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Theo tháng
          </button>
          <button
            type="button"
            onClick={() => setDurationMonths(12)}
            className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1 ${
              durationMonths === 12
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>Theo năm</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-emerald-100 text-emerald-700">
              -26%
            </span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`p-3.5 rounded-2xl text-xs font-semibold flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-700'
              : 'bg-rose-50 border border-rose-200 text-rose-700'
          }`}
        >
          <Sparkles className="w-4 h-4 flex-shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* QR Payment Confirmation Step (VietQR Sandbox) */}
      {checkoutOrderRef ? (
        <div className="bg-white rounded-3xl p-6 border-2 border-amber-300 shadow-lg space-y-5 animate-fadeIn">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <QrCode className="w-5 h-5 text-amber-600" />
              <div>
                <h4 className="font-extrabold text-sm sm:text-base text-slate-900">
                  Thanh toán QR nâng cấp SmartLearn PRO
                </h4>
                <p className="text-[11px] text-slate-500">
                  Quét mã VietQR hoặc chuyển khoản đúng nội dung bên dưới để kích hoạt
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCheckoutOrderRef(null)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Quay lại</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-center">
            <div className="flex flex-col items-center justify-center p-4 rounded-2xl bg-slate-50 border border-slate-200">
              {!qrImgFailed ? (
                <img
                  src={`https://img.vietqr.io/image/MB-0987654321-compact2.png?amount=${
                    durationMonths === 12 ? 699000 : 79000
                  }&addInfo=${encodeURIComponent(checkoutOrderRef)}&accountName=${encodeURIComponent(
                    'SMARTLEARN EDUCATION',
                  )}`}
                  alt={`Mã QR thanh toán ${checkoutOrderRef}`}
                  onError={() => setQrImgFailed(true)}
                  className="w-52 h-52 object-contain rounded-xl bg-white p-2 border border-slate-200"
                />
              ) : (
                <div className="w-52 h-52 rounded-xl bg-white border border-slate-200 flex flex-col items-center justify-center p-4 text-center space-y-2">
                  <QrCode className="w-20 h-20 text-slate-800" />
                  <span className="text-[11px] font-mono font-bold text-amber-700">
                    {checkoutOrderRef}
                  </span>
                </div>
              )}
              <span className="mt-2 text-[11px] text-slate-400">
                VietQR Sandbox • Tự động điền số tiền &amp; nội dung
              </span>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">Gói đăng ký:</span>
                  <span className="font-bold text-slate-900">
                    SmartLearn PRO ({durationMonths} tháng)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Số tiền:</span>
                  <span className="font-black text-amber-700 text-sm">
                    {(durationMonths === 12 ? 699000 : 79000).toLocaleString('vi-VN')}đ
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Ngân hàng:</span>
                  <span className="font-bold text-slate-800">MB Bank • 0987654321</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Chủ tài khoản:</span>
                  <span className="font-bold text-slate-800">SMARTLEARN EDUCATION</span>
                </div>
                <div className="flex justify-between items-center pt-1 border-t border-amber-200/70">
                  <span className="text-slate-500">Nội dung CK:</span>
                  <span className="font-mono font-black text-blue-700 bg-white px-2 py-0.5 rounded-lg border border-amber-200">
                    {checkoutOrderRef}
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={isProcessing}
                onClick={handleConfirmQrPayment}
                className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {isProcessing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                <span>Tôi đã chuyển khoản — Kích hoạt PRO ngay</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Plans Comparison Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {plans.map((plan) => {
          const isPlanPro = plan.planType === 'PRO';
          const isCurrent = currentSub?.planType === plan.planType;
          const displayPrice =
            durationMonths === 12 ? plan.priceYearly : plan.priceMonthly;

          return (
            <div
              key={plan.planType}
              className={`rounded-3xl p-6 border flex flex-col justify-between gap-6 transition-all ${
                isPlanPro
                  ? 'bg-white border-amber-300 ring-2 ring-amber-500/15 shadow-lg shadow-amber-500/5'
                  : 'bg-white border-slate-200/80 shadow-xs'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold ${
                      isPlanPro
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {plan.planType}
                  </span>
                  {isCurrent && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600">
                      <ShieldCheck className="w-4 h-4" />
                      <span>Đang sử dụng</span>
                    </span>
                  )}
                </div>

                <div>
                  <h4 className="text-lg font-extrabold text-slate-900">{plan.name}</h4>
                  <p className="text-xs text-slate-500 mt-1">{plan.description}</p>
                </div>

                <div className="flex items-baseline gap-1">
                  <span className="text-3xl font-black text-slate-900">
                    {displayPrice === 0
                      ? '0đ'
                      : `${displayPrice.toLocaleString('vi-VN')}đ`}
                  </span>
                  <span className="text-xs text-slate-500">
                    /{durationMonths === 12 ? 'năm' : 'tháng'}
                  </span>
                </div>

                <ul className="space-y-2.5 pt-2 border-t border-slate-100">
                  {plan.features.map((feat, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-xs text-slate-700"
                    >
                      <CheckCircle2
                        className={`w-4 h-4 flex-shrink-0 mt-0.5 ${
                          isPlanPro ? 'text-amber-500' : 'text-blue-600'
                        }`}
                      />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                {isPlanPro ? (
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={handleStartCheckout}
                    className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white font-bold text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <Zap className="w-4 h-4 fill-white" />
                    <span>
                      {isPro
                        ? `Gia hạn thêm ${durationMonths} tháng PRO`
                        : `Nâng cấp PRO (${durationMonths} tháng)`}
                    </span>
                  </button>
                ) : isPro ? (
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={handleCancel}
                    className="w-full py-3 px-4 rounded-2xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs sm:text-sm transition-all cursor-pointer disabled:opacity-60"
                  >
                    Chuyển về gói FREE
                  </button>
                ) : (
                  <div className="w-full py-3 px-4 rounded-2xl bg-slate-100 text-slate-500 font-bold text-xs sm:text-sm text-center">
                    Gói mặc định hiện tại
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      )}

      {/* History */}
      {history.length > 0 && (
        <div className="bg-white rounded-3xl p-5 border border-slate-200/80 space-y-3">
          <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-blue-600" />
            <span>Lịch sử gói đăng ký</span>
          </h4>
          <div className="divide-y divide-slate-100 text-xs">
            {history.map((item) => (
              <div
                key={item.id}
                className="py-2.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-md font-bold text-[10px] ${
                      item.planType === 'PRO'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {item.planType}
                  </span>
                  <span className="text-slate-600">
                    Từ {new Date(item.startDate).toLocaleDateString('vi-VN')}
                    {item.endDate
                      ? ` → ${new Date(item.endDate).toLocaleDateString('vi-VN')}`
                      : ' (Vô thời hạn)'}
                  </span>
                </div>
                <span
                  className={`font-semibold ${
                    item.isActive ? 'text-emerald-600' : 'text-slate-400'
                  }`}
                >
                  {item.isActive ? 'Đang hoạt động' : 'Đã hết hạn / Đổi gói'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

interface SubscriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUpdated?: (planType: PlanType) => void;
}

export const SubscriptionModal: React.FC<SubscriptionModalProps> = ({
  isOpen,
  onClose,
  onUpdated,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="subscription-dialog-title"
      className="m-auto max-w-3xl w-[calc(100%-2rem)] rounded-3xl p-0 bg-white shadow-2xl border border-slate-200 overflow-hidden"
    >
      <div className="p-5 sm:p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center">
            <Crown className="w-5 h-5" />
          </div>
          <div>
            <h1 id="subscription-dialog-title" className="font-extrabold text-base text-slate-900">
              Quản lý Gói Tài Khoản SmartLearn
            </h1>
            <p className="text-xs text-slate-500">Nâng cấp trải nghiệm học tập thông minh</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng hộp thoại"
          className="w-8 h-8 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-5 sm:p-6 max-h-[80vh] overflow-y-auto">
        {isOpen && <SubscriptionPanel onUpdated={onUpdated} />}
      </div>
    </dialog>
  );
};

