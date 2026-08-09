import { Outlet } from 'react-router';
import Navbar from '../sections/Navbar';
import Footer from '../sections/Footer';
import ChatBot from '../sections/ChatBot';
import ScrollToTop from './ScrollToTop';
import BaiduTracking from './BaiduTracking';

export default function Layout() {
  return (
    <div className="min-h-screen flex flex-col">
      <ScrollToTop />
      <BaiduTracking />
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <ChatBot />
    </div>
  );
}
