import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import styles from './styles.module.css';

/**
 * Copy a prompt with the page's Markdown, then let the reader paste it into
 * their chosen assistant. Chat-provider query parameters are not a reliable
 * prompt transfer: these links deliberately open ordinary new-chat pages.
 */

type CopyState = 'idle' | 'copied' | 'manual' | 'error';
type CopyKind = 'prompt' | 'page';

/** The reader's first browser language, named in English and in itself
 * ("Spanish", "español"), or null for English, or when the browser cannot
 * name it. Chinese keeps its script — Traditional and Simplified readers want
 * different answers; every other language is named without its region. */
type ReaderLanguage = {english: string; native: string};

function readerLanguage(): ReaderLanguage | null {
  try {
    const first = (navigator.languages?.[0] ?? navigator.language ?? '').trim();
    if (!first || /^en(?:-|$)/i.test(first)) {
      return null;
    }
    const locale = new Intl.Locale(first).maximize();
    const tag =
      locale.language === 'zh' && locale.script
        ? `${locale.language}-${locale.script}`
        : locale.language;
    const english = new Intl.DisplayNames(['en'], {type: 'language'}).of(tag);
    const native = new Intl.DisplayNames([tag], {type: 'language'}).of(tag);
    if (!english || english === tag) {
      return null;
    }
    return {english, native: native && native !== english ? native : ''};
  } catch {
    // An engine without Intl.Locale or Intl.DisplayNames keeps the English
    // question.
    return null;
  }
}

function stripTrailingSlash(value: string): string {
  if (!value || value === '/') {
    return value || '/';
  }
  return value.replace(/\/+$/, '');
}

function canonicalPageUrl(
  siteUrl: string,
  baseUrl: string,
  permalink: string,
): string {
  if (/^https?:\/\//i.test(permalink)) {
    return stripTrailingSlash(permalink);
  }
  const origin = siteUrl.replace(/\/+$/, '');
  const base = (baseUrl.startsWith('/') ? baseUrl : `/${baseUrl}`).replace(
    /\/+$/,
    '',
  );
  let pathName = permalink.startsWith('/') ? permalink : `/${permalink}`;
  if (base && pathName !== base && !pathName.startsWith(`${base}/`)) {
    pathName = `${base}${pathName}`;
  }
  return `${origin}${pathName}`.replace(/\/+$/, '');
}

function chatPrompt(pageUrl: string, language: ReaderLanguage | null): string {
  const ask = `Read ${pageUrl} and help me understand it. Answer questions about this page.`;
  if (!language) {
    return ask;
  }
  const name = language.native
    ? `${language.english} (${language.native})`
    : language.english;
  return `${ask} Please answer in ${name}, in short, simple sentences, and keep any code and error messages exactly as they are.`;
}

