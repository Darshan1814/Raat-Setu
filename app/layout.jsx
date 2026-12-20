import './style.css'
export const metadata = {
  title: 'RaatSetu • Delhi night shelter directory',
  description:
    'Find Delhi shelters by locality, district and group. Compare dated occupancy reports and contact the Delhi Urban Shelter Improvement Board.',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icon.svg', apple: '/icon-192.png' },
}
export const viewport = { themeColor: '#12364a', width: 'device-width', initialScale: 1 }
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
