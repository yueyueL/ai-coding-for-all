#!/usr/bin/env python3
"""Run the hubmatch regression battery.

    npm run test:hubmatch      (builds the index cache, then runs this)
    python3 scripts/test-hubmatch.py

The battery existed as a fixture file with no runner, which meant "all twelve
pass" was a sentence somebody typed after reading output by eye. Every case in
the file records a real false PRESENT or false ABSENT that hubmatch produced
against this repository's data, or the negative control beside it; a fixture
like that is worth nothing if nobody can re-run it in one command. Since
2026-09-18 it runs inside `npm run check`: hubmatch itself answers a research
question, but a matcher that silently starts answering "absent" is the
failure it exists to prevent, and only a gate notices that.

It imports hubmatch rather than shelling out to --batch so that a case can
carry a FIXTURE — a retired-id registry or a watchlist entry that does not
exist in data/ — without editing data/. Fixture cases run after every real
case, on the same index with the fixtures added, so they cannot disturb the
real ones.

Each case may assert:
    _expect             the verdict string
    _expect_not         verdicts the case must NOT get — for a negative control
                        whose exact verdict depends on prose elsewhere in the
                        repo, but which must never read as PRESENT
    _must_match         ref substrings that MUST appear in `matched`
    _must_not_match     ref substrings that must NOT appear in `matched`
    _must_list_retired  ref substrings that MUST appear in `retired`
and may carry:
    _fixture_registry   a data/retired-ids.json-shaped object to index first
    _fixture_watchlist  watchlist items to index first
"""
import importlib.util, json, os, sys, tempfile
from unittest.mock import patch

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BATTERY = os.path.join(ROOT, 'scripts', 'fixtures', 'hubmatch-battery.json')

spec = importlib.util.spec_from_file_location('hubmatch', os.path.join(ROOT, 'scripts', 'hubmatch.py'))
hubmatch = importlib.util.module_from_spec(spec)
spec.loader.exec_module(hubmatch)


def cache_publication_checks():
    """Pause publication at known boundaries, with readers and overlapping builds.

    No processes or sleeps: a dump callback exposes the half-written document
    and runs a second builder before the first finishes. Readers use load(),
    with only source freshness disabled so it cannot hide a partial cache by
    rebuilding it. The fixture indexes one real shelf row, not a mocked build.
    """
    real_dump = json.dump
    with tempfile.TemporaryDirectory(prefix='hubmatch-cache-test-') as fixture:
        source = os.path.join(fixture, 'source')
        cache_dir = os.path.join(fixture, 'cache')
        cache = os.path.join(cache_dir, 'hub-index.json')
        shelf_dir = os.path.join(source, 'data', 'landscape-source', 'tools')
        os.makedirs(shelf_dir)
        os.makedirs(cache_dir)
        with open(os.path.join(source, 'data', 'people.json'), 'w', encoding='utf8') as output:
            real_dump({'people': []}, output)

        def source_row(name):
            with open(os.path.join(shelf_dir, 'fixture.json'), 'w', encoding='utf8') as output:
                real_dump({'items': [{'id': 'fixture', 'name': name}]}, output)

        before = {'schema': hubmatch.SCHEMA, 'writer': 'previous complete cache'}

        def seed():
            source_row('First builder 東京')
            with open(cache, 'w', encoding='utf8') as output:
                real_dump(before, output)

        def no_temporary_files():
            assert os.listdir(cache_dir) == ['hub-index.json'], 'publication must remove temporary files'

        with patch.object(hubmatch, 'ROOT', source), \
                patch.object(hubmatch, 'CACHE', cache), \
                patch.object(hubmatch, 'REGISTRY', os.path.join(source, 'missing-registry.json')), \
                patch.object(hubmatch, 'TRACKED_LISTS', []), \
                patch.object(hubmatch, 'source_files', return_value=[]):
            seed()
            nested = []

            def overlapping_dump(value, output, **kwargs):
                if not nested:
                    output.write('{"unfinished":')
                    output.flush()
                    assert hubmatch.load() == before, 'readers must see the complete old cache during a write'
                    nested.append(True)
                    source_row('Second builder 日本語')
                    second = hubmatch.build()
                    assert hubmatch.load() == second, 'a second complete builder may publish while the first waits'
                    assert 'second builder 日本語' in second['planes']['name'], 'builders must index distinct fixture versions'
                    output.seek(0)
                    output.truncate()
                real_dump(value, output, **kwargs)

            with patch.object(hubmatch.json, 'dump', side_effect=overlapping_dump):
                first = hubmatch.build()
            assert nested, 'the controlled writer must exercise the overlapping build'
            assert 'first builder 東京' in first['planes']['name']
            assert hubmatch.load() == first, 'the last completed builder publishes a complete snapshot'
            no_temporary_files()

            seed()

            def failed_dump(value, output, **kwargs):
                output.write('{"unfinished":')
                output.flush()
                raise OSError('simulated serialization failure')

            with patch.object(hubmatch.json, 'dump', side_effect=failed_dump):
                try:
                    hubmatch.build()
                    raise AssertionError('a serialization failure must propagate')
                except OSError as error:
                    assert str(error) == 'simulated serialization failure'
            assert hubmatch.load() == before, 'serialization failure must preserve the old complete cache'
            no_temporary_files()

            seed()
            with patch.object(hubmatch.os, 'replace', side_effect=OSError('simulated publication failure')):
                try:
                    hubmatch.build()
                    raise AssertionError('a publication failure must propagate')
                except OSError as error:
                    assert str(error) == 'simulated publication failure'
            assert hubmatch.load() == before, 'replacement failure must preserve the old complete cache'
            no_temporary_files()
    print('hubmatch cache: partial writes, overlapping builds and failed publications preserve complete reader snapshots')


