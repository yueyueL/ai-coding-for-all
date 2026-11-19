#!/usr/bin/env python3
"""
hubmatch — "is this already in the Hub?", answered so a human can check the answer.

WHY THIS EXISTS. Phase I used a name/domain/substring matcher and it produced
FIVE FALSE ABSENCES in fourteen hand-checked candidates. Every one had the same
cause: the Hub carries the work under a different name than the seed used.
Steve Yegge was present only as a book co-author. "Alice and Bob Learn Secure
Coding" was present only inside Tanya Janca's People record. A matcher that
reports "absent" when it means "I did not look there" is worse than no matcher,
because it converts silence into a green light.

WHAT IS DIFFERENT HERE.
  1. SEVEN independent index planes, not one: normalised name, name aliases
     (parenthetical/native pairs split), account handle per platform, registrable
     domain, exact URL, permalink/id, and free text across every prose field
     including People.publishes, People.evidence[].shows, landscape summaries,
     landscape facts[].value and the whole of docs/**.
  2. Every hit says WHICH plane matched and WHICH record, so the answer is
     auditable rather than a boolean.
  3. Fuzzy name matching PROPOSES, never decides: it is reported under
     `possible` and is never folded into `matched`.
  4. It never writes anything but its own cache.
  5. The verdict says WHERE a strong hit landed: PRESENT (a landscape row or
     docs page), PRESENT_AS_PERSON_ONLY (only a People record), RETIRED (only
     data/retired-ids.json), TRACKED_ONLY (only the watchlist or verification
     queue), MENTIONED_ONLY (weak hits only) or NOT_FOUND.
  6. One page copied three ways is one page: youtu.be/<id>, m.youtube.com and
     a `.git` clone URL are canonicalised, and an ordinary host keeps its query
     string (minus utm_*, fbclid, gclid, ref) because ?id=316 and ?id=207 are
     two courses.

Maintainer tool, never part of `npm run build`: it answers a research
question, not a release one. Its regression battery DOES run in `npm run
check` (`npm run test:hubmatch`), because a matcher that silently starts
answering "absent" is the failure it exists to prevent. The cache
(scratchpad/hub-index.json) rebuilds itself when any source is newer.

USAGE
  python3 scripts/hubmatch.py --build          # (re)build the index cache
  python3 scripts/hubmatch.py --name "Jane Doe" --url https://x.com/jd
  python3 scripts/hubmatch.py --json '{"name":"...","urls":["..."]}'
  python3 scripts/hubmatch.py --batch candidates.json   # a list of those
Exit code is always 0; read the JSON on stdout.
"""
import json, os, re, sys, glob, difflib, argparse, unicodedata, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, 'scratchpad', 'hub-index.json')
REGISTRY = os.path.join(ROOT, 'data', 'retired-ids.json')
TRACKED_LISTS = [
    (os.path.join(ROOT, 'data', 'watchlist.json'), 'watchlist'),
    (os.path.join(ROOT, 'data', 'verification-queue.json'), 'verification-queue'),
]
# Bump when a key is computed differently, so an old cache is never read with
# new rules. 2: canonical URLs, kept query strings, rename aliases, registry
# and tracked-list refs (2026-09-18). 3: a slash inside a parenthetical is
# split only for renames and people (2026-09-18). 4: ...in every
# parenthetical, not only the first (2026-09-18). 5: a tombstone leaves the
# landscape plane; the registry answers for it (2026-09-19).
SCHEMA = 6

# ---------------------------------------------------------------- normalising

def nfkc(s):
    return unicodedata.normalize('NFKC', s or '')

def fold_diacritics(s):
    """Strip the Combining Diacritical Marks block and nothing else.

    Durán must match Duran. But NFKD would decompose a Hangul syllable into Jamo
    and separate Japanese voiced marks, and this repository has already shipped
    that bug once — a fold that treated the dakuten as an accent turned コード
    (code) into コート (coat). So: decompose, strip only U+0300-U+036F, recompose.
    """
    d = unicodedata.normalize('NFD', s or '')
    d = ''.join(c for c in d if not ('\u0300' <= c <= '\u036f'))
    return unicodedata.normalize('NFC', d)


def norm_name(s):
    s = fold_diacritics(nfkc(s)).lower()
    s = re.sub(r'[‘’“”]', "'", s)
    s = re.sub(r'[^0-9a-z぀-ヿ㐀-鿿가-힯Ѐ-ӿ؀-ۿ]+', ' ', s)
    return re.sub(r'\s+', ' ', s).strip()

# "宝玉 (Bao Yu)" -> {"宝玉 (bao yu)", "宝玉", "bao yu"}
SPLIT = re.compile(r'^(.*?)[\s]*[（(]([^)）]{2,60})[)）][\s]*(.*)$')

# The repo's convention for a rename is to keep the old name visible —
# "ByteRover CLI (formerly Cipher)", "Devin Desktop (formerly Windsurf)" —
# precisely so a reader who still types the old name finds the row. This
# matcher did not honour it: the parenthetical became the alias "formerly
# cipher", which nobody searches, so a seed list naming Cipher or Windsurf read
# as absent while both sat in the catalogue under their new names.
RENAME_PREFIX = re.compile(r'^(?:formerly|previously|renamed from|also known as|a\.?k\.?a\.?)\s+', re.I)

