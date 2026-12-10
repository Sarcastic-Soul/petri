"use client";

import { useState } from "react";
import { Dish } from "./dish";

export type SwitchSite = {
  key: string;
  name: string;
  small: number | null;
  large: number | null;
};

/**
 * The live thing on the home page: flip between the large and the small model and
 * watch the same sites' published agents pass or fail their own checks. Each ring
 * is the share of one site's own checks that its agent passed.
 */
export function ModelSwitch({
  sites,
  smallName,
  largeName,
  dishSize = 148,
}: {
  sites: SwitchSite[];
  smallName: string;
  largeName: string;
  dishSize?: number;
}) {
  const [isSmall, setSmall] = useState(true);
  return (
    <div>
      <fieldset className="m-0 flex flex-wrap items-center gap-3 border-0 p-0">
        <legend className="mb-3 font-medium">
          Which model runs the agents?
        </legend>
        <div
          className="inline-flex rounded-full p-1"
          style={{ background: "var(--surface)" }}
        >
          {[
            { v: false, label: largeName },
            { v: true, label: smallName },
          ].map((o) => (
            <label
              key={String(o.v)}
              className="cursor-pointer rounded-full px-5 py-3 font-medium transition-colors"
              style={
                isSmall === o.v
                  ? { background: "var(--ink)", color: "var(--bg)" }
                  : undefined
              }
            >
              <input
                type="radio"
                name="model"
                className="sr-only"
                checked={isSmall === o.v}
                onChange={() => setSmall(o.v)}
              />
              {o.label}
            </label>
          ))}
        </div>
      </fieldset>
      <p className="small muted mt-4 max-w-[46ch]">
        {isSmall
          ? `${smallName} is small enough to run in a visitor's browser or on a free tier.`
          : `${largeName} is the kind of model most sites test on.`}
      </p>
      <div className="mt-6 flex flex-wrap gap-6" aria-live="polite">
        {sites.map((s) => (
          <Dish
            key={s.key}
            value={isSmall ? s.small : s.large}
            label={s.name}
            size={dishSize}
            fill={isSmall ? "var(--accent)" : "var(--ink)"}
          />
        ))}
      </div>
      <p className="small mt-6 max-w-[46ch]">
        Share of each site&apos;s checks passed. Same agents, same checks, only
        the model changes.
      </p>
    </div>
  );
}
