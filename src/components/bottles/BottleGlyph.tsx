/** Uma garrafinha com um bilhete dentro. Decorativa. */
export default function BottleGlyph({ size = 44, className }: { size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <g transform="rotate(38 24 24)" strokeLinejoin="round" strokeLinecap="round">
        <rect x="20.5" y="3" width="7" height="6" rx="1.6" fill="#B9835A" stroke="#6B4630" strokeWidth="1.4" />
        <path
          d="M20 9h8v6.5c0 2.4 5 4.2 5 9.5v15a4 4 0 0 1-4 4H19a4 4 0 0 1-4-4V25c0-5.3 5-7.1 5-9.500Z"
          fill="#D8F1EC" fillOpacity="0.92" stroke="#2F6F73" strokeWidth="1.6"
        />
        <rect x="19.5" y="24" width="9" height="15" rx="1.5" fill="#FFF8E7" stroke="#B9A67A" strokeWidth="1" />
        <path d="M21.5 28h5M21.5 31h5M21.5 34h3" stroke="#B9A67A" strokeWidth="1" />
        <path d="M18 26v11" stroke="#FFFFFF" strokeWidth="1.6" opacity="0.9" />
      </g>
    </svg>
  );
}
