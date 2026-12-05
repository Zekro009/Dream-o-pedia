import React from "react";
import { Link } from "react-router-dom";
import site from "../siteConfig";
import { usePageTitle } from "../seo";

export default function Privacy() {
  usePageTitle("Privacy Policy");
  const email = <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>;
  return (
    <article className="card prose legal">
      <h1>Privacy Policy</h1>
      <p className="muted">Effective {site.effectiveDate}</p>

      <p>
        {site.siteName} is a community where people share and read dreams. It is run by{" "}
        {site.operatorName} ("we", "us"). This policy explains what personal data we collect,
        why, who can see it, and the choices and rights you have. If anything is unclear,
        contact us at {email}.
      </p>

      <h2>1. Summary</h2>
      <ul>
        <li>You can read dreams without an account. We don't collect personal data from readers beyond basic technical logs.</li>
        <li>Members post under a pen name. Other users never see your email, date of birth or optional details.</li>
        <li>We, the people running the site, can see which account posted each dream, including anonymous and private ones.</li>
        <li>With your permission, set separately for each dream, we use dreams for dream research in a form that does not identify you.</li>
        <li>We do not sell your personal data.</li>
        <li>You can edit or delete your dreams, change your research choices, and delete your account at any time.</li>
      </ul>

      <h2>2. What we collect</h2>
      <p><strong>When you create an account:</strong></p>
      <ul>
        <li>Pen name (shown publicly unless you post anonymously)</li>
        <li>Email address (private; used for your login and important messages about your account)</li>
        <li>Password (stored only in scrambled, "hashed" form; we can't read it)</li>
        <li>Date of birth (private; used to confirm you are 18 or older and, in coarse form, for research)</li>
        <li>Optional: gender, country and a short description such as your sleep habits</li>
      </ul>
      <p><strong>When you post a dream:</strong> the text of the dream and any details you add, such as the date, sleep and wake times, sleep quality, whether it was lucid, a nightmare or recurring, vividness, emotions and tags, along with your privacy and research choices.</p>
      <p><strong>Voice typing, Tidy up and Translate:</strong> if you use <em>Speak your dream</em>, your browser turns your speech into text using its own speech service (Google in Chrome, Apple in Safari), under that company's privacy terms. We receive only the resulting text, and only if you publish it; we never receive or store audio. <em>Tidy up text</em> and the <em>Translate</em> buttons run entirely on your device and send nothing to us or anyone else. If you use your browser's own page translation instead, your browser's provider handles that under its own terms.</p>
      <p><strong>Automatically:</strong> a login token stored in your browser so you stay signed in, and standard server logs (such as IP address, browser type and the pages requested) kept for security and troubleshooting.</p>
      <p>Dreams can contain sensitive information about you or others, such as health, sexuality or beliefs. Please only share what you are comfortable sharing, and avoid including real names or details that identify other people.</p>

      <h2>3. Why we use it</h2>
      <ul>
        <li><strong>To run the site:</strong> create your account, show your dreams as you choose, and keep you signed in.</li>
        <li><strong>Safety and moderation:</strong> confirm members are 18 or older, enforce the <Link to="/terms">Terms of Use</Link>, and investigate abuse.</li>
        <li><strong>Research</strong> (only with your permission; see section 5).</li>
        <li><strong>Improving the site:</strong> understanding how features are used, using aggregate figures such as the number of dreams posted.</li>
        <li><strong>Legal obligations:</strong> responding to lawful requests from authorities.</li>
      </ul>
      <p>We do not use your data for advertising, and we don't let third parties track you on this site.</p>

      <h2>4. Who can see what</h2>
      <table>
        <thead>
          <tr><th></th><th>Other users and visitors</th><th>Site team</th></tr>
        </thead>
        <tbody>
          <tr><td>Public dream</td><td>Dream and your pen name</td><td>Yes</td></tr>
          <tr><td>Anonymous dream</td><td>Dream only, no pen name</td><td>Yes, including who posted it</td></tr>
          <tr><td>Private dream</td><td>Nothing</td><td>Yes, for moderation and (with permission) research</td></tr>
          <tr><td>Email, date of birth, optional details</td><td>Never</td><td>Yes</td></tr>
        </tbody>
      </table>
      <p>The site team is limited to the people who run and moderate {site.siteName}. We don't publish profiles or lists of what a given member has posted.</p>

      <h2>5. Dream research</h2>
      <p>
        {site.siteName} hopes to contribute to the scientific understanding of dreams. When you
        publish a dream, we ask whether it may be used for research, and you choose yes or no.
        Your answer doesn't affect anything else, and you can change it later by editing the dream.
      </p>
      <p>For dreams you allow:</p>
      <ul>
        <li>We may analyse them ourselves and share research datasets with researchers and institutions studying dreams.</li>
        <li>In any dataset, you appear only under a random ID, so your dreams can be studied together over time. We never include your pen name, email, exact date of birth or IP address. We may include coarse details: an age range (such as 25–34), gender and country.</li>
        <li>Researchers we share data with must agree not to try to identify anyone.</li>
        <li>We may publish aggregate findings, such as how common lucid dreams are, which never identify individuals.</li>
      </ul>
      <p>
        If you withdraw permission or delete a dream, it will be left out of all future
        datasets. Copies already shared in de-identified form can't be traced back to you, so
        they can't be recalled.
      </p>

      <h2>6. Sharing</h2>
      <p>We do not sell your personal data. We share it only:</p>
      <ul>
        <li>with service providers who host and run the site for us (our hosting, database and email-sending providers), under contracts that let them use it only to provide that service. For example, your email address is passed to our email provider when we send you a password-reset link. Their servers may be located outside India;</li>
        <li>as de-identified research data, as described in section 5;</li>
        <li>when required by law, or to protect someone's safety.</li>
      </ul>

      <h2>7. How long we keep it</h2>
      <p>
        We keep your account and dreams until you delete them. When you delete a dream or your
        account, it is removed from the site straight away and from backups within 30 days.
        Server logs are kept for up to 90 days. We may keep the minimum needed for longer if
        the law requires it.
      </p>

      <h2>8. Your rights</h2>
      <p>You can:</p>
      <ul>
        <li>see and correct your information on your <Link to="/account">Account</Link> page;</li>
        <li>edit or delete any dream, and change its privacy or research setting;</li>
        <li>delete your account and all your dreams from the Account page;</li>
        <li>withdraw consent you've given, as easily as you gave it;</li>
        <li>ask for a summary of the personal data we hold about you, and with whom we've shared it, by emailing {email};</li>
        <li>nominate someone to exercise these rights on your behalf if you die or become unable to;</li>
        <li>raise a complaint with us at {email}. We will reply within 30 days. If you're not satisfied, you can complain to the Data Protection Board of India.</li>
      </ul>

      <h2>9. Age limit</h2>
      <p>
        You must be 18 or older to create an account. We don't knowingly collect personal data
        from anyone under 18. If we learn that an account belongs to someone under 18, we will
        delete it.
      </p>

      <h2>10. Security</h2>
      <p>
        We use reasonable safeguards, including encrypted connections, hashed passwords and
        limited staff access. No system is perfectly secure. If a breach affects your personal
        data, we will tell you and the authorities as the law requires.
      </p>

      <h2>11. Changes</h2>
      <p>
        If we change this policy in a way that matters, such as a new use of your data, we will
        tell you on the site or by email before the change takes effect, and ask for your
        consent again where required.
      </p>

      <h2>12. Contact</h2>
      <p>Privacy questions, requests and complaints: {email}</p>
    </article>
  );
}
