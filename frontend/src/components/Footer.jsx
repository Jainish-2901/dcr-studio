import React from 'react';

const SOCIAL_ROW_1 = [
  {
    href: 'https://jainishdabgar.vercel.app/',
    title: 'Portfolio Website',
    label: 'Portfolio Website',
    external: true,
    cls: 'hover:bg-gold-400/25 text-gold-200 hover:border-gold-400/50',
    path: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z',
  },
  {
    href: 'https://www.instagram.com/dabgar_jainish_2901/',
    title: 'Instagram',
    label: 'Instagram',
    external: true,
    cls: 'hover:bg-pink-500/30 text-pink-200 hover:border-pink-400/50',
    path: 'M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6m9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3z',
  },
  {
    href: 'https://www.linkedin.com/in/jainish-dabgar-87474a320',
    title: 'LinkedIn',
    label: 'LinkedIn',
    external: true,
    cls: 'hover:bg-sky-500/30 text-sky-200 hover:border-sky-400/50',
    path: 'M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z',
  },
  {
    href: 'https://github.com/Jainish-2901',
    title: 'GitHub',
    label: 'GitHub',
    external: true,
    cls: 'hover:bg-amber-400/25 text-amber-100 hover:border-gold-400/50',
    path: 'M12 2A10 10 0 0 0 2 12c0 4.42 2.87 8.17 6.84 9.5.5.08.66-.23.66-.5v-1.69c-2.77.6-3.36-1.34-3.36-1.34-.46-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.87 1.52 2.34 1.07 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.92 0-1.11.38-2 1.03-2.71-.1-.25-.45-1.29.1-2.64 0 0 .84-.27 2.75 1.02.79-.22 1.65-.33 2.5-.33.85 0 1.71.11 2.5.33 1.91-1.29 2.75-1.02 2.75-1.02.55 1.35.2 2.39.1 2.64.65.71 1.03 1.6 1.03 2.71 0 3.82-2.34 4.66-4.57 4.91.36.31.69.92.69 1.85V21c0 .27.16.59.67.5C19.14 20.16 22 16.42 22 12A10 10 0 0 0 12 2z',
  },
];

const SOCIAL_ROW_2 = [
  {
    href: 'https://wa.me/+919773272749',
    title: 'WhatsApp',
    label: 'WhatsApp',
    external: true,
    cls: 'hover:bg-emerald-500/30 text-emerald-200 hover:border-emerald-400/50',
    path: 'M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2m5.82 14.01c-.25.7-1.45 1.34-2.01 1.42-.52.08-1.18.11-1.91-.12-.44-.14-1-.33-1.72-.64-3.03-1.31-5-4.37-5.15-4.57-.15-.2-1.23-1.64-1.23-3.13 0-1.49.78-2.22 1.06-2.52.28-.3.6-.38.8-.38h.58c.18 0 .43-.07.68.52.25.6.85 2.08.93 2.23.08.15.13.33.03.53-.1.2-.15.33-.3.5-.15.18-.31.4-.45.54-.15.15-.3.31-.13.61.18.3.78 1.29 1.68 2.09 1.15 1.02 2.12 1.34 2.42 1.49.3.15.48.13.65-.08.18-.2.75-.88.95-1.18.2-.3.4-.25.68-.15.28.1 1.75.83 2.05.98.3.15.5.23.58.35.08.13.08.73-.17 1.43z',
  },
  {
    href: 'tel:+919773272749',
    title: 'Call +91 97732 72749',
    label: 'Phone',
    external: false,
    cls: 'hover:bg-gold-500/30 text-gold-200 hover:border-gold-400/50',
    path: 'M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z',
  },
  {
    href: 'mailto:jainishdabgar2901@gmail.com',
    title: 'Email',
    label: 'Email',
    external: false,
    cls: 'hover:bg-cyan-500/30 text-cyan-200 hover:border-cyan-400/50',
    path: 'M20 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z',
  },
];

function SocialIconLink({ item }) {
  return (
    <a
      href={item.href}
      target={item.external ? '_blank' : undefined}
      rel={item.external ? 'noreferrer' : undefined}
      title={item.title}
      aria-label={item.label}
      className={`w-9 h-9 rounded-xl bg-white/5 border border-gold-400/20 hover:text-white grid place-items-center transition-all hover:-translate-y-0.5 ${item.cls}`}
    >
      <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
        <path d={item.path} />
      </svg>
    </a>
  );
}

export default function Footer() {
  return (
    <footer className="mt-10 border-t border-gold-400/15 bg-[#1b0408]/80 backdrop-blur-md text-amber-100/80">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 md:px-8 py-5 flex flex-col md:flex-row items-center justify-between gap-4 text-center md:text-left">
        <div className="flex flex-col items-center md:items-start gap-1">
          <div className="flex items-center gap-2 font-display font-bold text-gold-200 text-sm">
            <span className="w-2 h-2 rounded-full bg-gradient-to-r from-gold-300 to-amber-500" />
            DCR Studio • ડબગરવાડ ચા રાજા
          </div>
          <p className="text-xs text-amber-100/60">
            શ્રી ડબગર યુવક મિત્ર મંડળ સાર્વજનિક ગણેશમહોત્સવ • અમદાવાદ
          </p>
          <p className="text-xs text-amber-100/85 mt-0.5 font-medium">
            Designed &amp; Developed with <span className="text-rose-400">♥</span> by{' '}
            <a
              href="https://jainishdabgar.vercel.app/"
              target="_blank"
              rel="noreferrer"
              className="text-gold-300 font-bold hover:underline"
            >
              Jainish Dabgar
            </a>{' '}
            <span className="text-gold-200/70">• BCA Student @ SLICA</span>
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-2">
          <div className="flex items-center gap-2">
            {SOCIAL_ROW_1.map((item) => (
              <SocialIconLink key={item.label} item={item} />
            ))}
          </div>
          <div className="flex items-center gap-2">
            {SOCIAL_ROW_2.map((item) => (
              <SocialIconLink key={item.label} item={item} />
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