# A parenthetical that is only a year or a span ("(2026)", "(2025-26)") names
# an edition, never the thing: as an alias it matched every row of that year
# (2026-11-01: "PayPal AI Hackathon … (2026)" against unrelated 2026 rows).
EDITION_ONLY = re.compile(r'^\d{4}(?:\s*[-–/]\s*\d{2,4})?$')

def first_qualifier(name, person=False):
    """The first parenthetical, normalised, when aliases() keeps it as one
    alias of its own (not a rename, not a person's handles), else None.

    Most of these are a publisher: "(DeepLearning.AI)" on twelve rows,
    "(Microsoft Learn)" on ten. CONTRIBUTING asks a name to carry its
    publisher, so a candidate doing exactly that matched every other row
    from the same publisher as a hard duplicate (2026-11-01: "Candle (Hugging
    Face)", "Tunix (Google)"). build() drops a qualifier two records share
    from the name plane, and query() reports a hit on the candidate's own
    qualifier as advisory. One record's own spelling — "宝玉 (Bao Yu)" — is
    unique and still answers to "bao yu"."""
    if not name or person:
        return None
    m = SPLIT.match(nfkc(name))
    if not m:
        return None
    qualifier = m.group(2).strip()
    if RENAME_PREFIX.match(qualifier) or EDITION_ONLY.match(qualifier):
        return None
    p = norm_name(qualifier)
    return p if len(p) >= 2 else None

# "SWAYAM / NPTEL" is two names for one thing; each half is how somebody will
# search it.
#
# But only at the TOP LEVEL of a name. Inside parentheses a slash usually pairs
# the OTHER parties — "Fanar (QCRI / HBKU)", "ALLaM (SDAIA / NCAI)",
# "Building AI (University of Helsinki / MinnaLearn)", "AI Skills Coalition
# (ITU / AI for Good)" — and splitting there made each organisation a strong
# name alias of a product or page that is not it. Measured on 2026-09-18: ITU
# went from NOT_FOUND to PRESENT, and HBKU, SDAIA, MinnaLearn and AI for Good
# from MENTIONED_ONLY to PRESENT, so a seed-list review would have skipped all
# five as "already catalogued". A parenthetical is split only when it IS the
# record's own names: a rename ("(formerly X / Y)") or a person's handles
# ("Bo-Yi Wu (appleboy / 小惡魔)").
SLASH = re.compile(r'\s+/\s+|\s*／\s*')

# The same rule holds for EVERY parenthetical, not only the first. SPLIT reads
# the first one, and the text after it (the tail) used to be split on its
# slashes as if it were top-level — so "Fanar (Arabic LLM) (QCRI / HBKU)" gave
# the aliases "qcri" and "hbku" through its SECOND parenthetical, the exact
# false PRESENT the rule above closes for the first. Now a slash splits only
# outside parentheses, and each later parenthetical is split only when it is a
# rename or a person's handles (aliases() says what else it contributes).
def top_level_halves(piece):
    """`piece` split at the slashes that sit outside every parenthetical."""
    piece = piece or ''
    halves, start = [], 0
    for m in SLASH.finditer(piece):
        before = piece[:m.start()]
        if before.count('(') + before.count('（') > before.count(')') + before.count('）'):
            continue
        halves.append(piece[start:m.start()])
        start = m.end()
    return halves + [piece[start:]]

def aliases(name, person=False):
    """Every normalised spelling a record answers to.

    `person` marks a People record (or a people-registry entry): its
    parenthetical holds the person's own handles, so it is split like a
    top-level name. Everything else — catalogue rows, docs titles, and the
    candidate being queried — splits a parenthetical only when it announces
    a rename."""
    out = set()
    if not name:
        return out
    full = nfkc(name)
    out.add(norm_name(full))

    def add(piece):
        p = norm_name(RENAME_PREFIX.sub('', (piece or '').strip()))
        if len(p) >= 2:
            out.add(p)

    def add_with_halves(piece):
        add(piece)
        for half in top_level_halves(piece):
            add(half)

    def add_later_parentheticals(piece):
        """Every parenthetical after the first, split by the same rename/
        person rule: "Qwixel Suite (beta) (formerly Zorpworks / Blamware)"
        answers to Zorpworks (it answered to "formerly zorpworks", which
        nobody types), and "Qwixel Suite (beta) (Zorpcorp / Blamlabs)" never
        to Blamlabs.

        One that is neither adds NO alias of its own. The first parenthetical
        is kept as one alias because "宝玉 (Bao Yu)" is how the record is
        written. A later one, in all four names in data/ that carried one on
        2026-09-18, was the maker or the series, and making it a name did one
        thing to this repository's data: "Chula MOOC Snap" (the series) went
        from MENTIONED_ONLY to PRESENT through one of its sessions. It still
        reaches the index inside the tail alias, exactly as before."""
        m = SPLIT.match(piece or '')
        if m:
            qualifier = m.group(2).strip()
            if person or RENAME_PREFIX.match(qualifier):
                add_with_halves(qualifier)
            add_later_parentheticals(m.group(3))

    m = SPLIT.match(full)
    if m:
        head, qualifier, tail = m.group(1), m.group(2).strip(), m.group(3)
        add_with_halves(head)
        # The tail is one alias, as before, plus its halves at the slashes
        # outside its parentheticals.
        add_with_halves(tail)
        if person or RENAME_PREFIX.match(qualifier):
            add_with_halves(qualifier)
        else:
            # The parenthetical as ONE alias, as it always was: "宝玉 (Bao Yu)"
            # answers to "bao yu", and "Fanar (QCRI / HBKU)" to "qcri hbku" —
            # never to "hbku" alone. A year is never an alias (EDITION_ONLY).
            if not EDITION_ONLY.match(qualifier):
                add(qualifier)
        add_later_parentheticals(tail)
    else:
        add_with_halves(full)
    # trailing "— something" / ": something" qualifiers
    for sep in ('—', '–', ' - ', ':', '|'):
        if sep in name:
            head = norm_name(name.split(sep, 1)[0])
            if len(head) >= 3:
                out.add(head)
    return {a for a in out if a}

