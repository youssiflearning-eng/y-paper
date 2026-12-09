import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { catalogueGeneratedAt, catalogueSource } from "@/lib/catalogue";

export const metadata: Metadata = {
  title: "Terms & sources — y-Paper",
  description:
    "Where the past papers come from, who owns them, what y-Paper stores about you, and what the credits mean.",
};

const UPDATED = "9 December 2026";

export default function TermsPage() {
  return (
    <main className="legal" id="main">
      <header className="legal__bar">
        <Link href="/" aria-label="y-Paper home">
          <Logo height={30} />
        </Link>
        <Link href="/" className="legal__back">
          Back to y-Paper
        </Link>
      </header>

      <div className="shell legal__body">
        <p className="ink-label">the small print</p>
        <h1 className="legal__title">Terms, sources and copyright</h1>
        <p className="legal__lede">
          Straight answers about whose papers these are, what happens to your writing, and what the credits mean.
          Last updated {UPDATED}.
        </p>

        <section className="legal__section" id="papers">
          <h2>Past papers come from Physics &amp; Maths Tutor</h2>
          <p>
            Every past paper and mark scheme in this app is hosted by{" "}
            <a href="https://www.physicsandmathstutor.com" target="_blank" rel="noopener noreferrer">
              Physics &amp; Maths Tutor (PMT)
            </a>
            , at <span className="legal__mono">pmt.physicsandmathstutor.com</span>. y-Paper does not copy, store or
            re-publish any of those files: it links to the address PMT publishes, and streams it into the reader so the
            paper opens inside the app rather than in another tab.
          </p>
          <p>
            <b>All PDFs shown here are the property of PMT and of Cambridge International.</b> The papers, the mark
            schemes and the question text remain under the copyright of PMT, Cambridge International Assessment
            (formerly Cambridge International Examinations / UCLES) and their licensors. y-Paper claims no ownership of,
            and no rights in, that material. It is shown to you for your own study and revision only. You may not
            redistribute it, sell it, upload it elsewhere, or use it commercially.
          </p>
          <p>
            y-Paper is not affiliated with, endorsed by, or sponsored by Physics &amp; Maths Tutor or by Cambridge
            International Assessment. If PMT removes or moves a file, y-Paper stops offering it: the reader says the
            file is no longer available rather than showing something else in its place.
          </p>
          <p>
            y-Paper links only to hosts that publish a paper openly. A site that keeps its files behind an unlock or a
            password is not scraped and not linked.
          </p>
          <p>
            The list of papers is read from PMT&rsquo;s own listings
            {catalogueSource === "pmt" && catalogueGeneratedAt ? ` (last read ${catalogueGeneratedAt})` : ""}. A paper
            appears in the catalogue only if its file could be reached when that list was built, so what you see is
            what actually opens. The listing is read again on every build, so a new exam series is added as soon as PMT
            publishes it; the newest series in the catalogue right now is the most recent one they have posted.
          </p>
        </section>

        <section className="legal__section" id="account">
          <h2>Your account and your writing</h2>
          <p>
            You sign in with Google. y-Paper keeps the name, email address and profile photo Google returns, so the app
            can show you who you are signed in as. Nothing else is asked of you and no password is stored.
          </p>
          <p>
            Your pages, your written answers and your marks are stored in your own account in Google Cloud Firestore,
            under a record only your account can read or write. They are saved as you write, they survive closing the
            browser, and they are invisible to other accounts.
          </p>
          <p>
            You can delete a page at any time from the page itself, and it is removed from your account. If you want
            everything removed, ask and it will be done.
          </p>
        </section>

        <section className="legal__section" id="credits">
          <h2>Credits</h2>
          <p>
            Every account gets 5 credits a day, resetting at midnight in your own time zone. One credit is spent when a
            page is actually marked, and only after a result comes back. A page that fails to mark costs nothing.
            Credits cannot be bought, transferred or refunded.
          </p>
          <p>
            Marking is done by y-Paper&rsquo;s AI reading your page as an image — handwriting and typed answers alike — and
            comparing it with the mark scheme Cambridge published for that paper, which is read from the paper&rsquo;s own
            mark scheme file at the moment of marking. When a scheme cannot be read (a scan with no text layer, or a
            paper with no scheme linked) the app marks against examiner-style points and says so on your corrections. It is a study aid: it is not Cambridge, it is not an official result, and it cannot be used to
            appeal a grade.
          </p>
        </section>

        <section className="legal__section" id="use">
          <h2>Using y-Paper fairly</h2>
          <p>
            Do not use y-Paper to pass someone else&rsquo;s work off as your own, to scrape the paper list, or to push
            traffic at the papers without going through the reader. The app is offered as it is, without warranty, and
            may change or stop.
          </p>
        </section>

        <section className="legal__section" id="contact">
          <h2>Contact</h2>
          <p>
            Anything at all, including a paper that will not open or a copyright holder asking for a link to be removed:{" "}
            <a href="mailto:hello@y-paper.app">hello@y-paper.app</a>. Removal requests are actioned first.
          </p>
        </section>

        <footer className="legal__foot">
          <Link href="/" className="btn btn-solid">
            Back to y-Paper
          </Link>
          <p className="small muted">
            Papers and mark schemes © Physics &amp; Maths Tutor and Cambridge International. Used here by link only.
          </p>
        </footer>
      </div>
    </main>
  );
}
