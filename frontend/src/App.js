import React from "react";
import { BrowserRouter as Router, Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import "./App.css";
import { AuthProvider, useAuth } from "./auth";
import About from "./pages/About";
import DreamDetail from "./pages/DreamDetail";
import DreamFeed from "./pages/DreamFeed";
import DreamForm from "./pages/DreamForm";
import Login from "./pages/Login";
import Signup from "./pages/Signup";

function Header() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <header className="site-header">
      <Link to="/" className="brand">
        <span className="brand-moon" aria-hidden="true">☾</span> Dream-o-pedia
      </Link>
      <nav className="site-nav">
        <NavLink to="/" end>Explore</NavLink>
        <NavLink to="/publish">Publish a dream</NavLink>
        {user && <NavLink to="/my-dreams">My dreams</NavLink>}
        <NavLink to="/about">About</NavLink>
        {user ? (
          <>
            <span className="nav-user">@{user.username}</span>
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

function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <p className="muted center">Loading…</p>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

function NotFound() {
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
        <main className="container">
          <Routes>
            <Route path="/" element={<DreamFeed />} />
            <Route path="/my-dreams" element={<RequireAuth><DreamFeed mine /></RequireAuth>} />
            <Route path="/dreams/:id" element={<DreamDetail />} />
            <Route path="/dreams/:id/edit" element={<RequireAuth><DreamForm /></RequireAuth>} />
            <Route path="/publish" element={<RequireAuth><DreamForm /></RequireAuth>} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/about" element={<About />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </main>
        <footer className="site-footer">
          Dream-o-pedia · a community dream journal for dream science
        </footer>
      </Router>
    </AuthProvider>
  );
}

export default App;
