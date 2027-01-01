import { ImageResponse } from 'next/og';

export const size = {
  width: 192,
  height: 192,
};
export const contentType = 'image/png';

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#0B0B0D',
          borderRadius: '38px',
          border: '6px solid #27272A',
        }}
      >
        <svg
          width="136"
          height="136"
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M15.5 44.5 A21 21 0 1 1 48.5 44.5"
            stroke="#27272A"
            strokeWidth="4.8"
            strokeLinecap="round"
          />
          <path
            d="M15.5 44.5 A21 21 0 0 1 41.2 13.1"
            stroke="#FAFAFA"
            strokeWidth="4.8"
            strokeLinecap="round"
          />
          <path
            d="M44.5 15.1 A21 21 0 0 1 48.5 44.5"
            stroke="#DC2626"
            strokeWidth="4.8"
            strokeLinecap="round"
          />
          <line
            x1="32"
            y1="35"
            x2="45.5"
            y2="21.5"
            stroke="#DC2626"
            strokeWidth="3.8"
            strokeLinecap="round"
          />
          <circle cx="32" cy="35" r="4.8" fill="#FAFAFA" />
          <circle cx="32" cy="35" r="2.1" fill="#0B0B0D" />
          <rect x="21" y="50" width="22" height="3" rx="1.5" fill="#DC2626" />
        </svg>
      </div>
    ),
    {
      ...size,
    }
  );
}
