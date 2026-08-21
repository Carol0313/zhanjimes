const STORAGE_KEY = 'zhanji_lead_attribution';

const ATTRIBUTION_KEYS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'bd_vid',
] as const;

export type LeadAttribution = {
  landing_page: string;
  referrer: string;
  captured_at: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_term: string;
  utm_content: string;
  bd_vid: string;
};

function readStored(): LeadAttribution | null {
  try {
    const value = sessionStorage.getItem(STORAGE_KEY);
    return value ? (JSON.parse(value) as LeadAttribution) : null;
  } catch {
    return null;
  }
}

export function captureLeadAttribution(): LeadAttribution {
  const stored = readStored();
  if (stored) return stored;

  const params = new URLSearchParams(window.location.search);
  const attribution = {
    landing_page: `${window.location.pathname}${window.location.search}`,
    referrer: document.referrer || 'direct',
    captured_at: new Date().toISOString(),
    ...Object.fromEntries(ATTRIBUTION_KEYS.map((key) => [key, params.get(key) || ''])),
  } as LeadAttribution;

  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(attribution));
  } catch {
    // Attribution must never block the inquiry flow.
  }
  return attribution;
}

export function getLeadAttribution() {
  const attribution = captureLeadAttribution();
  const params = new URLSearchParams(window.location.search);
  return {
    ...attribution,
    submitted_page: `${window.location.pathname}${window.location.search}`,
    inquiry_context: params.get('inquiry') || '',
  };
}
