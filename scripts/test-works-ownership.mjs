// Unit tests for scripts/lib/works-ownership.mjs — the checkable half of
// `works` in data/people.json.
//
//   node scripts/test-works-ownership.mjs
//
// WHY THIS FILE EXISTS. The first ownership check (2026-09-18) passed its own
// negative control only because nvidia.com happened to be on a list, and a
// review the same day found 205 people in the real directory who could claim
// at least one row they do not make: an employer's repository through a commit
// list, a vendor's products through an author page on its blog, a whole
// community site through a profile on it. Each of those is pinned below as a
// negative control, with the URLs the review found, and each rule also has a
// neighbouring positive control, so a rule that stopped firing and a rule that
// fired on everything both fail here.
//
// The URLs are fixtures written into this file, not read from
// data/people.json or data/landscape.json: the cases must keep meaning the
// same thing when a person's evidence or a row's homepage is re-checked.
// scripts/test-people-schema.mjs proves end to end that the validator uses
// these rules.

import assert from 'node:assert/strict';
import {
  OWNER_IN_SUBDOMAIN,
  PROJECT_IN_PATH,
  SHARED_DOMAINS,
  accountOf,
  isInstitutional,
  ownerOf,
  ownershipMatch,
  ownershipRule,
  repoOf,
  samePlace,
} from './lib/works-ownership.mjs';

