import { BrandMark } from "@/components/shared/brand";

export function TrophyPrint({
  className,
  strokeClassName = "stroke-primary",
}: {
  className?: string;
  strokeClassName?: string;
}) {
  return (
    <svg
      className={className}
      viewBox="0 0 400 250"
      aria-hidden="true"
      fill="currentColor"
    >
      <defs>
        <path
          id="contest-cup"
          fillRule="evenodd"
          d="M40 0H160V14H200V63H186V82H166V95H146V109H129V124H114V150H142V166H157V185H43V166H58V150H86V124H71V109H54V95H34V82H14V63H0V14H40Z M20 34V57H32V71H46V56H40V34Z M180 34V57H168V71H154V56H160V34Z"
        />
        <path
          id="contest-glint"
          d="M-6-24H6V-9H12V-5H24V5H12V9H6V24H-6V9H-12V5H-24V-5H-12V-9H-6Z"
        />
      </defs>
      <g transform="translate(117 3) skewY(9)">
        {Array.from({ length: 8 }, (_, i) => (
          <use
            key={i}
            href="#contest-cup"
            x={-i * 4.5}
            y={i * 5}
            className={strokeClassName}
            strokeWidth="1.55"
          />
        ))}
        <g transform="translate(44 53)" color="var(--primary)">
          <BrandMark size={49} />
        </g>
      </g>
      <use href="#contest-glint" transform="translate(48 74) scale(.74)" />
      <use href="#contest-glint" transform="translate(338 144) scale(.9)" />
      <use href="#contest-glint" transform="translate(93 167) scale(.4)" />
      <use href="#contest-glint" transform="translate(370 83) scale(.37)" />
    </svg>
  );
}