# ------------------------------------------------------------------ url parts

MULTI_TLD = {'co.uk', 'co.jp', 'co.kr', 'com.br', 'com.cn', 'com.au', 'com.mx',
             'co.il', 'com.tr', 'or.jp', 'ne.jp', 'ac.uk', 'edu.cn', 'gov.iq',
             'com.ar', 'com.co', 'go.kr', 'ac.jp', 'org.uk', 'co.id', 'com.vn'}

# Hosts where the SUBDOMAIN is the identity, because anyone may have one.
#
# THE BUG THIS FIXES, reproduced on 2026-09-15 with negative controls. Treating
# `github.io` as the registrable domain made every *.github.io page collide with
# every other: an invented `zzqq-invented-nothing.github.io` returned
# MENTIONED_ONLY against six real handbook pages, and an invented
# `zzqq-invented-nonexistent.hatenablog.jp` matched the two t-wada translations.
# That is the same false-presence class as the GitHub-organisation bug fixed in
# Phase II, and it was latent for connpass: the first connpass row added would
# have made every later connpass candidate read as already present.
#
# So for these suffixes the whole host is the key. `hi120ki.github.io` and
# `bliki-ja.github.io` are different entities and must compare as different.
PUBLIC_SUFFIX_HOSTS = {
    'github.io', 'gitlab.io', 'pages.dev', 'netlify.app', 'vercel.app',
    'readthedocs.io', 'hatenablog.jp', 'hatenadiary.jp', 'connpass.com',
    'substack.com', 'notion.site', 'bearblog.dev', 'hashnode.dev',
    'wordpress.com', 'blogspot.com', 'tistory.com', 'velog.io', 'medium.com',
    'gitbook.io', 'surge.sh', 'web.app', 'firebaseapp.com', 'herokuapp.com',
    'streamlit.app', 'hf.space', 'transistor.fm', 'buzzsprout.com',
    'libsyn.com', 'podbean.com', 'bsky.social',
}

def canonical_url(url):
    """The same page, however the link was copied.

    Three spellings of one thing that compared as three things:
      youtu.be/<id>             is youtube.com/watch?v=<id> (the share button)
      m.youtube.com/...         is youtube.com/... (a link copied on a phone)
      github.com/o/r.git        is github.com/o/r (a clone URL)
    Each made a catalogued video, channel or repository read as absent.
    """
    raw = (url or '').strip()
    m = re.match(r'^(https?://)(?:www\.)?youtu\.be/([A-Za-z0-9_-]{6,})(?:\?([^#]*))?', raw, re.I)
    if m:
        rest = '&'.join(p for p in (m.group(3) or '').split('&') if p)
        return f'https://youtube.com/watch?v={m.group(2)}' + (f'&{rest}' if rest else '')
    raw = re.sub(r'^(https?://)m\.youtube\.com(?=[/?#]|$)', r'\1youtube.com', raw, flags=re.I)
    raw = re.sub(r'^(https?://[^/?#]+/[^?#]*?)\.git/?(?=[?#]|$)', r'\1', raw, flags=re.I)
    return raw

def host_of(url):
    m = re.match(r'https?://([^/?#]+)', (url or '').strip(), re.I)
    if not m:
        return None
    h = m.group(1).lower().split(':')[0]
    return re.sub(r'^www\.', '', h)

def registrable(host):
    """example.co.uk from a.b.example.co.uk; keeps user-site hosts distinct."""
    if not host:
        return None
    parts = host.split('.')
    if len(parts) <= 2:
        return host
    last2 = '.'.join(parts[-2:])
    if last2 in MULTI_TLD and len(parts) >= 3:
        candidate = '.'.join(parts[-3:])
    else:
        candidate = last2
    # A bare public suffix identifies nobody. Keep the full host instead, so
    # two people's pages on the same free host do not read as the same entity.
    if candidate in PUBLIC_SUFFIX_HOSTS and host != candidate:
        return host
    return candidate

