import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Layout from './components/layout/Layout';
import ScrollToTop from './components/common/ScrollToTop';

import Home from './pages/Home';
import About from './pages/About';
import Communities from './pages/Communities';
import CommunityDetails from './pages/CommunityDetails';
import PeoplesVoice from './pages/PeoplesVoice';
import IndiaNetwork from './pages/IndiaNetwork';
import Events from './pages/Events';
import Reports from './pages/Reports';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import LeadershipIdeas from './pages/LeadershipIdeas';
import Admin from './pages/Admin';

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        {/* Pages with Navbar + Footer layout */}
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/communities" element={<Communities />} />
          <Route path="/community/:id" element={<CommunityDetails />} />
          <Route path="/peoples-voice" element={<PeoplesVoice />} />
          <Route path="/india-network" element={<IndiaNetwork />} />
          <Route path="/events" element={<Events />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/leadership" element={<LeadershipIdeas />} />
          <Route path="/admin" element={<Admin />} />
        </Route>

        {/* Standalone pages (no nav/footer) */}
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Routes>
    </BrowserRouter>
  );
}
