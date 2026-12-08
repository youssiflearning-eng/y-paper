"use client";

import { useState } from "react";
import { waitlist } from "@/content";
import { PenMark } from "@/components/ui/PenMark";

/**
 * Waitlist form. Client-side only for now — Firebase gets wired up
 * after the design is finished.
 */
export function Waitlist() {
  const [sent, setSent] = useState(false);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    setSent(true);
  }

  return (
    <section id="waitlist" className="section bg-white">
      <div className="wrap">
        <div className="sheet sheet--plain mx-auto max-w-3xl bg-burgundy px-6 py-10 text-center text-white sm:px-12 sm:py-14">
          <h2 className="section-title">
            {waitlist.headingLead}
            <span className="inline-block -rotate-1 font-hand text-[1.15em] font-bold">
              {waitlist.headingMarked}
            </span>
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-white/80">
            {waitlist.sub}
          </p>

          {sent ? (
            <div className="mt-8 flex flex-col items-center gap-3" role="status">
              <PenMark variant="tick" className="h-8 w-8" stroke="#fef0f0" />
              <p className="text-lg font-medium">{waitlist.success}</p>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="mx-auto mt-8 flex max-w-lg flex-col gap-3 sm:flex-row"
            >
              <label htmlFor="waitlist-email" className="sr-only">
                {waitlist.emailLabel}
              </label>
              <input
                id="waitlist-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder={waitlist.emailPlaceholder}
                className="field flex-1"
              />
              <button type="submit" className="btn btn-on-dark">
                {waitlist.cta}
              </button>
            </form>
          )}

          <p className="mt-4 text-sm text-white/75">{waitlist.note}</p>
        </div>
      </div>
    </section>
  );
}
