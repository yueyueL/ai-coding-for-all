import type {ReactNode} from 'react';
import Translate from '@docusaurus/Translate';

/**
 * Cost labels shared by the catalog surfaces (/materials facets, /landscape
 * tiles and quick cards). Text, not symbols: colorblind-safe, translated, and
 * consistent with the cost enum validate-content.mjs enforces on entries.
 * The same translate ids are used elsewhere on purpose — one id, one string.
 */
export const COST_LABELS: Record<string, ReactNode> = {
  free: <Translate id="resourceMeta.cost.free">Free</Translate>,
  'free-tier': (
    <Translate id="resourceMeta.cost.freeTier">Free tier</Translate>
  ),
  freemium: <Translate id="resourceMeta.cost.freemium">Freemium</Translate>,
  student: <Translate id="resourceMeta.cost.student">Student offer</Translate>,
  paid: <Translate id="resourceMeta.cost.paid">Paid</Translate>,
  // Rendered when a record carries no cost at all. Absence must say "we do
  // not know", never "free".
  unknown: <Translate id="resourceMeta.cost.unknown">Cost unknown</Translate>,
};

/**
 * Section-group ordering and labels for locally maintained site sections, shared by the
 * /landscape hub strip (and any future browse surface). Extracted from the
 * retired /materials inventory so the labels the build checks pin — e.g.
 * "Add one model call" — keep exactly one home.
 */
export const GROUP_ORDER: Record<string, string[]> = {
  'start-here': ['paths'],
  handbook: ['understand', 'practice', 'grow'],
  tutorials: [
    'first-steps',
    'basics',
    'setup',
    'projects',
    'data-and-apis',
    'model-backed-apps',
    'share',
    'operate',
  ],
  // Tools, learn and opportunities follow the Landscape's own order — the
  // groups and shelves of data/landscape-source/manifest.json — by the shelf
  // each folder's page mounts, so the two lists read the same way.
  tools: [
    'chat-assistants',
    'editors',
    'terminal-agents',
    'app-builders',
    'personal-assistants',
    'accessible-input',
    'hosting-deployment',
    'backend-data',
    'quality',
    'codebase',
    'local-models',
    'evals-observability',
    'mcp-servers',
    'ai-stack',
  ],
  learn: [
    'courses',
    'external-guides',
    'documentation',
    'research-evidence',
    'media',
    'practice-platforms',
    'forums-qa',
    'collections',
  ],
  opportunities: [
    'model-apis',
    'cloud-compute',
    'students',
    'memberships',
    'credits',
    'free-training',
    'bootcamps',
    'funding-grants',
    'fellowships-mentorships',
    'competitions-hackathons',
    'communities',
    'smart-budget',
    'eligibility-routes',
  ],
};