# Hosts where the PATH carries the identity, so the domain alone proves nothing.
# github.com/torvalds and github.com/rails are not the same entity.
PATH_IDENTITY = {
    'github.com': (r'^/([A-Za-z0-9][A-Za-z0-9-]{0,38})(?:/|$)', 'github'),
    'gitlab.com': (r'^/([A-Za-z0-9][\w.-]{0,38})(?:/|$)', 'gitlab'),
    'x.com': (r'^/([A-Za-z0-9_]{1,15})(?:/|$)', 'x'),
    'twitter.com': (r'^/([A-Za-z0-9_]{1,15})(?:/|$)', 'x'),
    'bsky.app': (r'^/profile/([^/?#]+)', 'bluesky'),
    'youtube.com': (r'^/(?:@([^/?#]+)|channel/([^/?#]+)|c/([^/?#]+)|user/([^/?#]+))', 'youtube'),
    'linkedin.com': (r'^/in/([^/?#]+)', 'linkedin'),
    'huggingface.co': (r'^/([^/?#]+)', 'huggingface'),
    'space.bilibili.com': (r'^/(\d+)', 'bilibili'),
    'zhihu.com': (r'^/(?:people|org)/([^/?#]+)', 'zhihu'),
    'qiita.com': (r'^/([^/?#]+)', 'qiita'),
    'zenn.dev': (r'^/([^/?#]+)', 'zenn'),
    'juejin.cn': (r'^/user/([^/?#]+)', 'juejin'),
    'twitch.tv': (r'^/([^/?#]+)', 'twitch'),
    'medium.com': (r'^/@?([^/?#]+)', 'medium'),
    'substack.com': (r'^/([^/?#]+)', 'substack'),
    'note.com': (r'^/([^/?#]+)', 'note'),
    'velog.io': (r'^/@([^/?#]+)', 'velog'),
    'dev.to': (r'^/([^/?#]+)', 'devto'),
    'stackoverflow.com': (r'^/users/(\d+)', 'stackoverflow'),
    'scholar.google.com': (r'citations\?user=([^&]+)', 'scholar'),
}

# Namespace segments that are NOT a username, on hosts whose first path
# segment usually is one. huggingface.co/datasets/Mollel/x is Mollel's dataset,
# not a user called "datasets" — but the rule below reads the first segment, so
# on 2026-09-15 eleven unrelated research benchmarks all matched each other and
# eleven People records on the single handle `huggingface:datasets`.
NAMESPACE_SEGMENTS = {
    'huggingface': {'datasets', 'spaces', 'models', 'collections', 'papers',
                    'blog', 'docs', 'learn', 'tasks', 'organizations', 'posts'},
}

# Hosts whose identity is the SUBDOMAIN, so the path must never be read as the
# handle. seattledataguy.substack.com/archive gave `substack:archive`, a handle
# every newsletter with an archive page shares.
SUBDOMAIN_IDENTITY = PUBLIC_SUFFIX_HOSTS


def handles_of(url):
    """[(platform, handle)] identity keys a URL asserts."""
    url = canonical_url(url)
    host = host_of(url)
    if not host:
        return []
    path = re.sub(r'^https?://[^/]+', '', (url or '').strip())
    if not path.startswith('/'):
        path = '/' + path
    out = []
    for h, (pat, plat) in PATH_IDENTITY.items():
        if host == h or host.endswith('.' + h):
            # On a host where a subdomain names the entity, the path names a
            # PAGE of that entity and nothing more. Read the subdomain.
            if host != h and h in SUBDOMAIN_IDENTITY:
                label = host[: -(len(h) + 1)].split('.')[-1]
                if label and label not in {'www', 'open', 'api', 'cdn'}:
                    out.append((plat, label.lower()))
                break
            m = re.search(pat, path, re.I)
            if m:
                val = next((g for g in m.groups() if g), None)
                if val and val.lower() not in {'about', 'features', 'pricing', 'blog', 'docs', 'search', 'home'}:
                    val = val.lower().strip('@')
                    # A namespace is not a person. Fall through to the owner
                    # one segment later, and key the item on its whole path.
                    ns = NAMESPACE_SEGMENTS.get(plat)
                    if ns and val in ns:
                        deeper = re.match(r'^/[^/]+/([^/?#]+)(?:/([^/?#]+))?', path)
                        if deeper:
                            owner = deeper.group(1).lower()
                            item = (deeper.group(2) or '').lower()
                            if item:
                                out.append((plat + 'item', f'{val}/{owner}/{item}'))
                            out.append(('~' + plat + 'owner', owner))
                        break
                    # An OWNER is not a REPO, and conflating them produces a
                    # false PRESENT — the mirror of the failure this file was
                    # written to prevent. If the Hub holds alibaba/MNN, then
                    # github.com/alibaba/OpenSandbox must NOT report PRESENT
                    # just because both live under `alibaba`. So a repo URL
                    # emits a strong key for the full path and a WEAK key for
                    # its owner; only a bare profile URL claims the identity.
                    if plat in ('github', 'gitlab'):
                        repo = re.match(r'^/[^/]+/([A-Za-z0-9][\w.-]{0,80})', path)
                        if repo:
                            out.append((plat + 'repo', f'{val}/{repo.group(1).lower()}'))
                            out.append(('~' + plat + 'owner', val))
                        else:
                            out.append((plat, val))
                    else:
                        out.append((plat, val))
            break
    # a mastodon-style instance path
    m = re.match(r'^/@([A-Za-z0-9_]{2,40})/?$', path)
    if m and host not in PATH_IDENTITY:
        out.append(('fediverse', m.group(1).lower()))
    return out

# Query parameters that carry the identity on hosts where the path does not.
IDENTIFYING_PARAMS = ('channel_id', 'playlist_id', 'list', 'user', 'v', 'id')

# Query parameters that identify the CLICK, not the page. The only ones
# dropped on an ordinary host: everything else in a query may be the identity.
def is_tracking_param(key):
    k = key.lower()
    return k.startswith('utm_') or k in ('fbclid', 'gclid', 'ref')


