import { ImageResponse } from 'next/og'

export const runtime = 'edge'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'
export const alt = 'Geestory — Your Next Favorite Great Story'

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '70px',
          width: '100%',
          height: '100%',
          backgroundImage: 'linear-gradient(135deg, #2C4A66 0%, #4A6B8A 100%)',
          fontFamily: 'sans-serif',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignSelf: 'flex-start',
            backgroundColor: '#BE5A35',
            color: '#FFFFFF',
            borderRadius: '999px',
            padding: '10px 22px',
            fontSize: '24px',
            fontWeight: 700,
          }}
        >
          100 naira a book · 100 naira a chapter
        </div>
        <div
          style={{
            display: 'flex',
            fontSize: '84px',
            fontWeight: 800,
            color: '#F7F3EC',
            lineHeight: 1.08,
            marginTop: '36px',
          }}
        >
          Your Next Favorite Great Story
        </div>
        <div
          style={{
            display: 'flex',
            fontSize: '34px',
            color: '#D8D2C4',
            marginTop: '22px',
          }}
        >
          Nigerian stories in every genre — first chapters free, then 100 naira a chapter
        </div>
        <div
          style={{
            display: 'flex',
            marginTop: '44px',
            fontSize: '28px',
            fontWeight: 700,
            color: '#EFC3AC',
            letterSpacing: '6px',
          }}
        >
          GEESTORY
        </div>
      </div>
    ),
    { ...size }
  )
}