export const GROUP_LABELS: Record<string, ReactNode> = {
  paths: <Translate id="materials.group.paths">Starting routes</Translate>,
  understand: <Translate id="materials.group.understand">Understand</Translate>,
  practice: <Translate id="materials.group.practice">Practice</Translate>,
  grow: <Translate id="materials.group.grow">Grow</Translate>,
  'first-steps': (
    <Translate id="materials.group.firstSteps">First steps</Translate>
  ),
  basics: (
    <Translate id="materials.group.basics">Digital basics</Translate>
  ),
  setup: <Translate id="materials.group.setup">Set up a tool</Translate>,
  projects: (
    <Translate id="materials.group.projects">Build a project</Translate>
  ),
  'data-and-apis': (
    <Translate id="materials.group.dataAndApis">Data &amp; APIs</Translate>
  ),
  'model-backed-apps': (
    <Translate id="materials.group.modelBackedApps">
      Add one model call
    </Translate>
  ),
  share: (
    <Translate id="materials.group.share">Share &amp; advance</Translate>
  ),
  operate: (
    <Translate id="materials.group.operate">Operate &amp; recover</Translate>
  ),
  'external-guides': (
    <Translate id="materials.group.externalGuides">
      How-to guides &amp; code recipes
    </Translate>
  ),
  'research-evidence': (
    <Translate id="materials.group.researchEvidence">
      Research, studies &amp; benchmarks
    </Translate>
  ),
  documentation: (
    <Translate id="materials.group.documentation">
      Official docs, standards &amp; policy
    </Translate>
  ),
  'practice-platforms': (
    <Translate id="materials.group.practicePlatforms">
      Practice exercises &amp; projects
    </Translate>
  ),
  'forums-qa': (
    <Translate id="materials.group.forumsQa">
      Forums, Q&amp;A &amp; chat communities
    </Translate>
  ),
  collections: (
    <Translate id="materials.group.collections">By your situation</Translate>
  ),
  'hosting-deployment': (
    <Translate id="materials.group.hostingDeployment">
      Hosting &amp; deployment
    </Translate>
  ),
  'backend-data': (
    <Translate id="materials.group.backendData">Backend &amp; data</Translate>
  ),
  'fellowships-mentorships': (
    <Translate id="materials.group.fellowshipsMentorships">
      Fellowships, internships &amp; mentoring
    </Translate>
  ),
  'competitions-hackathons': (
    <Translate id="materials.group.competitionsHackathons">
      Competitions &amp; hackathons
    </Translate>
  ),
  'funding-grants': (
    <Translate id="materials.group.fundingGrants">
      Scholarships, grants &amp; funding
    </Translate>
  ),
  credits: (
    <Translate id="materials.group.credits">
      Credits for startups &amp; research labs
    </Translate>
  ),
  memberships: (
    <Translate id="materials.group.memberships">
      Free plans for open source &amp; nonprofits
    </Translate>
  ),
  'smart-budget': (
    <Translate id="materials.group.smartBudget">Smart budget</Translate>
  ),
  'eligibility-routes': (
    <Translate id="materials.group.eligibilityRoutes">
      Eligibility routes
    </Translate>
  ),
  'personal-assistants': 'Always-on personal agents',
  'chat-assistants': (
    <Translate id="materials.group.chatAssistants">Chat assistants</Translate>
  ),
  editors: (
    <Translate id="materials.group.editors">
      Editors &amp; IDE assistants
    </Translate>
  ),
  'terminal-agents': (
    <Translate id="materials.group.terminalAgents">
      Coding agents
    </Translate>
  ),
  'app-builders': (
    <Translate id="materials.group.appBuilders">App builders</Translate>
  ),
  'local-models': (
    <Translate id="materials.group.localModels">
      Local &amp; open-weight
    </Translate>
  ),
  quality: (
    <Translate id="materials.group.quality">
      Review, test &amp; secure
    </Translate>
  ),
  codebase: (
    <Translate id="materials.group.codebase">
      Understand a codebase
    </Translate>
  ),
  'evals-observability': (
    <Translate id="materials.group.evalsObservability">
      AI evals &amp; observability
    </Translate>
  ),
  'mcp-servers': (
    <Translate id="materials.group.mcpServers">
      MCP servers &amp; registries
    </Translate>
  ),
  'accessible-input': (
    <Translate id="materials.group.accessibleInput">
      Voice &amp; screen readers
    </Translate>
  ),
  'ai-stack': (
    <Translate id="materials.group.aiStack">
      AI stack, layer by layer
    </Translate>
  ),
  courses: <Translate id="materials.group.courses">Courses</Translate>,
  communities: (
    <Translate id="materials.group.communities">Communities</Translate>
  ),
  media: (
    <Translate id="materials.topic.media">
      Books, video, podcasts &amp; newsletters
    </Translate>
  ),
  students: (
    <Translate id="materials.group.students">
      Students &amp; universities
    </Translate>
  ),
  'model-apis': (
    <Translate id="materials.group.modelApis">
      Free model APIs &amp; trial credit
    </Translate>
  ),
  'cloud-compute': (
    <Translate id="materials.group.cloudCompute">
      Cloud &amp; compute
    </Translate>
  ),
  'free-training': (
    <Translate id="materials.group.freeTraining">
      Free &amp; funded training
    </Translate>
  ),
  bootcamps: (
    <Translate id="materials.group.bootcamps">
      Bootcamps, coding schools &amp; apprenticeships
    </Translate>
  ),
};