function Chevron(): ReactNode {
  return (
    <svg
      className={styles.chevron}
      width="12"
      height="12"
      viewBox="0 0 12 12"
      aria-hidden="true"
      focusable="false">
      <path
        d="M2.5 4.25 6 8.25l3.5-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** A speech bubble: the control is recognizable before its words are read,
 * which is the point for a reader whose English is still arriving. */
function ChatBubble(): ReactNode {
  return (
    <svg
      className={styles.icon}
      width="14"
      height="14"
      viewBox="0 0 16 16"
      aria-hidden="true"
      focusable="false">
      <path
        d="M2.75 3.5h10.5c.41 0 .75.34.75.75v6c0 .41-.34.75-.75.75H8l-3 2.5V11H2.75A.75.75 0 0 1 2 10.25v-6c0-.41.34-.75.75-.75Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function CopyPageActions({
  permalink,
}: {
  permalink: string;
}): ReactNode {
  const {siteConfig} = useDocusaurusContext();
  const liveId = useId();
  const manualId = useId();
  const rootRef = useRef<HTMLDetailsElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [enhanced, setEnhanced] = useState(false);
  const [language, setLanguage] = useState<ReaderLanguage | null>(null);
  const [copyState, setCopyState] = useState<CopyState>('idle');
  const [copyKind, setCopyKind] = useState<CopyKind>('prompt');
  const [manualText, setManualText] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setEnhanced(true);
    setLanguage(readerLanguage());
  }, []);

  const pageUrl = canonicalPageUrl(
    siteConfig.url,
    siteConfig.baseUrl,
    permalink,
  );
  const mdHref = `${stripTrailingSlash(permalink)}.md`;
  const prompt = chatPrompt(pageUrl, language);

  // The button may start or end a wrapped title row. Keep its menu beside
  // it while clamping either edge to the viewport, including enlarged text.
  const placeMenu = useCallback(() => {
    const menu = menuRef.current;
    if (!menu || !rootRef.current?.open) return;
    menu.style.setProperty('--ask-menu-shift', '0px');
    const box = menu.getBoundingClientRect();
    const shift = Math.max(16 - box.left, Math.min(0, window.innerWidth - 16 - box.right));
    menu.style.setProperty('--ask-menu-shift', `${shift}px`);
  }, []);

  useEffect(() => {
    window.addEventListener('resize', placeMenu);
    return () => window.removeEventListener('resize', placeMenu);
  }, [placeMenu]);

  const copyText = useCallback(async (kind: CopyKind) => {
    if (busy) return;
    setBusy(true);
    setCopyKind(kind);
    setCopyState('idle');
    setManualText('');
    // Keep the clipboard write within the click's activation in Safari.
    // ClipboardItem accepts a promise, so loading Markdown can finish later.
    const loadText = async () => {
      const response = await fetch(mdHref);
      if (!response.ok || /text\/html/i.test(response.headers.get('content-type') ?? '')) {
        throw new Error('Page Markdown unavailable');
      }
      const markdown = await response.text();
      if (!markdown.trim()) throw new Error('Page Markdown empty');
      const text = kind === 'prompt' ? `${prompt}\n\nHere is the page text:\n\n${markdown}` : markdown;
      return text;
    };
    const pendingText = loadText();
    // Attach a handler immediately, even when clipboard permissions fail
    // before the fetch completes. Keep the text for the manual fallback.
    const payload = pendingText.then((value) => new Blob([value], {type: 'text/plain'}));
    void payload.catch(() => undefined);
    try {
      if (navigator.clipboard?.write && typeof ClipboardItem !== 'undefined') {
        await navigator.clipboard.write([new ClipboardItem({'text/plain': payload})]);
      } else {
        const value = await pendingText;
        if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
        await navigator.clipboard.writeText(value);
      }
      setCopyState('copied');
    } catch {
      try {
        setManualText(await pendingText);
        setCopyState('manual');
      } catch {
        setCopyState('error');
      }
    } finally {
      setBusy(false);
    }
  }, [busy, mdHref, prompt]);

  const liveText =
    busy
      ? 'Loading the page text…'
      : copyState === 'copied'
      ? copyKind === 'prompt'
        ? 'Prompt copied. Open a chat and paste it.'
        : 'Copied the page text.'
      : copyState === 'manual'
        ? 'Automatic copying is unavailable. Select and copy the text below.'
        : copyState === 'error'
          ? 'Could not load the page text. Open the Markdown page to copy it.'
          : '';

  const onKeyDown = (event: KeyboardEvent<HTMLDetailsElement>) => {
    if (event.key === 'Escape') {
      event.currentTarget.open = false;
      event.currentTarget.querySelector('summary')?.focus();
    }
  };

  return (
    <details
      ref={rootRef}
      className={`${styles.root} copy-page-actions`}
      onToggle={placeMenu}
      onKeyDown={onKeyDown}>
      <summary className={styles.summary}>
        <ChatBubble />
        {/* "about this page" is read but not drawn: beside a desktop title
            the control keeps its corner, and on a phone it shares a row with
            "On this page" (see styles.module.css). */}
        <span>
          Ask an AI<span className={styles.more}> about this page</span>
        </span>
        <Chevron />
      </summary>
      <div ref={menuRef} className={styles.menu} role="group" aria-label="Ask an AI about this page">
        <p className={styles.instructions}>Copy a prompt, then open a chat and paste it. You choose when to send it.</p>
        <noscript><p className={styles.instructions}>Open the Markdown page below and copy its text into your chat.</p></noscript>
        {enhanced && (
          <button
            type="button"
            className={styles.item}
            onClick={() => void copyText('prompt')}
            disabled={busy}
            aria-describedby={liveId}>
            <span>{copyState === 'copied' && copyKind === 'prompt' ? 'Prompt copied' : 'Copy a prompt with this page'}</span>
            <span className={styles.hint}>Includes the page text{language ? `; asks for answers in ${language.english}` : ''}</span>
          </button>
        )}
        <a className={styles.item} href="https://claude.ai/new" target="_blank" rel="noopener noreferrer">
          <span>Open Claude</span>
          <span className={styles.hint}>Opens a new tab; paste the copied prompt</span>
        </a>
        <a className={styles.item} href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">
          <span>Open ChatGPT</span>
          <span className={styles.hint}>Opens a new tab; paste the copied prompt</span>
        </a>
        {enhanced && (
          <button
            type="button"
            className={styles.item}
            onClick={() => void copyText('page')}
            disabled={busy}
            aria-describedby={liveId}>
            <span>{copyState === 'copied' && copyKind === 'page' ? 'Page text copied' : 'Copy the page text'}</span>
            <span className={styles.hint}>As Markdown, to paste into any AI chat</span>
          </button>
        )}
        <p id={liveId} className={styles.status} role="status" aria-live="polite">{liveText}</p>
        {manualText && (
          <div className={styles.manual}>
            <label htmlFor={manualId}>Text to copy manually</label>
            <textarea id={manualId} readOnly value={manualText} onFocus={(event) => event.currentTarget.select()} />
          </div>
        )}
        <a className={styles.markdown} href={mdHref} target="_blank" rel="noopener noreferrer">Open page as Markdown</a>
      </div>
    </details>
  );
}
