export default function MateIcon({ size = 16, strokeWidth = 1.9, className, style, ...rest }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden="true"
      className={className}
      style={style}
      {...rest}
    >
      <path d="M13 9L17.5 3.5H20" />
      <path d="M6.5 9H17.5V12H6.5Z" fill="currentColor" fillOpacity="0.18" />
      <path d="M6.5 12L5 15L8 19.5H16L19 15L17.5 12" />
      <path d="M8.5 19.5L7.5 21.5H16.5L15.5 19.5" />
      <path d="M9.5 15.5H14.5" strokeWidth={Math.max(1.4, strokeWidth - 0.4)} />
    </svg>
  );
}
