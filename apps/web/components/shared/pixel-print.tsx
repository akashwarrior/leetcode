// Each silhouette uses the same 16 × 16 pixel grid, with cutouts for the paper.
const shapes = {
  flag: "M1 0H3V1H9V2H15V10H9V9H3V16H1Z M9 3H12V6H9Z M6 6H9V8H6Z M3 3H6V6H3Z",
  cursor: "M2 0H4V2H6V4H8V6H10V8H12V10H9V12H11V14H9V16H7V14H6V12H5V11H4V13H2Z",
  gear: "M6 0H10V2H12V1H14V2H15V4H14V6H16V10H14V12H15V14H14V15H12V14H10V16H6V14H4V15H2V14H1V12H2V10H0V6H2V4H1V2H2V1H4V2H6Z M6 5H10V6H11V10H10V11H6V10H5V6H6Z",
  terminal:
    "M0 1H16V15H0Z M2 4H4V6H6V7H7V9H6V10H4V12H2V10H3V9H4V7H3V6H2Z M8 10H14V12H8Z",
  bolt: "M8 0H13V2H12V4H11V6H15V8H13V10H11V12H9V14H7V16H4V14H5V12H6V10H1V8H3V6H5V4H6V2H8Z",
  lost: "M4 1H12V2H14V4H15V15H12V13H10V15H6V13H4V15H1V4H2V2H4Z M4 5H6V8H4Z M10 5H12V8H10Z M6 10H10V11H6Z",
};

export function PixelPrint({
  motif,
  strokeClassName = "stroke-primary",
}: {
  motif: keyof typeof shapes;
  strokeClassName?: string;
}) {
  return (
    <svg viewBox="0 0 310 238" aria-hidden="true" fill="currentColor">
      <g
        transform="translate(101 4) skewY(12) scale(10)"
        className={strokeClassName}
        strokeWidth=".15"
        fillRule="evenodd"
      >
        {Array.from({ length: 9 }, (_, i) => (
          <path
            key={i}
            transform={`translate(${-i * 0.46} ${i * 0.5})`}
            d={shapes[motif]}
          />
        ))}
      </g>
      <path d="M30 36h8v12h12v8H38v12h-8V56H18v-8h12zM270 164h7v10h10v7h-10v10h-7v-10h-10v-7h10zM34 155h10v10H34zM281 100h9v9h-9z" />
    </svg>
  );
}
