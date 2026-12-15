import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Krystelle Antonette M. Eledia',
  description:
    'Krystelle Antonette M. Eledia, Computer Science student at the Polytechnic University of the Philippines. Five projects, shown as a small 3D island.',
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' }

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
