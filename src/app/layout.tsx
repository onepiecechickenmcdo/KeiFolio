import type { Metadata, Viewport } from 'next'
import { Google_Sans, Google_Sans_Flex } from 'next/font/google'
import './globals.css'

const sans = Google_Sans({ subsets: ['latin'], variable: '--font-sans' })
const display = Google_Sans_Flex({ subsets: ['latin'], variable: '--font-display' })

export const metadata: Metadata = {
  title: 'Krystelle Antonette M. Eledia',
  description:
    'Krystelle Antonette M. Eledia, third-year Computer Science student at the Polytechnic University of the Philippines. Five projects, shown as a small 3D island.',
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' }

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${sans.variable} ${display.variable}`}>
      <body>{children}</body>
    </html>
  )
}
