import { ImageResponse } from 'next/og';
import { NextRequest, NextResponse } from 'next/server';
import { ADMIN_COOKIE_NAME, verifyAdminSessionToken } from '@/utils/adminAuth';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ asset: string }> }
) {
  const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  if (!verifyAdminSessionToken(token)) {
    return NextResponse.json({ error: 'Niet geautoriseerd.' }, { status: 401 });
  }

  const { asset } = await params;
  const cleanName = asset.toLowerCase();

  // 1. Facebook Profielfoto (800 x 800, geoptimaliseerd voor ronde uitsnede)
  if (cleanName === 'facebook-avatar.png' || cleanName === 'avatar') {
    return new ImageResponse(
      (
        <div
          style={{
            width: '800px',
            height: '800px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: '#0A0A0A',
            position: 'relative',
            fontFamily: 'sans-serif',
          }}
        >
          {/* Subtiele ronde binnenring binnen Facebook cirkel-safezone */}
          <div
            style={{
              position: 'absolute',
              width: '720px',
              height: '720px',
              borderRadius: '360px',
              border: '3px solid #262626',
              display: 'flex',
            }}
          />

          {/* Klassieke diagonale Scandinavische grillelijn */}
          <div
            style={{
              position: 'absolute',
              width: '680px',
              height: '8px',
              backgroundColor: '#303030',
              transform: 'rotate(-45deg)',
              display: 'flex',
            }}
          />

          {/* Centraal P80-embleem */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: '#0A0A0A',
              border: '5px solid #525252',
              borderRadius: '20px',
              padding: '28px 64px',
              boxShadow: '0 20px 50px rgba(0,0,0,0.85)',
            }}
          >
            <span
              style={{
                color: '#FFFFFF',
                fontSize: '148px',
                fontWeight: 800,
                letterSpacing: '8px',
                lineHeight: 1,
              }}
            >
              P80
            </span>
            <span
              style={{
                color: '#A3A3A3',
                fontSize: '30px',
                fontWeight: 600,
                letterSpacing: '14px',
                marginTop: '12px',
                marginLeft: '14px',
              }}
            >
              LEGACY
            </span>
          </div>

          {/* Nederlands blauw-geel kenteken-accent onder het embleem */}
          <div
            style={{
              display: 'flex',
              marginTop: '36px',
              borderRadius: '8px',
              overflow: 'hidden',
              border: '2px solid #262626',
            }}
          >
            <div
              style={{
                width: '48px',
                height: '20px',
                backgroundColor: '#003399',
                display: 'flex',
              }}
            />
            <div
              style={{
                width: '212px',
                height: '20px',
                backgroundColor: '#FACC15',
                display: 'flex',
              }}
            />
          </div>
        </div>
      ),
      {
        width: 800,
        height: 800,
        headers: {
          'Content-Disposition': 'inline; filename="p80-legacy-facebook-avatar.png"',
          'Cache-Control': 'private, no-store',
        },
      }
    );
  }

  // 2. Facebook Omslagfoto / Cover (1640 x 924, veilig binnen mobiele én desktop safe-zone)
  if (cleanName === 'facebook-cover.png' || cleanName === 'cover') {
    return new ImageResponse(
      (
        <div
          style={{
            width: '1640px',
            height: '924px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: '#0A0A0A',
            color: '#FFFFFF',
            fontFamily: 'sans-serif',
            position: 'relative',
            padding: '110px 200px',
          }}
        >
          {/* Subtiel kader */}
          <div
            style={{
              position: 'absolute',
              top: '36px',
              left: '36px',
              right: '36px',
              bottom: '36px',
              border: '2px solid #1F1F1F',
              borderRadius: '12px',
              display: 'flex',
            }}
          />

          {/* Bovenste badge: P80 LEGACY + NL kentekenplaat */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '24px',
              marginBottom: '44px',
            }}
          >
            <div
              style={{
                padding: '10px 26px',
                border: '3px solid #525252',
                borderRadius: '10px',
                fontSize: '36px',
                fontWeight: 800,
                letterSpacing: '4px',
                backgroundColor: '#121212',
              }}
            >
              P80 LEGACY
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                borderRadius: '8px',
                overflow: 'hidden',
                border: '2px solid #262626',
              }}
            >
              <div
                style={{
                  backgroundColor: '#003399',
                  color: '#FFFFFF',
                  padding: '12px 18px',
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
                  padding: '12px 28px',
                  fontSize: '28px',
                  fontWeight: 800,
                  letterSpacing: '3px',
                }}
              >
                850 · S70 · V70 · C70
              </div>
            </div>
          </div>

          {/* Hoofdtitel gecentreerd voor perfecte weergave op mobiel & desktop */}
          <div
            style={{
              fontSize: '72px',
              fontWeight: 300,
              textAlign: 'center',
              lineHeight: 1.14,
              letterSpacing: '-1px',
              maxWidth: '1160px',
              marginBottom: '28px',
            }}
          >
            Waar de geschiedenis van jouw Volvo voortleeft.
          </div>

          <div
            style={{
              fontSize: '30px',
              color: '#A3A3A3',
              textAlign: 'center',
              maxWidth: '980px',
              lineHeight: 1.45,
              marginBottom: '52px',
            }}
          >
            Het Nederlandse overlevingsregister & erfgoedarchief voor klassieke P80 Volvo’s.
          </div>

          {/* Domeinnaam pill */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '16px',
              backgroundColor: '#FFFFFF',
              color: '#0A0A0A',
              padding: '16px 42px',
              borderRadius: '8px',
              fontSize: '28px',
              fontWeight: 700,
              letterSpacing: '1px',
            }}
          >
            <span>p80legacy.nl</span>
          </div>
        </div>
      ),
      {
        width: 1640,
        height: 924,
        headers: {
          'Content-Disposition': 'inline; filename="p80-legacy-facebook-cover.png"',
          'Cache-Control': 'private, no-store',
        },
      }
    );
  }

  // 3. Eerste Facebook Lancering-post (1200 x 630)
  if (cleanName === 'facebook-post.png' || cleanName === 'post') {
    return new ImageResponse(
      (
        <div
          style={{
            width: '1200px',
            height: '630px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: '64px 76px',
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
                OVERLEVINGSREGISTER · NL
              </span>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                borderRadius: '6px',
                overflow: 'hidden',
                border: '2px solid #262626',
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
                  fontSize: '22px',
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
                fontSize: '58px',
                fontWeight: 300,
                lineHeight: 1.14,
                letterSpacing: '-0.8px',
              }}
            >
              Staat jouw Volvo al in het P80 Overlevingsregister?
            </div>
            <div
              style={{
                fontSize: '26px',
                color: '#B5B5B5',
                lineHeight: 1.45,
                maxWidth: '960px',
              }}
            >
              Zoek op kenteken, bekijk de RDW-historie, meld je aan als (oud-)eigenaar en leg foto’s, onderhoud en verhalen vast voor de toekomst.
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderTop: '1px solid #262626',
              paddingTop: '24px',
            }}
          >
            <div
              style={{
                backgroundColor: '#FFFFFF',
                color: '#0A0A0A',
                padding: '10px 26px',
                borderRadius: '6px',
                fontSize: '22px',
                fontWeight: 700,
              }}
            >
              Ontdek jouw kenteken op p80legacy.nl
            </div>
            <span style={{ fontSize: '20px', color: '#737373' }}>
              De auto blijft, de eigenaar verandert
            </span>
          </div>
        </div>
      ),
      {
        width: 1200,
        height: 630,
        headers: {
          'Content-Disposition': 'inline; filename="p80-legacy-facebook-post.png"',
          'Cache-Control': 'private, no-store',
        },
      }
    );
  }

  // 4. Transparant Logo / Watermerk (1000 x 1000 met transparante achtergrond)
  if (cleanName === 'p80-logo-transparent.png' || cleanName === 'logo') {
    return new ImageResponse(
      (
        <div
          style={{
            width: '1000px',
            height: '1000px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'transparent',
            fontFamily: 'sans-serif',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: 'rgba(10, 10, 10, 0.92)',
              border: '6px solid #737373',
              borderRadius: '28px',
              padding: '44px 88px',
            }}
          >
            <span
              style={{
                color: '#FFFFFF',
                fontSize: '180px',
                fontWeight: 800,
                letterSpacing: '10px',
                lineHeight: 1,
              }}
            >
              P80
            </span>
            <span
              style={{
                color: '#D4D4D4',
                fontSize: '36px',
                fontWeight: 600,
                letterSpacing: '16px',
                marginTop: '16px',
                marginLeft: '16px',
              }}
            >
              LEGACY.NL
            </span>

            <div
              style={{
                display: 'flex',
                marginTop: '30px',
                borderRadius: '8px',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: '56px',
                  height: '18px',
                  backgroundColor: '#003399',
                  display: 'flex',
                }}
              />
              <div
                style={{
                  width: '264px',
                  height: '18px',
                  backgroundColor: '#FACC15',
                  display: 'flex',
                }}
              />
            </div>
          </div>
        </div>
      ),
      {
        width: 1000,
        height: 1000,
        headers: {
          'Content-Disposition': 'inline; filename="p80-logo-transparent.png"',
          'Cache-Control': 'private, no-store',
        },
      }
    );
  }

  return NextResponse.json({ error: 'Onbekend branding-bestand.' }, { status: 404 });
}
