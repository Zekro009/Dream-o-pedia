import React from "react";
import { Link } from "react-router-dom";

export default function About() {
  return (
    <article className="card prose">
      <h1>About Dream-o-pedia</h1>
      <p>
        Dreams are one of the most common human experiences and one of the least understood.
        Dream-o-pedia is a community where people share their dreams, and an open, growing
        record that can help dream science.
      </p>

      <h2>How it works</h2>
      <ul>
        <li>Anyone can read and explore dreams. No account needed.</li>
        <li>Members (18+) post under a pen name, never their real name, and can publish dreams with details like when they slept, how vivid the dream was and what they felt.</li>
        <li>Each dream can be public, anonymous or private.</li>
        <li>You choose, per dream, whether it can be included in an anonymised research dataset.</li>
      </ul>

      <h2>Your privacy</h2>
      <p>
        You don't need an account to read, so readers are completely anonymous. Members
        post under a pen name, and there are no public profiles or follower lists: nobody
        can click your name to browse everything you've posted. Other users never see your
        email, date of birth or other profile details.
      </p>
      <p>
        <strong>What the Dream-o-pedia team can see:</strong> anonymous and private dreams
        are hidden from other users, but they stay linked to your account, and a small team
        running the site can see who posted them. We use this for moderation, and so that
        your dreams can be studied together over time in research.
      </p>
      <p>
        <strong>Research data:</strong> only dreams you opt in are included. Each person
        appears under a random ID, never their pen name, email or exact date of birth, with
        coarse details like an age range, gender and country. You can edit or delete your
        dreams, or change your research choice, at any time.
      </p>

      <h2 id="guidelines">Community guidelines</h2>
      <ul>
        <li>Share your own dreams, honestly and in your own words.</li>
        <li>Be kind. Dreams can be personal and strange; no mocking, harassment or hate.</li>
        <li>Don't include real people's full names, addresses or other identifying details.</li>
        <li>Use the nightmare tag and avoid gratuitous detail for disturbing content.</li>
        <li>No sexual content involving minors, in any form. Such content is removed and reported.</li>
        <li>Don't post anything illegal, spam or advertising.</li>
      </ul>

      <p>
        <Link to="/" className="button">Start exploring</Link>
      </p>
    </article>
  );
}
