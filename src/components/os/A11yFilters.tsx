import {
  correctionMatrix,
  feColorMatrixValues,
  type Deficiency,
} from "@/lib/a11y/color-filters";

import { A11ySync } from "./A11ySync";

const DEFICIENCIES: Deficiency[] = ["protanopia", "deuteranopia", "tritanopia"];

/**
 * The colour filters of "Bedienungshilfen" as SVG filters, referenced by
 * `html[data-filter]` in src/styles/a11y.css. Static markup, rendered once with the
 * shell; the matrices are computed at build time.
 */
export function A11yFilters() {
  return (
    <>
      <svg className="a11y-defs" aria-hidden="true" focusable="false">
        <defs>
          {DEFICIENCIES.map((d) => (
            <filter
              key={d}
              id={`a11y-${d}`}
              colorInterpolationFilters="linearRGB"
            >
              <feColorMatrix
                type="matrix"
                values={feColorMatrixValues(correctionMatrix(d))}
              />
            </filter>
          ))}
        </defs>
      </svg>
      <A11ySync />
    </>
  );
}
