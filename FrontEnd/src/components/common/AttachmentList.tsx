'use client';

import React from 'react';
import { FileText, ExternalLink, X } from 'lucide-react';
import {
  resolveFileUrl,
  isImageAttachment,
  getFileDisplayName,
} from '../../services/upload.service';

interface AttachmentListProps {
  attachments?: string[] | null;
  editable?: boolean;
  onRemove?: (index: number) => void;
  compact?: boolean;
}

export const AttachmentList: React.FC<AttachmentListProps> = ({
  attachments,
  editable = false,
  onRemove,
  compact = false,
}) => {
  if (!attachments || attachments.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2 mt-2">
      {attachments.map((rawUrl, idx) => {
        const fullUrl = resolveFileUrl(rawUrl);
        const isImg = isImageAttachment(rawUrl);
        const label = getFileDisplayName(rawUrl);

        if (isImg) {
          return (
            <div
              key={`${rawUrl}_${idx}`}
              className="relative group rounded-xl overflow-hidden border border-slate-200 bg-white shadow-xs"
            >
              <a
                href={fullUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="Mở ảnh kích thước đầy đủ"
              >
                <img
                  src={fullUrl}
                  alt={label}
                  className={
                    compact
                      ? 'w-28 h-20 object-cover hover:opacity-95 transition-opacity'
                      : 'w-36 h-24 object-cover hover:opacity-95 transition-opacity'
                  }
                />
              </a>
              {editable && onRemove && (
                <button
                  type="button"
                  onClick={() => onRemove(idx)}
                  aria-label="Xóa tệp đính kèm"
                  className="absolute top-1 right-1 w-5 h-5 rounded-full bg-slate-900/75 text-white flex items-center justify-center hover:bg-rose-600 transition-colors cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        }

        return (
          <div
            key={`${rawUrl}_${idx}`}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-700"
          >
            <FileText className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" />
            <a
              href={fullUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-blue-600 hover:underline flex items-center gap-1 max-w-[160px] truncate"
            >
              <span className="truncate">{label}</span>
              <ExternalLink className="w-3 h-3 flex-shrink-0" />
            </a>
            {editable && onRemove && (
              <button
                type="button"
                onClick={() => onRemove(idx)}
                aria-label="Xóa tệp PDF"
                className="ml-1 text-slate-400 hover:text-rose-600 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
};
