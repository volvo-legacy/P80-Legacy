import { ImageResponse } from 'next/og';
import { NextRequest } from 'next/server';
import { getServerCarPreview } from '@/lib/serverCarMetadata';
import { cleanKenteken, formatKenteken } from '@/utils/kenteken';

export async function GET(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get('kenteken') || '';
  const clean = cleanKenteken(raw);
  const formatted = formatKenteken(clean || 'P80');
  const info = clean ? await getServerCarPreview(clean) : null;

  const title = info
    ? `Volvo ${info.model}${info.uitvoering ? ` ${info.uitvoering}` : ''}`
    : `Volvo P80 (${formatted})`;

  const subtitleParts = [
    info?.bouwjaar ? String(info.bouwjaar) : null,
    info?.kleur || null,
    info?.apkStatus ? `APK: ${info.apkStatus}` : null,
  ].filter(Boolean);

  return new ImageResponse(
    (
      <div
        style={{
          width: '1200px',
          height: '630px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '68px 80px',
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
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
                fontSize: '20px',
                letterSpacing: '4px',
                color: '#A3A3A3',
                textTransform: 'uppercase',
              }}
            >
              LEGACY ARCHIEF
            </span>
          </div>

          <span style={{ fontSize: '20px', color: '#737373' }}>p80legacy.nl</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
          {/* Nederlands geel kenteken */}
          <div style={{ display: 'flex' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                borderRadius: '8px',
                overflow: 'hidden',
                border: '3px solid #262626',
              }}
            >
              <div
                style={{
                  backgroundColor: '#003399',
                  color: '#FFFFFF',
                  padding: '14px 18px',
                  fontSize: '24px',
                  fontWeight: 700,
                }}
              >
                NL
              </div>
              <div
                style={{
                  backgroundColor: '#FACC15',
                  color: '#0A0A0A',
                  padding: '14px 32px',
                  fontSize: '42px',
                  fontWeight: 800,
                  letterSpacing: '3px',
                }}
              >
                {info?.kenteken || formatted}
              </div>
            </div>
          </div>

          <div
            style={{
              fontSize: '58px',
              fontWeight: 300,
              lineHeight: 1.15,
              letterSpacing: '-0.5px',
            }}
          >
            {title}
          </div>

          {subtitleParts.length > 0 && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
                fontSize: '26px',
                color: '#D4D4D4',
              }}
            >
              {info?.kleurHex && (
                <div
                  style={{
                    width: '20px',
                    height: '20px',
                    borderRadius: '999px',
                    backgroundColor: info.kleurHex,
                    border: '2px solid rgba(255,255,255,0.35)',
                  }}
                />
              )}
              <span>{subtitleParts.join(' · ')}</span>
            </div>
          )}
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '1px solid #262626',
            paddingTop: '26px',
            fontSize: '20px',
            color: '#737373',
          }}
        >
          <span>Bekijk foto’s, tijdlijn, eigenaren & RDW-historie</span>
          <span>Waar de geschiedenis van jouw Volvo voortleeft</span>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
    }
  );
}
