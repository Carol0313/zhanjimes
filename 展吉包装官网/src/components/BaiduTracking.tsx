import { useEffect } from 'react';
import { useLocation } from 'react-router';
import {
  applyBaiduSiteVerify,
  initBaiduConvert,
  initBaiduHm,
  trackPageview,
} from '../lib/baiduTracking';
import { captureLeadAttribution } from '../lib/leadAttribution';

const HM_ID = (import.meta.env.VITE_BAIDU_HM_ID as string | undefined)?.trim() || '';
const CONVERT_TOKEN =
  (import.meta.env.VITE_BAIDU_CONVERT_TOKEN as string | undefined)?.trim() || '';
const SITE_VERIFY =
  (import.meta.env.VITE_BAIDU_SITE_VERIFY as string | undefined)?.trim() || '';
let initialPageviewHandled = false;

/**
 * Mounts Baidu scripts once and reports SPA route changes to Tongji.
 */
export default function BaiduTracking() {
  const location = useLocation();

  useEffect(() => {
    applyBaiduSiteVerify(SITE_VERIFY);
    initBaiduHm(HM_ID);
    initBaiduConvert(CONVERT_TOKEN);
    captureLeadAttribution();
  }, []);

  useEffect(() => {
    if (!HM_ID) return;
    // hm.js records the initial page view; only report later SPA navigations.
    if (!initialPageviewHandled) {
      initialPageviewHandled = true;
      return;
    }
    const path = `${location.pathname}${location.search}`;
    trackPageview(path);
  }, [location.pathname, location.search]);

  return null;
}
