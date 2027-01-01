import { ImageResponse } from 'next/og';

export const alt =
  'AutoDriveLab — Physics-Based Vehicle Dynamics & Telemetry Platform';
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#0B0B0D',
          backgroundImage:
            'radial-gradient(circle at 80% 20%, rgba(220, 38, 38, 0.16) 0%, rgba(11, 11, 13, 0) 52%), linear-gradient(to right, rgba(161, 161, 170, 0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(161, 161, 170, 0.06) 1px, transparent 1px)',
          backgroundSize: '100% 100%, 48px 48px, 48px 48px',
          padding: '56px 68px',
          fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
          color: '#FAFAFA',
          position: 'relative',
        }}
      >
        {/* Top Accent Line */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: '4px',
            background:
              'linear-gradient(90deg, #DC2626 0%, #DC2626 32%, rgba(161, 161, 170, 0.2) 100%)',
          }}
        />

        {/* Top Telemetry Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              fontSize: '15px',
              letterSpacing: '0.24em',
              color: '#A1A1AA',
              fontFamily: 'monospace',
            }}
          >
            <div
              style={{
                width: '8px',
                height: '8px',
                borderRadius: '9999px',
                backgroundColor: '#DC2626',
              }}
            />
            <span>PHYSICS-BASED VEHICLE DYNAMICS</span>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              padding: '6px 14px',
              borderRadius: '6px',
              border: '1px solid rgba(161, 161, 170, 0.22)',
              backgroundColor: 'rgba(24, 24, 27, 0.85)',
              fontSize: '14px',
              letterSpacing: '0.16em',
              color: '#A1A1AA',
              fontFamily: 'monospace',
            }}
          >
            AUTODRIVELAB.VERCEL.APP
          </div>
        </div>

        {/* Center Brand Identity */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '26px',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '24px',
            }}
          >
            {/* Tachometer Emblem */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '84px',
                height: '84px',
                borderRadius: '18px',
                border: '1px solid rgba(161, 161, 170, 0.22)',
                backgroundColor: '#18181B',
              }}
            >
              <svg
                width="54"
                height="54"
                viewBox="0 0 64 64"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M15.5 44.5 A21 21 0 1 1 48.5 44.5"
                  stroke="#27272A"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
                <path
                  d="M15.5 44.5 A21 21 0 0 1 41.2 13.1"
                  stroke="#FAFAFA"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
                <path
                  d="M44.5 15.1 A21 21 0 0 1 48.5 44.5"
                  stroke="#DC2626"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
                <line
                  x1="32"
                  y1="35"
                  x2="45.5"
                  y2="21.5"
                  stroke="#DC2626"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                <circle cx="32" cy="35" r="4.5" fill="#FAFAFA" />
                <circle cx="32" cy="35" r="2" fill="#0B0B0D" />
              </svg>
            </div>

            {/* Wordmark */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '16px',
              }}
            >
              <span
                style={{
                  fontSize: '68px',
                  fontWeight: 800,
                  letterSpacing: '0.12em',
                  color: '#FAFAFA',
                  lineHeight: 1,
                }}
              >
                AUTODRIVE
              </span>
              <span
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '52px',
                  fontWeight: 800,
                  letterSpacing: '0.14em',
                  color: '#DC2626',
                  border: '2px solid rgba(220, 38, 38, 0.65)',
                  backgroundColor: 'rgba(220, 38, 38, 0.12)',
                  borderRadius: '10px',
                  padding: '8px 20px',
                  lineHeight: 1,
                }}
              >
                LAB
              </span>
            </div>
          </div>

          {/* Subtitle */}
          <div
            style={{
              display: 'flex',
              fontSize: '28px',
              fontWeight: 400,
              color: '#D4D4D8',
              letterSpacing: '0.01em',
              maxWidth: '920px',
            }}
          >
            Real-Time Vehicle Dynamics, 3D Wind Tunnel &amp; Custom Sandbox
          </div>
        </div>

        {/* Bottom Telemetry Pillars */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '1px solid rgba(161, 161, 170, 0.18)',
            paddingTop: '24px',
            fontFamily: 'monospace',
            fontSize: '14px',
            letterSpacing: '0.18em',
            color: '#A1A1AA',
          }}
        >
          <span>ACCELERATION &amp; GEARING</span>
          <span style={{ color: '#DC2626' }}>•</span>
          <span>DRAG STRIP</span>
          <span style={{ color: '#DC2626' }}>•</span>
          <span>THERMAL BRAKING</span>
          <span style={{ color: '#DC2626' }}>•</span>
          <span>3D WIND TUNNEL</span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
