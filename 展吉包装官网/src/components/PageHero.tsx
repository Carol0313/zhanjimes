import { Link } from 'react-router';
import { ArrowLeft } from 'lucide-react';

type Props = {
  title: string;
  subtitle?: string;
  crumbs?: { label: string; to?: string }[];
  dark?: boolean;
};

export default function PageHero({ title, subtitle, crumbs, dark = true }: Props) {
  return (
    <section
      className={`relative pt-28 pb-16 lg:pt-36 lg:pb-20 overflow-hidden ${
        dark ? 'bg-navy text-white' : 'bg-cream text-navy'
      }`}
    >
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute -top-24 right-0 w-[420px] h-[420px] rounded-full bg-gold/10 blur-3xl" />
        <div className="absolute bottom-0 left-0 w-[320px] h-[320px] rounded-full bg-gold/5 blur-3xl" />
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)',
            backgroundSize: '24px 24px',
          }}
        />
      </div>
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6">
        {crumbs && crumbs.length > 0 && (
          <nav className={`mb-6 flex items-center gap-2 text-sm ${dark ? 'text-white/50' : 'text-muted-foreground'}`}>
            <Link to="/" className="hover:text-gold transition-colors inline-flex items-center gap-1">
              <ArrowLeft className="w-3.5 h-3.5" />
              首页
            </Link>
            {crumbs.map((c) => (
              <span key={c.label} className="inline-flex items-center gap-2">
                <span>/</span>
                {c.to ? (
                  <Link to={c.to} className="hover:text-gold transition-colors">
                    {c.label}
                  </Link>
                ) : (
                  <span className={dark ? 'text-white/80' : 'text-navy'}>{c.label}</span>
                )}
              </span>
            ))}
          </nav>
        )}
        <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight mb-4">
          {title}
        </h1>
        {subtitle && (
          <p className={`max-w-2xl text-base lg:text-lg leading-relaxed ${dark ? 'text-white/65' : 'text-muted-foreground'}`}>
            {subtitle}
          </p>
        )}
      </div>
    </section>
  );
}