let passed = 0;
function test(label, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  ok  ${label}`);
  } catch (error) {
    console.error(`FAIL ${label}\n     ${error.message.split('\n').join('\n     ')}`);
    process.exitCode = 1;
  }
}

/** A person's URLs claim a row's URLs through `rule`, or (rule null) not at all. */
function claims(personUrls, rowUrls, rule) {
  const match = ownershipMatch(rowUrls, personUrls);
  if (rule === null) {
    assert.equal(
      match,
      null,
      match ? `expected no claim, but ${match.personUrl} passed '${match.rule}' against ${match.rowUrl}` : '',
    );
  } else {
    assert.ok(match, `expected a '${rule}' claim, got none`);
    assert.equal(match.rule, rule, `passed, but through '${match.rule}' (${match.personUrl} ~ ${match.rowUrl})`);
  }
}

// ---------------------------------------------------------------------------
// Negative controls: the review's real cases. Each person's URLs are the ones
// data/people.json carried on 2026-09-18; each row's are its homepage and
// repository (or a hub page's source).
// ---------------------------------------------------------------------------

const VICTOR_DIBIA = [
  'https://victordibia.com',
  'https://github.com/victordibia',
  'https://x.com/vykthur',
  'https://victordibia.com/blog',
  'https://victordibia.com/blog/agent-execution-loop/',
  'https://github.com/microsoft/agent-framework/commits?author=victordibia',
];
test('a commit list in an org repository does not own a sibling repository (victor-dibia -> playwright)', () => {
  claims(VICTOR_DIBIA, ['https://playwright.dev/', 'https://github.com/microsoft/playwright'], null);
  claims(VICTOR_DIBIA, ['https://github.com/microsoft/markitdown'], null);
  claims(VICTOR_DIBIA, ['https://github.com/microsoft/PyRIT'], null);
});
test('... but it does show work on that one repository (the neighbouring case)', () => {
  claims(VICTOR_DIBIA, ['https://github.com/microsoft/agent-framework'], 'same-repository');
});

test('a pull request to one NVIDIA-NeMo repository does not own another (NeMo -> Guardrails)', () => {
  claims(
    ['https://github.com/NVIDIA-NeMo/NeMo/pull/1'],
    ['https://docs.nvidia.com/nemo/guardrails/latest/home', 'https://github.com/NVIDIA-NeMo/Guardrails'],
    null,
  );
});
test('... and the pull request does count for its own repository', () => {
  claims(['https://github.com/NVIDIA-NeMo/NeMo/pull/1'], ['https://github.com/NVIDIA-NeMo/NeMo'], 'same-repository');
});

test("an author page on an employer's blog does not own its products (anton-arhipov -> junie)", () => {
  // jetbrains.com is on no list: this fails because an author page is not a
  // site root, which is the rule that has to hold for every vendor.
  assert.equal(SHARED_DOMAINS.has('jetbrains.com'), false);
  const anton = ['https://blog.jetbrains.com/author/antonarhipov', 'https://github.com/antonarhipov'];
  claims(anton, ['https://www.jetbrains.com/junie/'], null);
  claims(anton, ['https://www.jetbrains.com/ai/'], null);
});

test('a blog author page does not own a product on the same domain (kenton-varda -> cloudflare)', () => {
  assert.equal(SHARED_DOMAINS.has('cloudflare.com'), false);
  claims(
    [
      'https://blog.cloudflare.com/author/kenton-varda',
      'https://blog.cloudflare.com/dynamic-workers/',
      'https://bsky.app/profile/kentonvarda.com',
    ],
    ['https://www.cloudflare.com/products/ai-gateway/'],
    null,
  );
});

test('a profile on a community site does not own the site (phan-ngoc -> viblo)', () => {
  claims(
    [
      'https://viblo.asia/u/phanngoc123',
      'https://viblo.asia/p/kham-pha-kien-truc-strix-ai-agent-van-hanh-tu-dong-trong-sandbox-an-toan-G24B898RLz3',
    ],
    ['https://viblo.asia/'],
    null,
  );
});

test("a site root does not own a sibling subdomain lent to another project (jeremy-howard -> timm)", () => {
  // www.fast.ai is Jeremy Howard's; timm.fast.ai is Ross Wightman's library,
  // hosted there. A root owns its own host and the apex, never a sibling.
  const jeremy = ['https://www.fast.ai/', 'https://github.com/jph00', 'https://x.com/jeremyphoward', 'https://course.fast.ai/'];
  claims(jeremy, ['https://timm.fast.ai/', 'https://github.com/huggingface/pytorch-image-models'], null);
  // The neighbouring case: the course he teaches, on its own subdomain.
  claims(jeremy, ['https://course.fast.ai'], 'same-page');
});

test('creator, speaker and contributor pages are not ownership (the rest of the review)', () => {
  claims(['https://n8n.io/creators/jaruphatj/'], ['https://n8n.io/', 'https://github.com/n8n-io/n8n'], null);
  claims(['https://ai.engineer/speakers/charles-frye'], ['https://www.ai.engineer'], null);
  claims(['https://modal.com/gpu-glossary/contributors'], ['https://modal.com/pricing'], null);
  claims(
    ['https://github.com/anthropics/skills/commits?author=rlancemartin'],
    ['https://claude.com/product/claude-code', 'https://github.com/anthropics/claude-code'],
    null,
  );
});

// ---------------------------------------------------------------------------
// Positive controls: one per rule, on the review's own positive cases.
// ---------------------------------------------------------------------------

test('own-site: a blog subdomain root owns the apex site (blog.pragmaticengineer.com ~ pragmaticengineer.com)', () => {
  claims(['https://blog.pragmaticengineer.com/'], ['https://www.pragmaticengineer.com/'], 'own-site');
});
test('own-site: a language subdomain root owns the apex site (zh.d2l.ai ~ d2l.ai)', () => {
  const mu = ['https://zh.d2l.ai/', 'https://github.com/mli', 'https://github.com/d2l-ai/d2l-zh'];
  claims(mu, ['https://d2l.ai/', 'https://github.com/d2l-ai/d2l-en'], 'own-site');
  // The neighbouring case: without the site, the sibling repository alone
  // (d2l-zh is not d2l-en) proves nothing.
  claims(['https://github.com/d2l-ai/d2l-zh', 'https://github.com/mli'], ['https://d2l.ai/', 'https://github.com/d2l-ai/d2l-en'], null);
});
test('own-site: a root owns every page on its own host (karpathy.ai)', () => {
  claims(['https://karpathy.ai/'], ['https://karpathy.ai/zero-to-hero.html'], 'own-site');
});
test('own-site: a root claims the apex only when the row IS the apex root', () => {
  claims(['https://blog.pragmaticengineer.com/'], ['https://www.pragmaticengineer.com/newsletter'], null);
  claims(['https://www.pragmaticengineer.com/'], ['https://blog.pragmaticengineer.com/'], null);
});
test('own-site: a page that is not the root owns nothing but itself', () => {
  claims(['https://victordibia.com/blog'], ['https://victordibia.com/'], null);
});

test('account-page: a bare GitHub account page owns a repository under it (github.com/karthink)', () => {
  claims(['https://github.com/karthink'], ['https://github.com/karthink/gptel'], 'account-page');
  claims(['https://github.com/karthink?tab=repositories'], ['https://github.com/karthink/gptel'], 'account-page');
  claims(['https://github.com/orgs/d2l-ai'], ['https://github.com/d2l-ai/d2l-en'], 'account-page');
});
test('account-page: an org tab or a repository page is not the account page', () => {
  claims(['https://github.com/orgs/microsoft/people'], ['https://github.com/microsoft/playwright'], null);
  claims(['https://github.com/microsoft/agent-framework'], ['https://github.com/microsoft/playwright'], null);
  claims(['https://github.com/sponsors/karthink'], ['https://github.com/karthink/gptel'], null);
});
test('account-page: a YouTube @handle channel, bare or on one of its tabs', () => {
  claims(['https://www.youtube.com/@AIJasonZ'], ['https://www.youtube.com/@AIJasonZ/videos'], 'account-page');
  claims(['https://www.youtube.com/@AIJasonZ/videos'], ['https://www.youtube.com/@AIJasonZ'], 'account-page');
  claims(['https://m.youtube.com/@aijasonz/featured'], ['https://www.youtube.com/@AIJasonZ'], 'account-page');
  claims(['https://www.youtube.com/channel/UC123/videos'], ['https://www.youtube.com/channel/UC123'], 'account-page');
});
test('account-page: a video or another channel is not the channel', () => {
  claims(['https://www.youtube.com/watch?v=abc123'], ['https://www.youtube.com/@AIJasonZ'], null);
  claims(['https://www.youtube.com/@SomeoneElse'], ['https://www.youtube.com/@AIJasonZ'], null);
});
test('account-page: x.com and medium.com handles, and a post under a handle is not the account', () => {
  claims(['https://twitter.com/someone'], ['https://x.com/someone'], 'account-page');
  claims(['https://medium.com/@someone'], ['https://medium.com/@someone/a-post-1234'], 'account-page');
  claims(['https://x.com/someone/status/1'], ['https://x.com/someone/with_replies'], null);
});

test('same-repository: a page inside the row\'s own repository', () => {
  claims(['https://github.com/karthink/gptel/commits?author=karthink'], ['https://github.com/karthink/gptel'], 'same-repository');
  claims(['https://github.com/karthink/gptel.git'], ['https://github.com/karthink/gptel/tree/master'], 'same-repository');
  claims(['https://gitlab.com/group/sub/project/-/merge_requests/3'], ['https://gitlab.com/group/sub/project'], 'same-repository');
  claims(['https://gitlab.com/group/sub/project/-/merge_requests/3'], ['https://gitlab.com/group/sub/other'], null);
  // A file in a Space, not its discussions: see the audience pages below.
  claims(['https://huggingface.co/spaces/owner/app/tree/main'], ['https://huggingface.co/spaces/owner/app'], 'same-repository');
  claims(['https://huggingface.co/spaces/owner/app'], ['https://huggingface.co/spaces/owner/other-app'], null);
});
test('same-repository: a pull request in a repository does not own the account it sits under (argument order)', () => {
  // Asymmetric on purpose: the account owns the repository, not the reverse.
  // A pull request, not an issue, so that this stays about argument order: an
  // issue would now fail for a second reason (the audience pages below).
  claims(['https://github.com/karthink/gptel/pull/1'], ['https://github.com/karthink'], null);
  assert.equal(samePlace('https://github.com/karthink/gptel', 'https://github.com/karthink'), true);
  assert.equal(samePlace('https://github.com/karthink', 'https://github.com/karthink/gptel/pull/1'), false);
});

test('same-repository: an issue, a discussion or a list of the audience shows no work on the repository', () => {
  // Anyone with an account can open an issue or a discussion, and the
  // stargazers, watchers, forks and network pages list other people. Before
  // 2026-09-18 each of these passed same-repository.
  const row = ['https://github.com/karthink/gptel'];
  for (const page of [
    'https://github.com/karthink/gptel/issues/1',
    'https://github.com/karthink/gptel/issues?q=author%3Asomeone',
    'https://github.com/karthink/gptel/discussions/2',
    'https://github.com/karthink/gptel/stargazers',
    'https://github.com/karthink/gptel/watchers',
    'https://github.com/karthink/gptel/forks',
    'https://github.com/karthink/gptel/network/members',
  ]) {
    assert.equal(repoOf(page), null, `${page} should not name a repository the person works on`);
    claims([page], row, null);
  }
  claims(['https://gitlab.com/group/sub/project/-/issues/3'], ['https://gitlab.com/group/sub/project'], null);
  claims(['https://gitlab.com/group/sub/project/-/work_items/3'], ['https://gitlab.com/group/sub/project'], null);
  claims(['https://gitlab.com/group/sub/project/-/starrers'], ['https://gitlab.com/group/sub/project'], null);
  // Forgejo (Codeberg) spells its stargazers page /stars; its commit list is
  // still work on the repository — the neighbouring case.
  claims(['https://codeberg.org/forgejo/forgejo/stars'], ['https://codeberg.org/forgejo/forgejo'], null);
  claims(['https://codeberg.org/forgejo/forgejo/commits/branch/forgejo'], ['https://codeberg.org/forgejo/forgejo'], 'same-repository');
  claims(['https://huggingface.co/spaces/owner/app/discussions/1'], ['https://huggingface.co/spaces/owner/app'], null);
  claims(['https://huggingface.co/owner/model/discussions/1'], ['https://huggingface.co/owner/model'], null);
});
test('... while the pages that are work on it still are (the neighbouring cases)', () => {
  const row = ['https://github.com/karthink/gptel'];
  for (const page of [
    'https://github.com/karthink/gptel/commits?author=karthink',
    'https://github.com/karthink/gptel/pull/1',
    'https://github.com/karthink/gptel/pulls?q=author%3Akarthink',
    'https://github.com/karthink/gptel/graphs/contributors',
    'https://github.com/karthink/gptel/releases/tag/v0.9.8',
    'https://github.com/karthink/gptel/tree/master/gptel-transient.el',
    'https://github.com/karthink/gptel/blob/master/README.org',
  ]) {
    assert.equal(repoOf(page), 'github.com/karthink/gptel', `${page} should name its repository`);
    claims([page], row, 'same-repository');
  }
  claims(['https://gitlab.com/group/sub/project/-/commits/main'], ['https://gitlab.com/group/sub/project'], 'same-repository');
  claims(['https://huggingface.co/owner/model/blob/main/config.json'], ['https://huggingface.co/owner/model'], 'same-repository');
  // The rule reads the PERSON's page only. A row whose URL is a repository's
  // discussions is still that repository's, so the repository owns it.
  claims(['https://github.com/karthink/gptel'], ['https://github.com/karthink/gptel/discussions'], 'same-repository');
});

test('same-subdomain: any page on the owner\'s own blogging subdomain', () => {
  claims(['https://cameronrwolfe.substack.com/p/some-post'], ['https://cameronrwolfe.substack.com'], 'same-subdomain');
  claims(['https://hugobowne.substack.com/p/an-episode'], ['https://cameronrwolfe.substack.com'], null);
  // Any page, not only pages under the same first segment: a post (/p/…) owns
  // the archive. This is what the Pages hosts below do NOT get.
  assert.equal(PROJECT_IN_PATH.has('substack.com'), false);
  claims(['https://cameronrwolfe.substack.com/p/some-post'], ['https://cameronrwolfe.substack.com/archive'], 'same-subdomain');
});
test('same-subdomain: a deploy host\'s subdomain is one project, so it stays per subdomain', () => {
  // readthedocs.io's first segment is a language, netlify.app's a page of the
  // one site: reading either as a project would refuse the project's own root.
  for (const domain of ['netlify.app', 'vercel.app', 'pages.dev', 'readthedocs.io', 'hf.space']) {
    assert.ok(OWNER_IN_SUBDOMAIN.has(domain), `${domain} should be owned per subdomain`);
    assert.equal(PROJECT_IN_PATH.has(domain), false, `${domain} is one project per subdomain`);
  }
  claims(['https://malaya.readthedocs.io/en/stable/load-translation.html'], ['https://malaya.readthedocs.io/'], 'same-subdomain');
  claims(['https://sa11y.netlify.app/developers/'], ['https://sa11y.netlify.app/'], 'same-subdomain');
  claims(['https://sa11y.netlify.app/developers/'], ['https://other.netlify.app/'], null);
});

// ---------------------------------------------------------------------------
// same-project: an org's Pages or docs subdomain is an account, not a blog.
// ---------------------------------------------------------------------------

test('a Pages project does not own a sibling project on the org subdomain (AI-For-Beginners -> language-server-protocol)', () => {
  // The review's case, 2026-09-18: read like a personal blog, this one
  // evidence URL made its holder the maker of every microsoft.github.io row.
  const person = ['https://microsoft.github.io/AI-For-Beginners/'];
  claims(person, ['https://microsoft.github.io/language-server-protocol/', 'https://github.com/microsoft/language-server-protocol'], null);
  claims(person, ['https://microsoft.github.io/code-with-engineering-playbook/'], null);
  // Nor the org's root: a project does not own the account it sits under.
  claims(person, ['https://microsoft.github.io/'], null);
});
test('... but it does own pages of its own project, in either direction (the neighbouring case)', () => {
  claims(['https://microsoft.github.io/AI-For-Beginners/'], ['https://microsoft.github.io/AI-For-Beginners/lessons/1-Intro/'], 'same-project');
  claims(
    ['https://microsoft.github.io/AI-For-Beginners/lessons/1-Intro/'],
    ['https://microsoft.github.io/AI-For-Beginners/', 'https://github.com/microsoft/AI-For-Beginners'],
    'same-project',
  );
});
test('only the bare subdomain root owns the whole subdomain (karpathy.github.io/, microsoft.github.io/)', () => {
  claims(['https://karpathy.github.io/'], ['https://karpathy.github.io/2015/05/21/rnn-effectiveness/'], 'same-subdomain');
  claims(['https://microsoft.github.io/'], ['https://microsoft.github.io/language-server-protocol/'], 'same-subdomain');
  // The platform cannot tell a user's subdomain from an org's, so a deeper
  // page on a personal one is still one project's, and owns no other.
  claims(['https://karpathy.github.io/neuralnets/'], ['https://karpathy.github.io/2015/05/21/rnn-effectiveness/'], null);
  claims(['https://karpathy.github.io/2015/05/21/rnn-effectiveness/'], ['https://karpathy.github.io/'], null);
});
test('every Pages and docs host in PROJECT_IN_PATH reads the first segment as the project', () => {
  const cases = [
    ['github.io', 'https://slds-lmu.github.io/'],
    ['gitlab.io', 'https://machlearn.gitlab.io/'],
    ['gitbook.io', 'https://emory.gitbook.io/'],
    ['notion.site', 'https://acme.notion.site/'],
  ];
  assert.deepEqual([...PROJECT_IN_PATH].sort(), cases.map(([domain]) => domain).sort());
  for (const [domain, root] of cases) {
    // Still a per-subdomain host, so the root keeps the whole subdomain.
    assert.ok(OWNER_IN_SUBDOMAIN.has(domain), `${domain} should be in OWNER_IN_SUBDOMAIN too`);
    claims([`${root}one-project/`], [`${root}another-project/`], null);
    claims([`${root}one-project/`], [`${root}one-project/chapter-2`], 'same-project');
    claims([root], [`${root}another-project/`], 'same-subdomain');
  }
  // And the subdomain is still the owner: another org's project is nobody's.
  claims(['https://slds-lmu.github.io/'], ['https://epfml.github.io/cs433-2025/'], null);
  assert.equal(ownerOf('https://microsoft.github.io/AI-For-Beginners/'), 'microsoft.github.io');
});

test('same-page: the exact page on a shared platform, and nothing else there', () => {
  claims(['https://coursera.org/learn/prompt-engineering/'], ['https://www.coursera.org/learn/prompt-engineering'], 'same-page');
  claims(['https://www.coursera.org/learn/generative-ai-with-llms'], ['https://www.coursera.org/learn/prompt-engineering'], null);
  claims(['https://huggingface.co/learn/nlp-course'], ['https://huggingface.co/learn/smol-course'], null);
});

// ---------------------------------------------------------------------------
// The lists the review found short.
// ---------------------------------------------------------------------------

test('Hatena blogs are owned per subdomain, and a blog root does not own the platform', () => {
  assert.ok(OWNER_IN_SUBDOMAIN.has('hatenablog.com'));
  assert.equal(ownerOf('https://goyoki.hatenablog.com/entry/2026/06/21/015128'), 'goyoki.hatenablog.com');
  claims(['https://goyoki.hatenablog.com/entry/2026/06/21/015128'], ['https://goyoki.hatenablog.com/'], 'same-subdomain');
  claims(['https://goyoki.hatenablog.com/'], ['https://nowokay.hatenablog.com/'], null);
  claims(['https://goyoki.hatenablog.com/'], ['https://hatenablog.com/'], null);
  claims(['https://karaage.hatenadiary.jp/entry/2026/09/01/004718'], ['https://t-wada.hatenablog.jp/'], null);
});
test('Hatena\'s other names are the same service: an entry owns its own blog\'s root (karaage.hatenadiary.jp)', () => {
  // The positive case the list exists for. Without hatenadiary.jp in
  // OWNER_IN_SUBDOMAIN it fails, since an entry page is no site root; and if
  // Hatena were read like a Pages host it would fail too, since the root is
  // no project. A blog platform's subdomain is one writer.
  assert.equal(PROJECT_IN_PATH.has('hatenadiary.jp'), false);
  claims(['https://karaage.hatenadiary.jp/entry/2026/09/01/004718'], ['https://karaage.hatenadiary.jp/'], 'same-subdomain');
  for (const domain of ['hateblo.jp', 'hatenablog.com', 'hatenablog.jp', 'hatenadiary.com', 'hatenadiary.jp', 'hatenadiary.org']) {
    assert.ok(OWNER_IN_SUBDOMAIN.has(domain), `${domain} is not in OWNER_IN_SUBDOMAIN`);
    claims([`https://someone.${domain}/entry/2026/09/01/1`], [`https://someone.${domain}/`], 'same-subdomain');
    claims([`https://someone.${domain}/entry/2026/09/01/1`], [`https://someone-else.${domain}/`], null);
  }
});

