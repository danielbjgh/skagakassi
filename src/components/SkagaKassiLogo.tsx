import logo from '@/assets/skaga-kassi-logo.png';

export default function SkagaKassiLogo({ className = 'w-48' }: { className?: string }) {
  return <img src={logo} alt="Skaga Kassi" className={`block h-auto max-w-full object-contain ${className}`} decoding="async" />;
}
