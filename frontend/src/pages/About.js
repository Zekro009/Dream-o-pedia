import React from "react";
import { Link } from "react-router-dom";

export default function About() {
  return (
    <article className="card prose">
      <h1>About Dream-o-pedia</h1>
      <p>
        Everyone dreams, but we rarely get to hear each other's dreams. Dream-o-pedia is a
        place to write yours down, read what others dream about, and notice the patterns we
        share: flying, falling, being chased, the old school corridors, the strange people
        who feel familiar.
      </p>

      <h2>How it works</h2>
      <ul>
        <li>Anyone can read and explore dreams. No account needed.</li>
        <li>Members (18+) post under a pen name, never their real name.</li>
        <li>Add as much or as little detail as you like: when you slept, how vivid the dream was, what you felt.</li>
        <li>Each dream can be public, anonymous or private.</li>
        <li>Search and filter by type, emotion or tag to find dreams like yours.</li>
      </ul>

      <h2>Your privacy</h2>
      <p>
        Other users never see your email or personal details, and there are no public profiles.
        The full details of what we collect, who can see it and how dreams may help dream
        research are in our <Link to="/privacy">Privacy Policy</Link>.
      </p>

      <h2>Community guidelines</h2>
      <p>
        Be kind, share your own dreams, and keep other people's identities out of them. The
        full guidelines are in our <Link to="/terms#guidelines">Terms of Use</Link>.
      </p>

      <p>
        <Link to="/" className="button">Start exploring</Link>
      </p>
    </article>
  );
}