cache_publication_checks()
cases = json.load(open(BATTERY, encoding='utf8'))
index = hubmatch.load()

def has_fixture(case):
    return '_fixture_registry' in case or '_fixture_watchlist' in case

real = [case for case in cases if not has_fixture(case)]
fixtured = [case for case in cases if has_fixture(case)]

def run(case):
    return hubmatch.query(index, case.get('name'), case.get('urls', []), case.get('handles', []),
                          case.get('text', []))

results = [(case, run(case)) for case in real]
for case in fixtured:
    if '_fixture_registry' in case:
        hubmatch.index_registry(index['planes'], index['texts'], case['_fixture_registry'],
                                index.setdefault('registry', {}))
    if '_fixture_watchlist' in case:
        hubmatch.index_tracked(index['planes'], index['texts'], 'watchlist', case['_fixture_watchlist'])
results += [(case, run(case)) for case in fixtured]

failures = []
for case, result in results:
    label = case.get('name') or json.dumps(case.get('urls'))[:50]
    if case.get('urls'):
        label = f'{label} {case["urls"][0][:60]}'
    refs = [m['ref'] for m in result.get('matched', [])]
    retired = [m['ref'] for m in result.get('retired', [])]
    want = case.get('_expect')
    if want and result.get('verdict') != want:
        failures.append(f'{label}: verdict {result.get("verdict")}, expected {want}\n     matched: {refs[:6]}')
    if result.get('verdict') in case.get('_expect_not', []):
        failures.append(f'{label}: verdict {result.get("verdict")} is one this case must never get\n     matched: {refs[:6]}')
    for need in case.get('_must_match', []):
        if not any(need in r for r in refs):
            failures.append(f'{label}: expected a match containing "{need}"\n     matched: {refs[:6]}')
    for forbid in case.get('_must_not_match', []):
        bad = [r for r in refs if forbid in r]
        if bad:
            failures.append(
                f'{label}: must NOT match "{forbid}" but matched {len(bad)}\n     e.g. {bad[:4]}')
    for need in case.get('_must_list_retired', []):
        if not any(need in r for r in retired):
            failures.append(f'{label}: expected `retired` to list "{need}"\n     retired: {retired[:6]}')
    for entry in result.get('retired', []):
        if not entry.get('entry', {}).get('reason'):
            failures.append(f'{label}: `retired` must quote the registry reason for {entry["ref"]}')

print(f'hubmatch battery: {len(cases)} cases ({len(fixtured)} with fixtures)')
if failures:
    print(f'\nFAILED ({len(failures)}):')
    for f in failures:
        print(f'  - {f}')
    sys.exit(1)
print('all pass')
