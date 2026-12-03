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

function Header() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <header className="site-header">
      <Link to="/" className="brand">
        <span className="brand-moon" aria-hidden="true">☾</span> Dream-o-pedia
      </Link>
      <nav className="site-nav">
        <NavLink to="/" end>Dreams</NavLink>
        <NavLink to="/themes">Themes</NavLink>
        <NavLink to="/forum">Discussions</NavLink>
        <NavLink to="/publish">Publish a dream</NavLink>
        {user && <NavLink to="/my-dreams">My dreams</NavLink>}
        <NavLink to="/about">About</NavLink>
        {user ? (
          <>
            <NavLink to="/account" className="nav-user">@{user.username}</NavLink>
            <button className="link-button" onClick={() => logout().then(() => navigate("/"))}>
              Log out
            </button>
          </>
        ) : (
          <>
            <NavLink to="/login">Log in</NavLink>
            <Link to="/signup" className="button button-small">Sign up</Link>
          </>
        )}
      </nav>
    </header>
  );
}

function WakingUpNotice() {
  const [slow, setSlow] = useState(false);
  useEffect(() => onSlowRequests(setSlow), []);
  if (!slow) return null;
  return (
    <div className="waking-up" role="status">
      <span className="waking-moon" aria-hidden="true">☾</span>
      The dream server is waking up. This can take up to a minute after a quiet spell…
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
    <div className="card center">
      <h1>Lost in a dream</h1>
      <p>This page doesn't exist.</p>
      <Link to="/" className="button">Back to Explore</Link>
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
            <Route path="/account" element={<RequireAuth><Account /></RequireAuth>} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </main>
        <footer className="site-footer">
          <span>Dream-o-pedia · a community dream journal</span>
          <nav>
            <Link to="/about">About</Link>
            <Link to="/privacy">Privacy Policy</Link>
            <Link to="/terms">Terms of Use</Link>
            {site.supportUrl && (
              <a href={site.supportUrl} target="_blank" rel="noopener noreferrer">☕ Support Dream-o-pedia</a>
            )}
          </nav>
        </footer>
      </Router>
    </AuthProvider>
  );
}

export default App;
