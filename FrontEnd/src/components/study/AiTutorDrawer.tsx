'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bot, Loader2, Send, Trash2 } from 'lucide-react';
import { MathRenderer } from '../common/MathRenderer';
import {
  studyService,
  AiTutorQuota,
  TutorMessageRecord,
} from '../../services/study.service';

export interface AiTutorAutoPrompt {
  prompt: string;
  contextText?: string;
  nonce: number;
}

interface AiTutorDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  contextId: string;
  contextTitle?: string;
  welcomeText?: string;
  quickPrompts?: string[];
  autoPrompt?: AiTutorAutoPrompt | null;
}

export const AiTutorDrawer: React.FC<AiTutorDrawerProps> = ({
  isOpen,
  onClose,
  contextId,
  contextTitle,
  welcomeText = 'Xin chào em! Thầy là Gia sư SmartLearn AI (Gemini). Em có thắc mắc gì cần thầy giải đáp chi tiết không?',
  quickPrompts = [
    'Tóm tắt bài này trong 3 ý chính',
    'Cho em 1 ví dụ cụ thể về nội dung này',
  ],
  autoPrompt = null,
}) => {
  const [messages, setMessages] = useState<TutorMessageRecord[]>([
    { sender: 'tutor', text: welcomeText },
  ]);
  const [interactionId, setInteractionId] = useState<string | undefined>(undefined);
  const [isGeminiPowered, setIsGeminiPowered] = useState<boolean | null>(null);
  const [quota, setQuota] = useState<AiTutorQuota | null>(null);
  const [isQuotaExceeded, setIsQuotaExceeded] = useState(false);
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  const historyLoadedForRef = useRef<string | null>(null);
  const lastAutoNonceRef = useRef<number | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isThinking]);

  // Load saved chat history & daily quota when opened
  useEffect(() => {
    if (!isOpen || !contextId) return;

    studyService
      .getAiTutorQuota()
      .then((q) => {
        setQuota(q);
        setIsQuotaExceeded(!q.isUnlimited && (q.remaining ?? 0) <= 0);
      })
      .catch(() => {});

    if (historyLoadedForRef.current !== contextId) {
      historyLoadedForRef.current = contextId;
      setIsLoadingHistory(true);
      studyService
        .getAiTutorHistory(contextId)
        .then((history) => {
          if (history.length > 0) {
            setMessages(history);
            const lastTutorWithInteraction = [...history]
              .reverse()
              .find((m) => m.sender === 'tutor' && m.interactionId);
            if (lastTutorWithInteraction?.interactionId) {
              setInteractionId(lastTutorWithInteraction.interactionId);
            }
          } else {
            setMessages([{ sender: 'tutor', text: welcomeText }]);
          }
        })
        .catch(() => {})
        .finally(() => setIsLoadingHistory(false));
    }
  }, [isOpen, contextId, welcomeText]);

  const sendMessage = async (customPrompt?: string, customContextText?: string) => {
    const questionText = (customPrompt ?? input).trim();
    if (!questionText || isThinking) return;

    setMessages((prev) => [...prev, { sender: 'user', text: questionText }]);
    if (!customPrompt) setInput('');
    setIsThinking(true);

    try {
      const res = await studyService.askTutor({
        lessonId: contextId,
        question: questionText,
        lessonTitle: contextTitle,
        previousInteractionId: interactionId,
        ...(customContextText ? { contextText: customContextText } : {}),
      });
      if (res.interactionId) {
        setInteractionId(res.interactionId);
      }
      if (typeof res.poweredByGemini === 'boolean') {
        setIsGeminiPowered(res.poweredByGemini);
      }
      if (res.quota) {
        setQuota(res.quota);
        setIsQuotaExceeded(!res.quota.isUnlimited && (res.quota.remaining ?? 0) <= 0);
      }
      setMessages((prev) => [...prev, { sender: 'tutor', text: res.response }]);
    } catch (err: unknown) {
      const error = err as { response?: { status?: number; data?: { message?: string } } };
      if (error.response?.status === 403) {
        setIsQuotaExceeded(true);
        setMessages((prev) => [
          ...prev,
          {
            sender: 'tutor',
            text:
              error.response?.data?.message ||
              'Bạn đã dùng hết 10 lượt hỏi Gia sư AI miễn phí hôm nay. Nâng cấp SmartLearn PRO để hỏi đáp không giới hạn!',
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            sender: 'tutor',
            text: 'Xin lỗi em, hiện tại kết nối gia sư đang bận. Em vui lòng thử lại sau giây lát nhé!',
          },
        ]);
      }
    } finally {
      setIsThinking(false);
    }
  };

  // Trigger auto-prompt from "Hỏi AI giải thích câu sai" button
  useEffect(() => {
    if (!isOpen || !autoPrompt || autoPrompt.nonce === lastAutoNonceRef.current) return;
    lastAutoNonceRef.current = autoPrompt.nonce;
    sendMessage(autoPrompt.prompt, autoPrompt.contextText);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, autoPrompt?.nonce]);

  const handleClearHistory = async () => {
    try {
      await studyService.clearAiTutorHistory(contextId);
      setInteractionId(undefined);
      setMessages([{ sender: 'tutor', text: welcomeText }]);
    } catch {
      //
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
      />

      <div className="absolute inset-y-0 right-0 max-w-md w-full bg-white shadow-2xl flex flex-col justify-between border-l border-slate-200 animate-slideLeft">
        {/* Header */}
        <div className="p-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white flex items-center justify-between gap-2 shadow-xs">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-white/20 text-white flex items-center justify-center flex-shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-sm flex items-center gap-1.5 flex-wrap">
                <span>Gia sư SmartLearn AI</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/20 font-semibold">
                  {isGeminiPowered === false ? 'Smart Tutor' : 'Gemini AI'}
                </span>
                {quota && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-400/90 text-slate-900 font-extrabold">
                    {quota.isUnlimited
                      ? 'PRO • Không giới hạn'
                      : `Còn ${quota.remaining ?? 0}/${quota.limit ?? 10} lượt`}
                  </span>
                )}
              </h3>
              <p className="text-[11px] text-blue-100 truncate">
                {contextTitle || 'Trợ lý học tập thông minh 24/7'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              type="button"
              onClick={handleClearHistory}
              title="Xoá lịch sử hội thoại này"
              className="w-8 h-8 rounded-xl bg-white/10 hover:bg-rose-500/80 flex items-center justify-center text-white cursor-pointer transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 p-4 overflow-y-auto space-y-3.5 bg-slate-50/50">
          {isLoadingHistory && (
            <div className="text-center text-xs text-slate-400 py-2">
              Đang tải lịch sử hội thoại...
            </div>
          )}

          {messages.map((msg, i) => (
            <div
              key={msg._id || i}
              className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] p-3.5 rounded-2xl text-xs sm:text-sm leading-relaxed ${
                  msg.sender === 'user'
                    ? 'bg-blue-600 text-white rounded-br-none whitespace-pre-line'
                    : 'bg-white border border-slate-200/80 text-slate-800 rounded-bl-none shadow-xs'
                }`}
              >
                {msg.sender === 'user' ? msg.text : <MathRenderer content={msg.text} />}
              </div>
            </div>
          ))}

          {isThinking && (
            <div className="flex items-center gap-2 p-3 bg-white border border-slate-200 rounded-2xl text-xs text-slate-500 max-w-[75%]">
              <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
              <span>Gia sư đang suy nghĩ câu trả lời...</span>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Quick Prompts */}
        {quickPrompts.length > 0 && (
          <div className="p-2.5 bg-white border-t border-slate-100 flex items-center gap-2 overflow-x-auto scrollbar-none text-[11px]">
            {quickPrompts.map((qp, idx) => (
              <button
                key={idx}
                type="button"
                disabled={isThinking || isQuotaExceeded}
                onClick={() => sendMessage(qp)}
                className="px-2.5 py-1 rounded-xl bg-blue-50 text-blue-700 hover:bg-blue-100 whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                {qp}
              </button>
            ))}
          </div>
        )}

        {/* Quota Exceeded Banner */}
        {isQuotaExceeded && (
          <div className="px-4 py-2.5 bg-amber-50 border-t border-amber-200 flex items-center justify-between gap-2 text-xs">
            <span className="text-amber-900 font-semibold">Đã hết lượt miễn phí hôm nay</span>
            <Link
              href="/student/subscription"
              className="px-3 py-1 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold whitespace-nowrap transition-colors"
            >
              Nâng cấp PRO
            </Link>
          </div>
        )}

        {/* Input */}
        <div className="p-3 bg-white border-t border-slate-200 flex items-center gap-2">
          <input
            type="text"
            value={input}
            disabled={isQuotaExceeded}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') sendMessage();
            }}
            placeholder={
              isQuotaExceeded
                ? 'Nâng cấp SmartLearn PRO để hỏi tiếp...'
                : 'Nhập thắc mắc của em...'
            }
            className="flex-1 px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs sm:text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 transition-all disabled:opacity-60"
          />
          <button
            type="button"
            disabled={!input.trim() || isThinking || isQuotaExceeded}
            onClick={() => sendMessage()}
            className="w-10 h-10 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
