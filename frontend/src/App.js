import React, { useEffect, useState } from "react";
import { onSlowRequests } from "./api";
import site from "./siteConfig";
import { usePageTitle } from "./seo";
import { BrowserRouter as Router, Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import "./App.css";
import { AuthProvider, useAuth } from "./auth";
import About from "./pages/About";
import Account from "./pages/Account";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import DreamDetail from "./pages/DreamDetail";
import DreamFeed from "./pages/DreamFeed";
import DreamForm from "./pages/DreamForm";
import Forum from "./pages/Forum";
import Login from "./pages/Login";
import NewThread from "./pages/NewThread";
import Privacy from "./pages/Privacy";
import Signup from "./pages/Signup";
import Terms from "./pages/Terms";
import ThreadPage from "./pages/ThreadPage";
import Themes from "./pages/Themes";

export function Moon({ size = 22 }) {
  // The Dream-o-pedia crescent, same shape as the site icon.
  return (
    <svg className="moon-mark" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M15.5 2.6A9.6 9.6 0 1 0 21.4 18 8 8 0 0 1 15.5 2.6Z" fill="currentColor" />
    </svg>
  );
}

function Header() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link to="/" className="brand" aria-label="Dream-o-pedia home">
          <Moon /> <span>Dream-o-pedia</span>
        </Link>
        <nav className="site-nav" aria-label="Main">
          <NavLink to="/" end>Dreams</NavLink>
          <NavLink to="/themes">Themes</NavLink>
          <NavLink to="/forum">Discussions</NavLink>
          {user && <NavLink to="/my-dreams">My dreams</NavLink>}
          <NavLink to="/about">About</NavLink>
        </nav>
        <div className="header-actions">
          {user ? (
            <>
              <NavLink to="/account" className="nav-user">@{user.username}</NavLink>
              <button className="link-button hide-mobile" onClick={() => logout().then(() => navigate("/"))}>
                Log out
              </button>
            </>
          ) : (
            <NavLink to="/login" className="nav-login">Log in</NavLink>
          )}
          <Link to="/publish" className="button button-small">Share a dream</Link>
        </div>
      </div>
    </header>
  );
}

function TabBar() {
  const { user } = useAuth();
  return (
    <nav className="tab-bar" aria-label="Main">
      <NavLink to="/" end><TabIcon name="dreams" />Dreams</NavLink>
      <NavLink to="/themes"><TabIcon name="themes" />Themes</NavLink>
      <NavLink to="/publish" className="tab-share"><TabIcon name="share" />Share</NavLink>
      <NavLink to="/forum"><TabIcon name="discuss" />Discuss</NavLink>
      <NavLink to={user ? "/me" : "/login"}><TabIcon name="me" />{user ? "Me" : "Log in"}</NavLink>
    </nav>
  );
}

function TabIcon({ name }) {
  const paths = {
    dreams: "M4 5.5C4 4.7 4.7 4 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5v-13ZM13 4h5.5c.8 0 1.5.7 1.5 1.5v13c0 .8-.7 1.5-1.5 1.5H13V4Z",
    themes: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
    share: "M12 5v14M5 12h14",
    discuss: "M4 5h16v10H9l-5 4V5Z",
    me: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8c0-3.3 3.1-6 7-6s7 2.7 7 6",
  };
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none"
      stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}

function MePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  usePageTitle("Me");
  return (
    <div className="me-page">
      <h1>@{user.username}</h1>
      <nav className="me-links">
        <Link to="/my-dreams">My dreams</Link>
        <Link to="/account">Account and password</Link>
        <Link to="/about">About Dream-o-pedia</Link>
        <Link to="/privacy">Privacy Policy</Link>
        <Link to="/terms">Terms of Use</Link>
        {site.supportUrl && <a href={site.supportUrl} target="_blank" rel="noopener noreferrer">Support Dream-o-pedia</a>}
      </nav>
      <button className="button button-ghost" onClick={() => logout().then(() => navigate("/"))}>Log out</button>
    </div>
  );
}

function WakingUpNotice() {
  const [slow, setSlow] = useState(false);
  useEffect(() => onSlowRequests(setSlow), []);
  if (!slow) return null;
  return (
    <div className="waking-up" role="status">
      <span className="waking-moon"><Moon size={18} /></span>
      Waking up the dream server. After a quiet spell this takes up to a minute.
    </div>
  );
}

function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <p className="muted center">Loading…</p>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

function NotFound() {
  usePageTitle("Page not found");
  return (
    <div className="empty-state">
      <h1>This page drifted off</h1>
      <p>The link may be old, or the dream was deleted.</p>
      <Link to="/" className="button">Go to the dreams</Link>
    </div>
  );
}

function App() {
  return (
    <AuthProvider>
      <Router>
        <Header />
        <WakingUpNotice />
        <main className="container">
          <Routes>
            <Route path="/" element={<DreamFeed />} />
            <Route path="/my-dreams" element={<RequireAuth><DreamFeed mine /></RequireAuth>} />
            <Route path="/dreams/:id" element={<DreamDetail />} />
            <Route path="/dreams/:id/edit" element={<RequireAuth><DreamForm /></RequireAuth>} />
            <Route path="/publish" element={<RequireAuth><DreamForm /></RequireAuth>} />
            <Route path="/themes" element={<Themes />} />
            <Route path="/forum" element={<Forum />} />
            <Route path="/forum/new" element={<RequireAuth><NewThread /></RequireAuth>} />
            <Route path="/forum/t/:id" element={<ThreadPage />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password/:uid/:token" element={<ResetPassword />} />
            <Route path="/about" element={<About />} />
            <Route path="/me" element={<RequireAuth><MePage /></RequireAuth>} />
            <Route path="/account" element={<RequireAuth><Account /></RequireAuth>} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </main>
        <footer className="site-footer">
          <p className="footer-brand"><Moon size={16} /> Dream-o-pedia, a shared dream journal</p>
          <nav>
            <Link to="/about">About</Link>
            <Link to="/privacy">Privacy Policy</Link>
            <Link to="/terms">Terms of Use</Link>
            {site.supportUrl && (
              <a href={site.supportUrl} target="_blank" rel="noopener noreferrer">Support Dream-o-pedia</a>
            )}
          </nav>
        </footer>
        <TabBar />
      </Router>
    </AuthProvider>
  );
}

export default App;
