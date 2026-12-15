import React from 'react';

interface IconProps {
  className?: string;
}

/** 洋館サロンの紋章（磁器の花瓶と芍薬クレスト） */
export const SalonCrestIcon: React.FC<IconProps> = ({ className = 'om-icon' }) => (
  <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    <circle cx="18" cy="18" r="16" stroke="currentColor" strokeWidth="1.2" />
    <circle cx="18" cy="18" r="13.5" stroke="#C8A96A" strokeWidth="0.8" />
    <path
      d="M14 11 C14 9 22 9 22 11 L20.5 14 C23 16 23.5 22 21 25.5 L15 25.5 C12.5 22 13 16 15.5 14 Z"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
    <path d="M18 7 V11 M15 8.5 L18 11 L21 8.5" stroke="#C8A96A" strokeWidth="1.1" strokeLinecap="round" />
    <circle cx="18" cy="19.5" r="2.2" stroke="#C8A96A" strokeWidth="1" />
  </svg>
);

/** PLAY ROOM：対局卓の紋章 */
export const PlayRoomIcon: React.FC<IconProps> = ({ className = 'om-icon' }) => (
  <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
    <rect x="5" y="5" width="22" height="22" rx="3" stroke="currentColor" strokeWidth="1.3" />
    <rect x="9" y="9" width="14" height="14" rx="1.5" stroke="#C8A96A" strokeWidth="1" />
    <rect x="13" y="13" width="6" height="6" rx="0.8" stroke="currentColor" strokeWidth="1.1" />
  </svg>
);

/** ACADEMY：開かれた書物と万年筆 */
export const AcademyIcon: React.FC<IconProps> = ({ className = 'om-icon' }) => (
  <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
    <path
      d="M5 8 C9 7 13 8 16 10 C19 8 23 7 27 8 V24 C23 23 19 24 16 26 C13 24 9 23 5 24 Z"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinejoin="round"
    />
    <line x1="16" y1="10" x2="16" y2="26" stroke="#C8A96A" strokeWidth="1.1" />
    <line x1="8.5" y1="13" x2="13" y2="13.5" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
    <line x1="8.5" y1="17" x2="13" y2="17.5" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
    <line x1="19" y1="13.5" x2="23.5" y2="13" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
  </svg>
);

/** STRATEGY：コンパスと知性の幾何図 */
export const StrategyIcon: React.FC<IconProps> = ({ className = 'om-icon' }) => (
  <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
    <circle cx="16" cy="16" r="11" stroke="currentColor" strokeWidth="1.3" />
    <polygon points="16,8 19.5,16 16,24 12.5,16" stroke="#C8A96A" strokeWidth="1.2" strokeLinejoin="round" />
    <circle cx="16" cy="16" r="1.5" fill="currentColor" />
  </svg>
);

/** GALLERY：飾り皿と芍薬 */
export const GalleryIcon: React.FC<IconProps> = ({ className = 'om-icon' }) => (
  <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
    <rect x="7" y="5" width="18" height="22" rx="2.5" stroke="currentColor" strokeWidth="1.3" />
    <circle cx="16" cy="16" r="5.5" stroke="#C8A96A" strokeWidth="1.1" />
    <circle cx="16" cy="16" r="2" stroke="currentColor" strokeWidth="1" />
  </svg>
);

/** RECORDS：台帳と折れ線記録 */
export const RecordsIcon: React.FC<IconProps> = ({ className = 'om-icon' }) => (
  <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
    <path d="M6 25 H26" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    <path d="M8 21 L13 15 L18 18 L24 9" stroke="#C8A96A" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="8" cy="21" r="1.5" fill="currentColor" />
    <circle cx="13" cy="15" r="1.5" fill="currentColor" />
    <circle cx="18" cy="18" r="1.5" fill="currentColor" />
    <circle cx="24" cy="9" r="1.5" fill="currentColor" />
  </svg>
);

/** COLLECTION ROOM：設えの額縁と鍵 */
export const CollectionIcon: React.FC<IconProps> = ({ className = 'om-icon' }) => (
  <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
    <circle cx="12" cy="14" r="5" stroke="currentColor" strokeWidth="1.3" />
    <path d="M16.5 16.5 L26 24 M22 21 L24 19 M24.5 23 L26.5 21" stroke="#C8A96A" strokeWidth="1.3" strokeLinecap="round" />
  </svg>
);

/** 設定アイコン（精密な八芒星ギア） */
export const SettingsIcon: React.FC<IconProps> = ({ className = 'om-icon' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="3.2" stroke="currentColor" strokeWidth="1.4" />
    <path
      d="M12 3.5 V6 M12 18 V20.5 M3.5 12 H6 M18 12 H20.5 M6 6 L7.8 7.8 M16.2 16.2 L18 18 M18 6 L16.2 7.8 M7.8 16.2 L6 18"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
    />
  </svg>
);

/** 戻る矢印 */
export const ArrowLeftIcon: React.FC<IconProps> = ({ className = 'om-icon' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M19 12 H5 M11 6 L5 12 L11 18" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** コーナーの繊細な唐草装飾 */
export const CornerFlourish: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
    <path d="M4 44 V14 C4 8 8 4 14 4 H44" stroke="#C8A96A" strokeWidth="1.2" />
    <path d="M10 34 V16 C10 12 12 10 16 10 H34" stroke="#1B3B6F" strokeWidth="0.7" opacity="0.45" />
    <circle cx="14" cy="14" r="2.2" fill="#C47B86" />
  </svg>
);