test('the shared platforms the review listed own nothing beyond the exact page', () => {
  const cases = [
    ['https://note.com/', 'https://note.com/someone'],
    ['https://buttondown.com/', 'https://buttondown.com/someone'],
    ['https://velog.io/', 'https://velog.io/@someone'],
    ['https://t.me/', 'https://t.me/somechannel'],
    ['https://sessionize.com/', 'https://sessionize.com/someone'],
    ['https://github.blog/', 'https://github.blog/changelog/'],
  ];
  for (const [root, page] of cases) {
    const domain = new URL(root).hostname;
    assert.ok(SHARED_DOMAINS.has(domain), `${domain} is not in SHARED_DOMAINS`);
    assert.equal(ownerOf(page), null, `${page} should have no owner`);
    // Without the list these would pass as 'own-site': a root on the same host.
    claims([root], [page], null);
    claims([page], [page], 'same-page');
  }
});

test('government domains are treated like universities', () => {
  for (const domain of ['nist.gov', 'gov.uk', 'ncsc.gov.uk', 'mext.go.jp', 'argentina.gob.ar', 'francenum.gouv.fr', 'army.mil']) {
    assert.ok(isInstitutional(domain), `${domain} should be institutional`);
  }
  for (const domain of ['stanford.edu', 'ox.ac.uk', 'ntu.edu.tw']) {
    assert.ok(isInstitutional(domain), `${domain} should be institutional`);
  }
  // Neighbours that merely contain the letters.
  for (const domain of ['govern.ai', 'gov-tech.com', 'ago.com', 'academy.dev', 'edu.dev']) {
    assert.equal(isInstitutional(domain), false, `${domain} should not be institutional`);
  }
  // Without the rule, the root of www.nist.gov would own every NIST page.
  claims(['https://www.nist.gov/'], ['https://www.nist.gov/itl/ai-risk-management-framework'], null);
  claims(['https://www.gov.uk/'], ['https://www.gov.uk/guidance/ai-playbook'], null);
  claims(['https://www.mext.go.jp/'], ['https://www.mext.go.jp/a_menu/'], null);
  claims(['https://csrc.nist.gov/'], ['https://csrc.nist.gov/'], 'same-page');
});

