import { ImageResponse } from 'next/og';

export const alt = 'P80 Legacy — Waar de geschiedenis van jouw Volvo voortleeft';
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
          padding: '72px 80px',
          backgroundColor: '#0A0A0A',
          color: '#FFFFFF',
          fontFamily: 'sans-serif',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '16px',
            }}
          >
            <div
              style={{
                padding: '8px 18px',
                border: '2px solid #525252',
                borderRadius: '6px',
                fontSize: '26px',
                fontWeight: 800,
                letterSpacing: '2px',
              }}
            >
              P80
            </div>
            <span
              style={{
                fontSize: '22px',
                letterSpacing: '4px',
                color: '#A3A3A3',
                textTransform: 'uppercase',
              }}
            >
              LEGACY · NL
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              borderRadius: '6px',
              overflow: 'hidden',
              border: '2px solid #171717',
            }}
          >
            <div
              style={{
                backgroundColor: '#003399',
                color: '#FFFFFF',
                padding: '10px 14px',
                fontSize: '18px',
                fontWeight: 700,
              }}
            >
              NL
            </div>
            <div
              style={{
                backgroundColor: '#FACC15',
                color: '#0A0A0A',
                padding: '10px 22px',
                fontSize: '24px',
                fontWeight: 800,
                letterSpacing: '2px',
              }}
            >
              850 · S70 · V70 · C70
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div
            style={{
              fontSize: '64px',
              fontWeight: 300,
              lineHeight: 1.12,
              letterSpacing: '-1px',
              maxWidth: '960px',
            }}
          >
            Waar de geschiedenis van jouw Volvo voortleeft.
          </div>
          <div
            style={{
              fontSize: '26px',
              color: '#A3A3A3',
              fontWeight: 400,
              maxWidth: '880px',
              lineHeight: 1.4,
            }}
          >
            Het Nederlandse overlevingsregister & erfgoedarchief voor klassieke P80 Volvo’s.
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '1px solid #262626',
            paddingTop: '28px',
            fontSize: '20px',
            color: '#737373',
          }}
        >
          <span>p80legacy.nl</span>
          <span>De auto blijft, de eigenaar verandert</span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