def url_key(url):
    """A URL reduced to something that identifies ONE page, or None.

    Returning None matters as much as returning a key. On a platform host the
    domain proves nothing — that is why PATH_IDENTITY exists — and the path is
    very often shared by every member of the platform. Dropping the query
    string then leaves a string that is byte-identical for everybody:

        youtube.com/feeds/videos.xml?channel_id=UC...  -> youtube.com/feeds/videos.xml
        youtube.com/watch?v=...                        -> youtube.com/watch

    Measured on 2026-09-15 against this repository, that collapse made every
    person holding a YouTube feed URL match all 25 YouTube rows in the
    catalogue, and an invented ?v= matched 19 landscape rows and two docs
    pages. So: on a PATH_IDENTITY host whose path yielded no handle, the
    identity is in the query or it is nowhere — keep the identifying
    parameters if there are any, and otherwise emit no key at all.
    """
    raw = canonical_url(url)
    u = re.sub(r'^https?://(www\.)?', '', raw.lower())
    query = re.search(r'\?([^#]*)', u)
    u = re.sub(r'[?#].*$', '', u).rstrip('/')
    host = host_of(raw)
    pairs = [p.partition('=') for p in (query.group(1).split('&') if query else []) if p]
    if host and any(host == h or host.endswith('.' + h) for h in PATH_IDENTITY):
        if not handles_of(raw):
            kept = [f'{k}={v}' for k, _, v in pairs if k in IDENTIFYING_PARAMS and v]
            if not kept:
                return None
            return f'{u}?{"&".join(sorted(kept))}'
        return u
    # On an ordinary host the query is part of the page's identity, and
    # dropping it is the same collapse as the YouTube one above, one level
    # down: ocw.uc3m.es/course/view.php?id=316 and ?id=207 are two courses,
    # and an invented ?id= matched all four UC3M rows. Keep every parameter
    # except the click-tracking ones, in a fixed order.
    kept = sorted(f'{k}={v}' if s else k for k, s, v in pairs if not is_tracking_param(k))
    return f'{u}?{"&".join(kept)}' if kept else u

# ------------------------------------------------------------------ the index

def add(idx, plane, key, ref):
    if not key:
        return
    idx.setdefault(plane, {}).setdefault(key, [])
    if ref not in idx[plane][key]:
        idx[plane][key].append(ref)

def note_qualifier(idx, name, ref, person=False):
    """Which records carry each first parenthetical (first_qualifier())."""
    q = first_qualifier(name, person=person)
    if q:
        add(idx, 'qualifier', q, ref)

def drop_shared_qualifiers(idx):
    """A parenthetical two or more records share is their publisher or their
    series, not a name any of them answers to: take those records off that
    name. A record whose WHOLE name is the qualifier ("DeepLearning.AI")
    keeps it."""
    names = idx.get('name', {})
    for q, refs in (idx.get('qualifier') or {}).items():
        if len(refs) >= 2 and q in names:
            names[q] = [r for r in names[q] if r not in refs]
            if not names[q]:
                del names[q]

def walk_links(obj):
    """Every https URL anywhere inside a record."""
    found = []
    def rec(o):
        if isinstance(o, str):
            for m in re.finditer(r'https?://[^\s"\'<>)\]]+', o):
                found.append(m.group(0).rstrip('.,;'))
        elif isinstance(o, dict):
            for v in o.values():
                rec(v)
        elif isinstance(o, list):
            for v in o:
                rec(v)
    rec(obj)
    return found

def index_urls(idx, ref, urls):
    for u in urls:
        u = canonical_url(u)
        add(idx, 'url', url_key(u), ref)
        add(idx, 'domain', registrable(host_of(u)), ref)
        for plat, h in handles_of(u):
            add(idx, 'handle', f'{plat}:{h}', ref)

def read_json_if_present(path):
    return json.load(open(path, encoding='utf8')) if os.path.exists(path) else None

def index_registry(idx, texts, registry, entries=None):
    """data/retired-ids.json: ids the Hub removed on purpose, with the reason.

    Its refs are `registry:landscape:<id>` and `registry:people:<id>`, and a
    strong hit on one of them is its own verdict (RETIRED): the candidate was
    catalogued once and taken out, and the reason says whether to re-add it.
    `entries` (ref -> the entry's name/reason/removed/replacedBy) is kept in the
    cache so a verdict can quote the reason instead of pointing at a file."""
    for block in ('landscape', 'people'):
        for rid, entry in sorted((registry.get(block) or {}).items()):
            if not isinstance(entry, dict):
                continue
            ref = f'registry:{block}:{rid}'
            if entries is not None:
                entries[ref] = {k: entry.get(k) for k in ('name', 'reason', 'removed', 'replacedBy') if entry.get(k)}
            for a in aliases(entry.get('name'), person=(block == 'people')):
                add(idx, 'name', a, ref)
            note_qualifier(idx, entry.get('name'), ref, person=(block == 'people'))
            add(idx, 'id', norm_name(rid), ref)
            index_urls(idx, ref, walk_links(entry))
            prose = ' '.join(filter(None, [entry.get('name'), entry.get('reason')]))
            texts.append([ref, fold_diacritics(nfkc(prose)).lower()])

def index_tracked(idx, texts, prefix, items):
    """The watchlist and the verification queue: things a maintainer is
    waiting on. On neither list is a thing IN the catalogue."""
    for item in items:
        if not isinstance(item, dict) or not item.get('name'):
            continue
        ref = f"{prefix}:{norm_name(item['name']).replace(' ', '-')}"
        for a in aliases(item.get('name')):
            add(idx, 'name', a, ref)
        note_qualifier(idx, item.get('name'), ref)
        index_urls(idx, ref, walk_links({'url': item.get('url')}))
        prose = ' '.join(filter(None, [item.get('name'), item.get('note')]))
        texts.append([ref, fold_diacritics(nfkc(prose)).lower()])

