import React from "react";
import { Link } from "react-router-dom";
import site from "../siteConfig";
import { usePageTitle } from "../seo";

export default function Terms() {
  usePageTitle("Terms of Use");
  const email = <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>;
  return (
    <article className="card prose legal">
      <h1>Terms of Use</h1>
      <p className="muted">Effective {site.effectiveDate}</p>

      <p>
        These terms apply when you use {site.siteName}, which is run by {site.operatorName}.
        By creating an account or using the site, you agree to them. Please also read our{" "}
        <Link to="/privacy">Privacy Policy</Link>, which explains how we handle your data.
      </p>

      <h2>1. Who can join</h2>
      <p>
        Anyone can read public dreams. To create an account and post, you must be 18 or older
        and give accurate information when signing up, including your date of birth. One account
        per person, please. Keep your password secret; you're responsible for activity on your
        account.
      </p>

      <h2 id="guidelines">2. Community guidelines</h2>
      <ul>
        <li>Share your own dreams, honestly and in your own words.</li>
        <li>Be kind. Dreams can be personal and strange; no mocking, harassment or hate.</li>
        <li>Don't include real people's full names, contact details or other identifying information.</li>
        <li>Mark disturbing dreams as nightmares and avoid gratuitous detail.</li>
        <li>No sexual content involving minors, in any form. It is removed and reported to the authorities.</li>
        <li>Nothing illegal, no spam, advertising, or impersonation.</li>
        <li>Don't try to work out who posted an anonymous dream, or to collect other users' data.</li>
      </ul>

      <h2>3. Your content</h2>
      <p>
        You keep ownership of the dreams you post. By posting, you give {site.siteName} a
        non-exclusive, royalty-free licence to store, display and distribute your content on
        the site according to the visibility you choose. For dreams you allow for research,
        you also permit us to use and share them in de-identified form for research, as
        described in the Privacy Policy. You can delete your content at any time; this ends
        the licence for future use, except for de-identified copies already shared for research.
      </p>
      <p>You confirm you have the right to post what you share and that it doesn't break these terms or the law.</p>

      <h2>4. Moderation</h2>
      <p>
        We may review, hide or remove content, and suspend or delete accounts, that break these
        terms or the law, or put others at risk. Where reasonable, we will tell you why.
      </p>

      <h2>5. Not professional advice</h2>
      <p>
        Content on {site.siteName}, including dream interpretations by other users, is not
        medical, psychological or other professional advice. If your dreams or sleep are
        distressing you, please talk to a doctor or mental health professional.
      </p>

      <h2>6. The service</h2>
      <p>
        {site.siteName} is provided "as is". We work to keep it running and your data safe, but
        we can't promise it will always be available or error-free, and we may change or end
        features. To the extent the law allows, we are not liable for indirect losses arising
        from your use of the site.
      </p>

      <h2>7. Ending your use</h2>
      <p>
        You can delete your account at any time from your <Link to="/account">Account</Link> page.
        Sections 3 (for research copies already shared), 5 and 6 continue to apply after that.
      </p>

      <h2>8. Changes and law</h2>
      <p>
        We may update these terms and will tell you before important changes take effect. These
        terms are governed by the laws of {site.country}, and the courts in {site.governingCity}{" "}
        have jurisdiction.
      </p>

      <h2>9. Contact</h2>
      <p>Questions or reports: {email}</p>
    </article>
  );
}
