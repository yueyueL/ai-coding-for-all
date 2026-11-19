/**
 * The seven ways of working with an AI coding tool, and what each can see and
 * change (2026-11-11, whole-site round, tools §4.6).
 *
 * One table, read in two places: /docs/tools shows it whole under "How the
 * ways of working differ", and a tool page's fact sheet quotes its kind's
 * "Can see" and "Can change" ("as a chat assistant"). It was a Markdown table
 * on the index only, folded shut, so a tool page could not say what the tool
 * may touch. These are statements about the KIND, not about one product: the
 * fact sheet names the kind beside the words so a reader does not take them
 * for a product's own terms. Structural, checked 2026-09-24; personal-bot row
 * added 2026-10-18. Prices and limits live on the dated entries.
 */
export interface ToolKind {
  key: string;
  /** The row's name on the index table. */
  label: string;
  /** How the fact sheet names it after "as": "as a chat assistant". */
  as: string;
  see: string;
  change: string;
  where: string;
  check: string;
  device: string;
}

export const TOOL_KINDS: ToolKind[] = [
  {
    key: 'chat',
    label: 'Chat in the browser',
    as: 'a chat assistant',
    see: 'Only what you paste or upload',
    change: 'Nothing; you copy the answer out',
    where: 'The provider’s servers',
    check: 'A file you paste back',
    device: 'Any phone or computer with a browser',
  },
  {
    key: 'personal-bot',
    label: 'Personal bot',
    as: 'a personal bot',
    see: 'Supplied context, a persistent workspace and any granted app sessions',
    change: 'Workspace files and connected services, within granted permissions',
    where: 'A continuing cloud computer, with product-specific local capabilities',
    check: 'Sources, activity, permissions and any background jobs',
    device: 'A supported browser or app; check each entry',
  },
  {
    key: 'extension',
    label: 'Extension in your editor',
    as: 'an editor extension',
    see: 'Open files and what you add to the chat',
    change: 'Files, with your approval; agent modes also run commands',
    where: 'Your editor; the model usually in the cloud',
    check: 'A line, then each diff',
    device: 'A computer that runs the editor',
  },
  {
    key: 'ai-editor',
    label: 'AI-first editor',
    as: 'an AI-first editor',
    see: 'The whole project folder',
    change: 'Files and commands, with your approval',
    where: 'A separate desktop editor',
    check: 'Each diff',
    device: 'A computer that runs the editor',
  },
  {
    key: 'local-agent',
    label: 'Agent on your computer',
    as: 'an agent on your computer',
    see: 'The repository and anything a command can read',
    change: 'Files, and your machine through commands',
    where: 'Your terminal or a desktop app',
    check: 'The command log and each diff',
    device: 'A computer; enough memory for the model too if it runs locally',
  },
  {
    key: 'cloud-agent',
    label: 'Cloud agent',
    as: 'a cloud agent',
    see: 'A copy of the repository in its sandbox',
    change: 'A branch or pull request',
    where: 'The provider’s sandbox',
    check: 'The whole pull request',
    device: 'Any device that can review a pull request',
  },
  {
    key: 'app-builder',
    label: 'App builder',
    as: 'an app builder',
    see: 'Your prompts and the app it made',
    change: 'The whole app, which it also hosts',
    where: 'The builder’s cloud',
    check: 'The whole app',
    device: 'A browser',
  },
];

/**
 * The catalogue tracks (data/landscape-source, `track`) that ARE one of these
 * kinds. A track not listed here (hosting, databases, scanners, local model
 * runners) is not a way of working with an assistant, so its tools get no
 * "Can see" or "Can change" row rather than a guess.
 */
export const TRACK_KIND: Record<string, ToolKind['key']> = {
  'chat-assistants': 'chat',
  'hosted-personal-agents': 'personal-bot',
  'self-hosted-personal-agents': 'personal-bot',
  'ide-plugins': 'extension',
  'editor-agents': 'extension',
  'ai-native-ides': 'ai-editor',
  'terminal-coding-agents': 'local-agent',
  'cloud-agent-workspaces': 'cloud-agent',
  'hosted-app-builders': 'app-builder',
};

export function kindForTrack(track: string | undefined | null): ToolKind | null {
  const key = track ? TRACK_KIND[track] : undefined;
  return key ? TOOL_KINDS.find((kind) => kind.key === key) ?? null : null;
}