def build():
    idx = {}
    texts = []          # (ref, lowered prose) for the free-text plane

    # ---- People
    people = json.load(open(os.path.join(ROOT, 'data/people.json'), encoding='utf8'))['people']
    for p in people:
        ref = f"people:{p['id']}"
        for a in aliases(p.get('name'), person=True):
            add(idx, 'name', a, ref)
        add(idx, 'id', norm_name(p['id']), ref)
        index_urls(idx, ref, walk_links(p))
        prose = ' '.join(filter(None, [
            p.get('name'), p.get('role'), p.get('org'), p.get('publishes'),
            p.get('landmark'), p.get('recommendedFor'), p.get('note'),
            ' '.join(e.get('shows', '') for e in (p.get('evidence') or [])),
        ]))
        texts.append([ref, fold_diacritics(nfkc(prose)).lower()])

    # ---- Landscape source (names live here; the generated file drops them)
    for f in glob.glob(os.path.join(ROOT, 'data/landscape-source/**/*.json'), recursive=True):
        d = json.load(open(f, encoding='utf8'))
        items = d if isinstance(d, list) else (d.get('items') or [])
        shelf = os.path.basename(f)[:-5]
        for it in items:
            if not isinstance(it, dict):
                continue
            # A tombstone (status "retired") is on no reader-facing surface —
            # plugins/scalable-search.js drops it from the index for the same
            # reason, and `landscape:find` prints it with no surfaces at all.
            # Its identity lives in data/retired-ids.json, indexed below, which
            # answers RETIRED and quotes the reason. Leaving it on this plane
            # made `--name Rwaq` answer PRESENT: the green light this matcher
            # exists to refuse.
            if it.get('status') == 'retired':
                continue
            key = it.get('id') or it.get('permalink') or ''
            ref = f"landscape:{shelf}:{key}"
            for a in aliases(it.get('name')):
                add(idx, 'name', a, ref)
            note_qualifier(idx, it.get('name'), ref)
            add(idx, 'id', norm_name(key), ref)
            if it.get('permalink'):
                add(idx, 'permalink', it['permalink'].lower(), ref)
            index_urls(idx, ref, walk_links(it))
            prose = ' '.join(filter(None, [
                it.get('name'), it.get('summary'), it.get('landmark'),
                it.get('recommendedFor'), it.get('lifecycleNote'),
                ' '.join(str(x.get('value', '')) for x in (it.get('facts') or [])),
            ]))
            texts.append([ref, fold_diacritics(nfkc(prose)).lower()])

    # ---- docs/** : title, slug, and the WHOLE body. This is the plane that
    # would have caught Al Sweigart and "Alice and Bob Learn Secure Coding".
    for f in glob.glob(os.path.join(ROOT, 'docs/**/*.md*'), recursive=True):
        rel = os.path.relpath(f, ROOT)
        ref = f"docs:{rel}"
        body = open(f, encoding='utf8', errors='replace').read()
        m = re.search(r'^title:\s*["\']?(.+?)["\']?\s*$', body, re.M)
        if m:
            for a in aliases(m.group(1)):
                add(idx, 'name', a, ref)
            note_qualifier(idx, m.group(1), ref)
        add(idx, 'id', norm_name(os.path.basename(f).rsplit('.', 1)[0]), ref)
        index_urls(idx, ref, walk_links(body))
        texts.append([ref, fold_diacritics(nfkc(body)).lower()])

    # ---- The lists that are about the catalogue without being in it. A
    # candidate the Hub deliberately REMOVED, or is already watching, is not
    # a gap, and reporting it as NOT_FOUND sends somebody off to add it again.
    registry = read_json_if_present(REGISTRY)
    registry_entries = {}
    if registry is not None:
        index_registry(idx, texts, registry, registry_entries)
    for path, prefix in TRACKED_LISTS:
        doc = read_json_if_present(path)
        if doc is not None:
            index_tracked(idx, texts, prefix, doc.get('items') or [])

    drop_shared_qualifiers(idx)
    out = {'schema': SCHEMA, 'planes': idx, 'texts': texts, 'registry': registry_entries,
           'counts': {p: len(v) for p, v in idx.items()},
           'records': len(texts)}
    # Builders can overlap during independent duplicate checks. Write beside
    # the cache, close the complete document, then publish it atomically so a
    # reader sees either complete snapshot, never a truncated JSON document.
    directory = os.path.dirname(CACHE)
    os.makedirs(directory, exist_ok=True)
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(mode='w', encoding='utf8', dir=directory,
                                         prefix='.hub-index-', suffix='.tmp', delete=False) as output:
            temporary = output.name
            json.dump(out, output, ensure_ascii=False)
        os.replace(temporary, CACHE)
    finally:
        if temporary is not None:
            try:
                os.unlink(temporary)
            except FileNotFoundError:
                pass
    return out

def source_files():
    """Everything the index is built from, this script included: a change to
    how a key is computed makes every cached key wrong."""
    files = [os.path.abspath(__file__), os.path.join(ROOT, 'data/people.json'), REGISTRY]
    files += [p for p, _ in TRACKED_LISTS]
    files += glob.glob(os.path.join(ROOT, 'data/landscape-source/**/*.json'), recursive=True)
    files += glob.glob(os.path.join(ROOT, 'docs/**/*.md*'), recursive=True)
    return [f for f in files if os.path.exists(f)]