// ---------------------------------------------------------------------------
// The shape readers: what each says about a URL on its own.
// ---------------------------------------------------------------------------

test('ownerOf, accountOf and repoOf read the shapes the rules rely on', () => {
  assert.equal(ownerOf('https://github.com/NVIDIA-NeMo/NeMo/pull/1'), 'github.com/nvidia-nemo');
  assert.equal(accountOf('https://github.com/NVIDIA-NeMo/NeMo/pull/1'), null);
  assert.equal(repoOf('https://github.com/NVIDIA-NeMo/NeMo/pull/1'), 'github.com/nvidia-nemo/nemo');
  assert.equal(repoOf('https://github.com/NVIDIA-NeMo/NeMo/issues/1'), null);
  assert.equal(repoOf('https://github.com/NVIDIA-NeMo/NeMo'), 'github.com/nvidia-nemo/nemo');
  assert.equal(accountOf('https://github.com/NVIDIA-NeMo'), 'github.com/nvidia-nemo');
  assert.equal(repoOf('https://github.com/NVIDIA-NeMo'), null);
  assert.equal(ownerOf('https://huggingface.co/learn/nlp-course'), null);
  assert.equal(accountOf('https://huggingface.co/learn'), null);
  assert.equal(ownerOf('https://timm.fast.ai/'), 'fast.ai');
  assert.equal(ownerOf('https://gist.github.com/someone/abc'), null);
  assert.equal(repoOf('https://x.com/someone/status/1'), null);
  assert.equal(ownerOf('not a url'), null);
  assert.equal(ownershipRule('https://example.com/', undefined), null);
});

test('ownershipMatch is deterministic: the first passing pair in the order given', () => {
  const rows = ['https://www.pragmaticengineer.com/', 'https://github.com/example/tool'];
  const person = ['https://github.com/example', 'https://blog.pragmaticengineer.com/'];
  assert.deepEqual(ownershipMatch(rows, person), {
    rowUrl: 'https://www.pragmaticengineer.com/',
    personUrl: 'https://blog.pragmaticengineer.com/',
    rule: 'own-site',
  });
  assert.equal(ownershipMatch([], person), null);
  assert.equal(ownershipMatch(undefined, undefined), null);
});

if (process.exitCode) {
  console.error('\nworks ownership unit tests FAILED');
} else {
  console.log(`\nworks ownership unit tests passed (${passed}).`);
}
