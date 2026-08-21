const REQUEST_TIMEOUT_MS = 12_000;

export class LeadSubmissionError extends Error {
  readonly kind: 'offline' | 'timeout' | 'rate_limit' | 'server';

  constructor(message: string, kind: 'offline' | 'timeout' | 'rate_limit' | 'server') {
    super(message);
    this.kind = kind;
  }
}

export async function submitLead(endpoint: string, payload: Record<string, string>) {
  if (!navigator.onLine) {
    throw new LeadSubmissionError('当前网络不可用，表单内容已保留。', 'offline');
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (response.status === 429) {
      throw new LeadSubmissionError('提交较频繁，请稍后再试。', 'rate_limit');
    }
    if (!response.ok) {
      throw new LeadSubmissionError(`提交服务暂时不可用（${response.status}）。`, 'server');
    }
  } catch (error) {
    if (error instanceof LeadSubmissionError) throw error;
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new LeadSubmissionError('暂未确认是否送达，表单内容已保留，请稍后重试。', 'timeout');
    }
    throw new LeadSubmissionError('网络提交失败，表单内容已保留。', 'server');
  } finally {
    window.clearTimeout(timeout);
  }
}