def cache_is_stale():
    """Why the cache is out of date, or None.

    The cache used to be read forever once built. An index older than the
    data answers "absent" about everything added since — the one failure this
    tool exists to prevent — and nothing said so."""
    if not os.path.exists(CACHE):
        return 'no cache yet'
    built = os.path.getmtime(CACHE)
    newer = [f for f in source_files() if os.path.getmtime(f) > built]
    if newer:
        return f'{len(newer)} source file(s) changed since the cache was built, e.g. {os.path.relpath(newer[0], ROOT)}'
    return None

def load():
    reason = cache_is_stale()
    if reason:
        print(f'hubmatch: rebuilding the index ({reason})', file=sys.stderr)
        return build()
    ix = json.load(open(CACHE, encoding='utf8'))
    if ix.get('schema') != SCHEMA:
        print('hubmatch: rebuilding the index (built by an older hubmatch)', file=sys.stderr)
        return build()
    return ix

# ------------------------------------------------------------------- querying

def query(ix, name=None, urls=(), handles=(), extra_text=()):
    planes = ix['planes']
    hits = {}          # ref -> [reasons]
    def hit(ref, why):
        hits.setdefault(ref, [])
        if why not in hits[ref]:
            hits[ref].append(why)

    # The candidate's own parenthetical, when any record already uses it as a
    # qualifier, is a publisher it shares with them: advisory, never a match.
    own = first_qualifier(name)
    shared = own if own and own in planes.get('qualifier', {}) else None
    for a in aliases(name):
        for ref in planes.get('name', {}).get(a, []):
            hit(ref, f'qualifier~{a}' if a == shared else f'name=={a}')
        for ref in planes.get('id', {}).get(a.replace(' ', '-'), []):
            hit(ref, f'qualifier~{a}' if a == shared else f'id=={a}')

    for u in urls:
        u = canonical_url(u)
        k = url_key(u)
        for ref in planes.get('url', {}).get(k, []):
            hit(ref, f'url=={k}')
        for plat, h in handles_of(u):
            key = f'{plat}:{h}'
            for ref in planes.get('handle', {}).get(key, []):
                # A '~' plane is advisory only: it never reaches `matched`
                # below, because the strong/weak split keys on the '==' forms.
                hit(ref, (f'weak-owner~{key}' if plat.startswith('~') else f'handle=={key}'))
        d = registrable(host_of(u))
        # A domain hit is weak on shared hosts and strong on a personal domain.
        if d and d not in {'github.com', 'x.com', 'twitter.com', 'youtube.com',
                           'bsky.app', 'linkedin.com', 'medium.com', 'substack.com',
                           'huggingface.co', 'qiita.com', 'zenn.dev', 'note.com',
                           'bilibili.com', 'zhihu.com', 'juejin.cn', 'dev.to',
                           'arxiv.org', 'discord.com', 'discord.gg'}:
            for ref in planes.get('domain', {}).get(d, []):
                hit(ref, f'domain=={d}')

    for h in handles:
        for ref in planes.get('handle', {}).get(h.lower(), []):
            hit(ref, f'handle=={h.lower()}')

    # Free-text plane, in two modes.
    #
    # Exact substring alone is not enough, and the proof is the case this was
    # written for: "Alice and Bob Learn Secure Coding" is in the Hub, inside
    # Tanya Janca's `role`, written as "the Alice and Bob Learn books". The full
    # title is nowhere in the repository. Exact substring said NOT_FOUND, which
    # is the Phase I failure reproduced by a matcher built to prevent it.
    #
    # So the second mode scores TOKEN OVERLAP: what share of a candidate's
    # significant tokens a record's prose carries. It is reported separately and
    # never counted as a strong match.
    needles = [fold_diacritics(nfkc(t)).lower() for t in ([name] if name else []) + list(extra_text)]
    needles = [n for n in needles if len(n) >= 4]
    STOP = {'the', 'and', 'for', 'with', 'from', 'your', 'you', 'how', 'what',
            'com', 'org', 'www', 'http', 'https', 'a', 'an', 'of', 'to', 'in'}
    token_sets = []
    for n in needles:
        toks = [t for t in re.split(r'[^0-9a-z\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\u0400-\u04ff\u0600-\u06ff]+', norm_name(n))
                if len(t) >= 3 and t not in STOP]
        if len(toks) >= 2:
            token_sets.append((n, toks))

    # Token overlap without a rarity test is noise, and the same case proves it:
    # scoring "alice and bob learn secure coding" by share alone put three
    # security handbook pages above the ONE record that names the book, because
    # they carry "learn secure coding" and nothing else. So the RAREST token of
    # the candidate must be present — "alice" and "bob" discriminate, "learn"
    # and "coding" do not — and hits are ranked by the total rarity they carry.
    import math
    blobs = ix['texts']
    df = {}
    for _, toks in token_sets:
        for t in toks:
            if t not in df:
                df[t] = sum(1 for _, b in blobs if t in b)
    N = max(1, len(blobs))

    exact_hits, partial_hits = [], []
    for ref, blob in blobs:
        matched_exact = False
        for n in needles:
            if n in blob:
                exact_hits.append({'ref': ref, 'why': f'text~{n}'})
                matched_exact = True
                break
        if matched_exact:
            continue
        for n, toks in token_sets:
            rarest = min(toks, key=lambda t: df.get(t, N))
            if rarest not in blob:
                continue
            present = [t for t in toks if t in blob]
            share = len(present) / len(toks)
            if len(present) >= 2 and share >= 0.6:
                weight = sum(math.log(N / max(1, df.get(t, N))) for t in present)
                partial_hits.append({
                    'ref': ref,
                    'why': f'text~partial {len(present)}/{len(toks)} [{" ".join(present)}] of "{n}" (rarest \'{rarest}\' in {df.get(rarest)} records)',
                    'rank': weight})
                break
    order = {}
    for th in exact_hits[:40]:
        hit(th['ref'], th['why'])
        order.setdefault(th['ref'], -1)
    partial_hits.sort(key=lambda x: -x['rank'])
    for i, th in enumerate(partial_hits[:15]):
        hit(th['ref'], th['why'])
        order.setdefault(th['ref'], i)
    query._order = order

    # Fuzzy: PROPOSES ONLY. Never merged into matched.
    possible = []
    if name:
        keys = list(planes.get('name', {}).keys())
        for a in aliases(name):
            for close in difflib.get_close_matches(a, keys, n=5, cutoff=0.86):
                if close in {x.split('==', 1)[1] for r in hits for x in hits[r] if x.startswith('name==')}:
                    continue
                for ref in planes['name'][close]:
                    possible.append({'ref': ref, 'why': f'fuzzy name~{close}'})

    strong = {r: w for r, w in hits.items()
              if any(x.startswith(('url==', 'handle==', 'name==', 'id==', 'permalink==')) for x in w)}
    order = getattr(query, '_order', {})
    weak = {r: w for r, w in hits.items() if r not in strong}
    weak_sorted = sorted(weak.items(), key=lambda kv: (order.get(kv[0], 999), kv[0]))
    return {
        'query': {'name': name, 'urls': list(urls), 'handles': list(handles)},
        'verdict': verdict_for(strong, weak),
        'matched': [{'ref': r, 'why': w} for r, w in sorted(strong.items())][:25],
        'mentioned_in': [{'ref': r, 'why': w} for r, w in weak_sorted][:25],
        'retired': [{'ref': r, 'why': w, 'entry': ix.get('registry', {}).get(r, {})}
                    for r, w in sorted(strong.items()) if r.startswith('registry:')],
        'possible_fuzzy': possible[:10],
        'note': NOTE,
    }

