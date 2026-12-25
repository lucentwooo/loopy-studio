// Project links in one place. Set REPO_URL to the public repository; while it is empty, links to it stay hidden.
export const REPO_URL: string = 'https://github.com/lucentwooo/loopy-studio';

/** New-issue page on the repo, prefilled. Null until REPO_URL is set. */
export const newIssueUrl = (title: string, body = '') =>
  REPO_URL ? `${REPO_URL}/issues/new?${new URLSearchParams({ title, ...(body ? { body } : {}) })}` : null;
