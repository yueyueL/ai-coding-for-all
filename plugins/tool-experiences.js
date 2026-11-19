'use strict';

const fs = require('node:fs');
const path = require('node:path');
const explore = require('./explore-pages');
const {projectDiscovery} = require('./lib/explore-discovery');
const {toolExperienceModules, guidedToolList} = require('./lib/tool-experience');
const {isLive} = require('./lib/row-state');

// A per-document projection of the same Explore model. Separate build-data
// namespace: these are MDX inputs, not extra Explore views or routes.
module.exports = function toolExperiences(context) {
  return {
    name: 'tool-experiences',
    getPathsToWatch: () => [path.join(context.siteDir, 'docs', '**', '*.md*'), path.join(context.siteDir, 'data', 'people.json'), path.join(context.siteDir, 'design', 'explore', 'explore-words.yml'), path.join(context.siteDir, 'data', 'landscape-source', '**', '*.json')],
    async allContentLoaded({actions}) {
      const input = explore.readExploreInputs(context.siteDir, explore.readGenerated(context.generatedFilesDir));
      const model = explore.buildCheckedModel(input);
      // Cloud sampling controls its route size, not which tool guides may
      // learn from canonical material. This full view stays build-only;
      // each MDX document still imports only its own small projection.
      const discovery = projectDiscovery(model, {allEntries: true, landscape: input.landscape, docPageLinks: input.docPageLinks,
        docSource: (href) => input.docSources[href] ?? '', people: input.people, wordConfig: input.wordConfig, entities: input.entities,
        labels: {topics: input.vocab.topicLabels, tracks: input.vocab.trackLabels}});
      const files = [];
      const collect = (dir) => {
        for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
          if (entry.name.startsWith('_')) continue;
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) collect(full);
          else if (/\.mdx?$/.test(entry.name)) {
            const relative = path.relative(path.join(context.siteDir, 'docs'), full).replace(/\\/g, '/');
            files.push({relative, href: `/docs/${relative.replace(/\.mdx?$/, '').replace(/\/index$/, '')}`});
          }
        }
      };
      collect(path.join(context.siteDir, 'docs', 'tools'));
      const evidenceIds = new Set(model.evidence.rowIds.map((id) => `entry:${id}`));
      const catalogue = new Map(input.landscape.categories.flatMap((category) =>
        category.subcategories.flatMap((shelf) => shelf.items.filter(isLive).map((item) => [item.id, {
          ...item, facts: input.facts?.[item.id] ?? item.facts,
        }]))));
      const modules = toolExperienceModules({discovery, docFiles: files, evidenceIds, catalogue, people: input.people ?? [], docSource: (href) => input.docSources[href] ?? ''});
      for (const module of modules) await actions.createData(module.module, JSON.stringify(module.data));
      const shelfOf = new Map(input.landscape.categories.flatMap((category) => category.subcategories.flatMap((shelf) =>
        shelf.items.map((item) => [`entry:${item.id}`, shelf.key]))));
      const guided = guidedToolList(modules, (id) => shelfOf.get(id));
      await actions.createData('guided-tools.json', JSON.stringify(guided));
      // The slim index the category pages, /docs/tools and the organization
      // pages read at build time: name, page, logo and the four facts the
      // "Tools with a guide" table shows (about 3 KiB gzip for all 61).
      await actions.createData('guided-tools-index.json', JSON.stringify(guided.map(({id, label, href, logo, facts}) => ({id, label, href,
        ...(logo ? {logo} : {}),
        ...Object.fromEntries(['cost', 'account', 'deployment', 'inference', 'goodFor'].filter((key) => facts[key]).map((key) => [key, facts[key]]))}))));
      await actions.createData('manifest.json', JSON.stringify(modules.map(({module, relative, data}) => ({module, relative, href: data?.href ?? null}))));
      console.log(`tool-experiences: ${modules.filter((module) => module.data).length} connected tool guides; each document loads only its own data`);
    },
  };
};
