import { useEffect } from 'react';
import {
  COMPANY_NAME,
  CONTACT_ADDRESS,
  CONTACT_EMAIL,
  CONTACT_PHONE,
  SITE_URL,
} from '../data/contact';

const SCRIPT_ID = 'zhanji-org-jsonld';

/** Organization structured data for crawlers / ad reviewers. */
export default function OrganizationJsonLd() {
  useEffect(() => {
    const data = {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: '展吉包装',
      legalName: COMPANY_NAME,
      url: SITE_URL,
      telephone: `+86-${CONTACT_PHONE}`,
      email: CONTACT_EMAIL,
      address: {
        '@type': 'PostalAddress',
        streetAddress: CONTACT_ADDRESS,
        addressLocality: '上海市',
        addressRegion: '上海市',
        addressCountry: 'CN',
      },
    };

    let el = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
    if (!el) {
      el = document.createElement('script');
      el.id = SCRIPT_ID;
      el.type = 'application/ld+json';
      document.head.appendChild(el);
    }
    el.textContent = JSON.stringify(data);
  }, []);

  return null;
}
