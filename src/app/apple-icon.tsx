import { ImageResponse } from 'next/og';

export const size = {
  width: 180,
  height: 180,
};
export const contentType = 'image/png';

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#0A0A0A',
          border: '6px solid #262626',
          borderRadius: '36px',
          position: 'relative',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '10px 22px',
            backgroundColor: '#121212',
            border: '3px solid #525252',
            borderRadius: '12px',
            color: '#FFFFFF',
            fontSize: '52px',
            fontWeight: 800,
            letterSpacing: '3px',
          }}
        >
          P80
        </div>
        <div
          style={{
            marginTop: '18px',
            width: '96px',
            height: '10px',
            borderRadius: '4px',
            backgroundColor: '#FACC15',
          }}
        />
      </div>
    ),
    {
      ...size,
    }
  );
}
