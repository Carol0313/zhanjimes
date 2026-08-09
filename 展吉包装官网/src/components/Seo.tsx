import { useEffect } from 'react';

const SITE_URL = 'https://www.zhanjipacks.com';
const DEFAULT_TITLE = '展吉包装 - 精品灰板裱糊盒定制专家 | 上海礼盒包装厂';
const DEFAULT_DESC =
  '展吉包装成立于2012年，专注精品灰板裱糊包装盒定制15年。主营纪念品礼盒、端午礼盒、化妆品礼盒、保健品礼盒等。从设计到生产一站式服务，上海青浦包装厂。';

type SeoProps = {
  title?: string;
  description?: string;
  path?: string;
  image?: string;
  noindex?: boolean;
};

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLink(rel: string, href: string) {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export default function Seo({
  title = DEFAULT_TITLE,
  description = DEFAULT_DESC,
  path = '/',
  image = `${SITE_URL}/og-image.webp`,
  noindex = false,
}: SeoProps) {
  useEffect(() => {
    const url = `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
    document.title = title;
    upsertMeta('name', 'description', description);
    upsertMeta('name', 'robots', noindex ? 'noindex,nofollow' : 'index,follow');
    upsertLink('canonical', url);

    upsertMeta('property', 'og:type', 'website');
    upsertMeta('property', 'og:site_name', '展吉包装');
    upsertMeta('property', 'og:locale', 'zh_CN');
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:url', url);
    upsertMeta('property', 'og:image', image);

    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', description);
    upsertMeta('name', 'twitter:image', image);
  }, [title, description, path, image, noindex]);

  return null;
}

export { SITE_URL, DEFAULT_TITLE, DEFAULT_DESC };