# Which kind of record a strong hit landed on decides what "present" means.
#
# PRESENT used to cover all of them, and a People record is not a catalogue
# entry: a person being listed says nothing about whether their course, their
# repository or their videos are catalogued, and a verdict that folds the two
# together hides exactly the gap a seed-list review is looking for. So the
# verdict now says WHERE, most-catalogued first:
#   PRESENT                 a landscape row or a docs page is that entity
#   PRESENT_AS_PERSON_ONLY  only a People record is — the person is listed,
#                           their work may not be
#   RETIRED                 only data/retired-ids.json — removed on purpose;
#                           read the reason before re-adding it
#   TRACKED_ONLY            only the watchlist / verification queue — known
#                           and waiting, not catalogued
CATALOGUE_PREFIXES = ('landscape:', 'docs:')
TRACKED_PREFIXES = ('watchlist:', 'verification-queue:')

def verdict_for(strong, weak):
    refs = list(strong)
    if any(r.startswith(CATALOGUE_PREFIXES) for r in refs):
        return 'PRESENT'
    if any(r.startswith('people:') for r in refs):
        return 'PRESENT_AS_PERSON_ONLY'
    if any(r.startswith('registry:') for r in refs):
        return 'RETIRED'
    if any(r.startswith(TRACKED_PREFIXES) for r in refs):
        return 'TRACKED_ONLY'
    return 'MENTIONED_ONLY' if weak else 'NOT_FOUND'

NOTE = ('MENTIONED_ONLY means the text appears somewhere but no record is that entity — read the refs '
        'before calling it absent. PRESENT_AS_PERSON_ONLY means a People record matched and no catalogue '
        'row or docs page did. RETIRED means data/retired-ids.json lists it; `retired` quotes the reason and any replacedBy. '
        'possible_fuzzy is never a match.')

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--build', action='store_true')
    ap.add_argument('--name')
    ap.add_argument('--url', action='append', default=[])
    ap.add_argument('--handle', action='append', default=[])
    ap.add_argument('--text', action='append', default=[])
    ap.add_argument('--json')
    ap.add_argument('--batch')
    a = ap.parse_args()
    if a.build:
        ix = build()
        print(json.dumps({'built': True, 'planes': ix['counts'], 'records': ix['records']}, indent=1))
        return
    ix = load()
    if a.batch:
        cands = json.load(open(a.batch, encoding='utf8'))
        print(json.dumps([query(ix, c.get('name'), c.get('urls', []), c.get('handles', []),
                                c.get('text', [])) for c in cands], ensure_ascii=False, indent=1))
        return
    if a.json:
        c = json.loads(a.json)
        print(json.dumps(query(ix, c.get('name'), c.get('urls', []), c.get('handles', []),
                               c.get('text', [])), ensure_ascii=False, indent=1))
        return
    print(json.dumps(query(ix, a.name, a.url, a.handle, a.text), ensure_ascii=False, indent=1))

if __name__ == '__main__':
    main()
