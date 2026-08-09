/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_FORMSPREE_ID?: string;
  readonly VITE_FORM_ENDPOINT?: string;
  /** Baidu Tongji HM id (hm.js?XXXX) */
  readonly VITE_BAIDU_HM_ID?: string;
  /** Baidu search-ads AGL production token */
  readonly VITE_BAIDU_CONVERT_TOKEN?: string;
  /** Baidu site verification meta content */
  readonly VITE_BAIDU_SITE_VERIFY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
