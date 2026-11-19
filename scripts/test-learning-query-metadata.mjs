import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const {officialLearningIds} = require('../plugins/lib/learning-query-metadata.js');
const entities = [
  {slug: 'cedar', keys: ['cedar.dev', 'academy.cedar.dev', 'archive.cedar.dev', 'github.com/cedar'], alsoIncludes: ['partner-course'], excludes: ['excluded-course', 'excluded-tool', 'archive.cedar.dev']},
  {slug: 'other', keys: ['other.dev']},
];
const landscape = rows => ({categories: [
  {key: 'tools', subcategories: [{items: [
    {id: 'cedar-tool', primarySourceUrl: 'https://cedar.dev/tool'},
    {id: 'other-tool', officialUrl: 'https://other.dev/tool'},
    {id: 'excluded-tool', officialUrl: 'https://cedar.dev/excluded'},
  ]}]},
  {key: 'resources', subcategories: [{key: 'courses', items: rows}]},
]});
const course = (id, url, about = ['cedar-tool']) => ({id, officialUrl: url,
  madeBy: 'product-company', track: 'product-courses', aboutRows: about.map(id => ({id}))});
const rows = [
  course('owned', 'https://academy.cedar.dev/course'),
  course('repo', 'https://github.com/cedar/learn'),
  course('same-host-other-account', 'https://github.com/outsider/learn'),
  course('lookalike', 'https://academy.cedar.dev.outsider.test/course'),
  course('third-party-company', 'https://other.dev/course'),
  course('mixed-subjects', 'https://cedar.dev/course', ['cedar-tool', 'other-tool']),
  course('unknown-subject', 'https://cedar.dev/course', ['missing-tool']),
  course('unknown-publisher', 'https://unknown.test/course'),
  course('partner-course', 'https://partner.test/course'),
  course('no-about', 'https://academy.cedar.dev/course', []),
  {...course('community-author', 'https://cedar.dev/community/post'), madeBy: 'individual'},
  {...course('commercial-author', 'https://cedar.dev/community/post'), madeBy: 'commercial-publisher'},
  {...course('unknown-author', 'https://cedar.dev/community/post'), madeBy: undefined},
  course('excluded-course', 'https://academy.cedar.dev/excluded'),
  course('excluded-subject', 'https://academy.cedar.dev/excluded-subject', ['excluded-tool']),
  course('excluded-identity', 'https://archive.cedar.dev/course'),
  {...course('different-canonical-id', 'https://academy.cedar.dev/course'), onSite: [{permalink: '/docs/learn/excluded-course'}]},
];
assert.deepEqual([...officialLearningIds(landscape(rows), entities)], ['owned', 'repo']);
assert.deepEqual([...officialLearningIds(landscape(rows), [])], [], 'no registry evidence means no official claim');
console.log('Learning official provenance: exact reviewed identities, shared GitHub host, lookalikes, mixed subjects, missing evidence, community authors and collaboration overrides passed.');
