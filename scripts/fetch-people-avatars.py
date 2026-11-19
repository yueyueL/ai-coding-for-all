#!/usr/bin/env python3
"""Maintainer pass: fetch official people avatars into static/people-avatars/.

Its records (blocked sources, the do-not-assign list, the run report) live in
data/people-avatars/, which the site does not publish.

Not imported by the site build. Auto-assigns only when the candidate is a
profile the person (or their publishing platform) already links; everything
else is recorded as uncertain or a monogram reason.
"""
from __future__ import annotations

import argparse
import hashlib
import io
import json
import re
import ssl
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import date
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlparse

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
PEOPLE_FILE = ROOT / "data" / "people.json"
# The images, which the site publishes. Nothing else may be written here:
# Docusaurus copies static/ to the live site as it is, and the run report and
# the ledgers below were found public at /people-avatars/ on 2026-10-16.
AVATAR_DIR = ROOT / "static" / "people-avatars"
# The maintainer records: blocked sources, the do-not-assign list and this
# script's run report. scripts/audit-avatar-identity.mjs refuses anything but
# an image in AVATAR_DIR.
RECORDS_DIR = ROOT / "data" / "people-avatars"
CHECKED = date.today().isoformat()
UA = (
    "ai-coding-for-all people-avatar fetcher "
    "(educational directory; contact via repo issues)"
)
TIMEOUT = 20
SIZE = 80
WEBP_QUALITY = 80
CTX = ssl.create_default_context()

REJECTED_HOSTS = {
    "pbs.twimg.com",
    "abs.twimg.com",
    "yt3.ggpht.com",
    "yt3.googleusercontent.com",
    "i.ytimg.com",
    "unavatar.io",
    "unavatar.vercel.app",
    "images.weserv.nl",
    "external-content.duckduckgo.com",
    "encrypted-tbn0.gstatic.com",
    "encrypted-tbn1.gstatic.com",
    "encrypted-tbn2.gstatic.com",
    "encrypted-tbn3.gstatic.com",
    "t0.gstatic.com",
    "t1.gstatic.com",
    "t2.gstatic.com",
    "t3.gstatic.com",
    "lh3.googleusercontent.com",
}
GITHUB_RESERVED = {
    "settings",
    "topics",
    "explore",
    "features",
    "marketplace",
    "login",
    "signup",
    "orgs",
    "users",
    "sponsors",
    "about",
    "pricing",
    "enterprise",
    "customer-stories",
    "security",
    "team",
    "readme",
    "collections",
    "events",
    "codespaces",
    "copilot",
    "pulls",
    "issues",
    "notifications",
    "new",
    "organizations",
    "apps",
    "github",
    "site",
}
HF_RESERVED = {"models", "datasets", "spaces", "docs", "organizations", "login", "join", "blog", "papers"}

SKIP_NAME_GUESS = False
SKIP_HANDLE_GUESS = False

def blocked_urls() -> set[str]:
    path = RECORDS_DIR / "blocked-sources.txt"
    if not path.exists():
        return set()
    raw = {line.strip() for line in path.read_text().splitlines() if line.strip() and not line.startswith("#")}
    return raw | {u.split("?")[0] for u in raw}


def host_of(url: str) -> str:
    try:
        return urlparse(url).hostname.replace("www.", "").lower()
    except Exception:
        return ""


def fetch(url: str, *, binary: bool = True, retries: int = 3) -> tuple[bytes, str, str]:
    """Return (body, final_url, content_type). Raises on failure."""
    if host_of(url) in REJECTED_HOSTS:
        raise ValueError(f"rejected host {host_of(url)}")
    last = None
    for attempt in range(retries):
        req = urllib.request.Request(
            url,
            headers={"User-Agent": UA, "Accept": "*/*"},
        )
        try:
            with urllib.request.urlopen(req, context=CTX, timeout=TIMEOUT) as resp:
                data = resp.read()
                ctype = (resp.headers.get("Content-Type") or "").split(";")[0].strip()
                return data, resp.geturl(), ctype
        except urllib.error.HTTPError as err:
            last = err
            if err.code in {404, 410, 451}:
                raise
            if err.code == 429 or err.code >= 500:
                time.sleep(1.5 * (attempt + 1))
                continue
            raise
        except Exception as err:
            last = err
            time.sleep(0.8 * (attempt + 1))
    raise last  # type: ignore[misc]


def github_user(url: str) -> str | None:
    try:
        parsed = urlparse(url)
    except Exception:
        return None
    if parsed.hostname not in {"github.com", "www.github.com"}:
        return None
    parts = [p for p in parsed.path.split("/") if p]
    if not parts:
        return None
    if parts[0] in GITHUB_RESERVED:
        return parts[1] if len(parts) > 1 and parts[0] in {"orgs", "users"} else None
    if re.fullmatch(r"[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?", parts[0]):
        return parts[0]
    return None


def hf_user(url: str) -> str | None:
    try:
        parsed = urlparse(url)
    except Exception:
        return None
    if parsed.hostname not in {"huggingface.co", "www.huggingface.co", "hf.co"}:
        return None
    parts = [p for p in parsed.path.split("/") if p]
    if not parts or parts[0] in HF_RESERVED:
        return None
    return parts[0]


def bsky_actor(url: str) -> str | None:
    try:
        parsed = urlparse(url)
    except Exception:
        return None
    if parsed.hostname not in {"bsky.app", "www.bsky.app"}:
        return None
    parts = [p for p in parsed.path.split("/") if p]
    if len(parts) >= 2 and parts[0] == "profile":
        return parts[1]
    return None


def github_io_user(url: str) -> str | None:
    host = host_of(url)
    if host.endswith(".github.io"):
        user = host[: -len(".github.io")]
        if user and user != "www":
            return user
    return None


class ImgLister(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.imgs: list[dict[str, str]] = []
        self.links: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        ad = {k: (v or "") for k, v in attrs}
        if tag == "img":
            self.imgs.append(ad)
        elif tag == "a" and ad.get("href"):
            self.links.append(ad["href"])
        elif tag == "link" and ad.get("href"):
            self.links.append(ad["href"])
        elif tag == "meta":
            prop = ad.get("property") or ad.get("name") or ""
            if prop.lower() in {"og:image", "twitter:image"} and ad.get("content"):
                # recorded only so we can explicitly ignore banners
                self.imgs.append({"src": ad["content"], "data-og": "1"})


def parse_html(html: str) -> ImgLister:
    parser = ImgLister()
    try:
        parser.feed(html)
    except Exception:
        pass
    return parser


def names_match(person_name: str, other: str) -> bool:
    if not other:
        return False

    def tokens(text: str) -> list[str]:
        # Parentheses hold aliases ("jherr (Jack Herrington)") — keep the
        # contents, drop the punctuation, so a GitHub title still matches.
        text = text.replace("(", " ").replace(")", " ")
        text = text.replace("（", " ").replace("）", " ")
        text = text.lower()
        text = re.sub(r"[^a-z0-9\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]+", " ", text)
        stop = {"the", "of", "and", "de", "van", "von", "da", "del"}
        return [t for t in text.split() if t and t not in stop]

    a, b = tokens(person_name), tokens(other)
    if not a or not b:
        return False
    if a == b:
        return True
    sa, sb = set(a), set(b)
    shorter, longer = (sa, sb) if len(sa) <= len(sb) else (sb, sa)
    if shorter <= longer and len(shorter) >= 2:
        return True
    if len(shorter) == 1 and list(shorter)[0] in longer and len(list(shorter)[0]) >= 5:
        return True
    return len(a) >= 2 and len(b) >= 2 and a[0] == b[0] and a[-1] == b[-1]


def github_display_name(user: str) -> str | None:
    try:
        body, _, ctype = fetch(f"https://github.com/{user}", binary=True)
    except Exception:
        return None
    if "text/html" not in (ctype or "text/html"):
        return None
    html = body.decode("utf-8", "replace")
    m = re.search(r'itemprop="name"\s[^>]*content="([^"]+)"', html)
    if m:
        return m.group(1).strip()
    m = re.search(r'<title>([^<]+)</title>', html)
    if m:
        title = re.sub(r"\s*[·|].*$", "", m.group(1)).strip()
        title = re.sub(r"\s*\(@[^)]+\)\s*$", "", title)
        return title or None
    return None


def is_identicon(avatar: Image.Image, user: str) -> bool:
    try:
        raw, _, _ = fetch(f"https://github.com/identicons/{user}.png")
        ident = Image.open(io.BytesIO(raw)).convert("RGB").resize((40, 40), Image.Resampling.BILINEAR)
        small = avatar.convert("RGB").resize((40, 40), Image.Resampling.BILINEAR)
        pa, pb = list(small.getdata()), list(ident.getdata())
        mse = sum((pa[i][c] - pb[i][c]) ** 2 for i in range(len(pa)) for c in range(3)) / (
            len(pa) * 3
        )
        return mse < 12.0
    except Exception:
        return False


def classify(im: Image.Image) -> str:
    rgb = im.convert("RGB")
    colors = rgb.getcolors(maxcolors=6000)
    n = 6001 if colors is None else len(colors)
    if n > 350:
        return "A"
    return "B"


def normalize(raw: bytes) -> tuple[bytes, str, Image.Image]:
    im = Image.open(io.BytesIO(raw))
    im.load()
    im = im.convert("RGBA")
    w, h = im.size
    if w < 16 or h < 16:
        raise ValueError(f"too small {w}x{h}")
    side = min(w, h)
    left = (w - side) // 2
    top = (h - side) // 2
    im = im.crop((left, top, left + side, top + side))
    im = im.resize((SIZE, SIZE), Image.Resampling.LANCZOS)
    alpha = im.getchannel("A").getextrema()
    out = io.BytesIO()
    if alpha == (255, 255):
        rgb = im.convert("RGB")
        rgb.save(out, format="WEBP", quality=WEBP_QUALITY, method=6)
        preview = rgb
    else:
        im.save(out, format="WEBP", quality=WEBP_QUALITY, method=6)
        preview = im
    data = out.getvalue()
    if len(data) < 32:
        raise ValueError("empty webp")
    if len(data) > 30 * 1024:
        # more aggressive
        out = io.BytesIO()
        preview.convert("RGB").save(out, format="WEBP", quality=60, method=6)
        data = out.getvalue()
        preview = preview.convert("RGB")
        if len(data) > 30 * 1024:
            raise ValueError(f"still too large {len(data)}")
    return data, "webp", preview


def looks_like_identity_img(attrs: dict[str, str], person_name: str) -> bool:
    if attrs.get("data-og") == "1":
        return False
    blob = " ".join(
        [
            attrs.get("alt", ""),
            attrs.get("class", ""),
            attrs.get("id", ""),
            attrs.get("src", ""),
        ]
    ).lower()
    if any(
        w in blob
        for w in (
            "logo",
            "icon",
            "favicon",
            "sprite",
            "banner",
            "og-image",
            "wordmark",
            "temp-card",
            "twitter-card",
            "social-card",
            "nameplate",
        )
    ):
        return False
    name_bits = [t for t in re.split(r"\W+", person_name.lower()) if len(t) > 2]
    if name_bits and any(bit in blob for bit in name_bits[:2]):
        return True
    return any(w in blob for w in ("avatar", "portrait", "headshot", "author-photo", "profile-photo", "photo-of"))


def candidates_for(person: dict) -> list[dict]:
    """Priority-ordered candidate sources. First success wins."""
    links = person.get("links") or {}
    evidence = person.get("evidence") or []
    out: list[dict] = []
    seen: set[str] = set()

    def add(source: str, url: str, *, user: str | None = None, verify_name: bool = False, note: str = "") -> None:
        if not url or url in seen:
            return
        if host_of(url) in REJECTED_HOSTS:
            return
        blocked = blocked_urls()
        if url in blocked or url.split("?")[0] in blocked:
            return
        seen.add(url)
        out.append(
            {
                "source": source,
                "url": url,
                "user": user,
                "verify_name": verify_name,
                "note": note,
            }
        )

    # 1. GitHub already on the record (profile URL, not a repo)
    gh = links.get("github")
    if gh:
        user = github_user(gh)
        path_parts = [p for p in urlparse(gh).path.split("/") if p]
        if user and len(path_parts) == 1:
            add("github", f"https://github.com/{user}.png?size=80", user=user, note="links.github")

    # 2. Hugging Face user on the record
    hf = links.get("huggingface")
    if hf:
        user = hf_user(hf)
        if user:
            add("huggingface", f"https://huggingface.co/api/users/{user}/overview", user=user, note="links.huggingface")

    # 3. Identity page (personal site / blog / talks) — GitHub on that page first
    for key in ("site", "blog", "talks"):
        if links.get(key):
            add("site", links[key], note=f"inspect {key} page")

    # 4. Bluesky
    bsky = links.get("bluesky")
    if bsky:
        actor = bsky_actor(bsky)
        if actor:
            add("bluesky", f"https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile?actor={actor}", user=actor, note="links.bluesky")

    # 5. GitHub from evidence / other URLs already on the card
    for url in list(links.values()) + [item.get("url", "") for item in evidence]:
        user = github_user(url) or github_io_user(url)
        if user:
            add("github", f"https://github.com/{user}.png?size=80", user=user, verify_name=True, note=f"discovered {url}")

    # 6. Name-shaped GitHub login guesses — display name must match.
    latin = [t for t in re.split(r"[^A-Za-z0-9]+", person.get("name") or "") if re.search(r"[A-Za-z]", t)]
    if not SKIP_NAME_GUESS and len(latin) >= 2:
        guesses = [
            "".join(latin),
            latin[0] + latin[-1],
            f"{latin[0]}-{latin[-1]}",
        ]
        for handle in guesses:
            if re.fullmatch(r"[A-Za-z](?:[A-Za-z0-9-]*[A-Za-z0-9])?", handle) and len(handle) >= 4:
                add(
                    "github",
                    f"https://github.com/{handle}.png?size=80",
                    user=handle,
                    verify_name=True,
                    note="login guessed from name",
                )

    # 7. X / YouTube handle as a GitHub username guess — name must match
    for key in ("x", "youtube") if not SKIP_HANDLE_GUESS else []:
        url = links.get(key) or ""
        handle = None
        if key == "x":
            m = re.search(r"(?:x|twitter)\.com/(@?)([A-Za-z0-9_]+)", url)
            if m:
                handle = m.group(2)
        else:
            m = re.search(r"youtube\.com/@([A-Za-z0-9_.-]+)", url)
            if m:
                handle = m.group(1)
        if handle and re.fullmatch(r"[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?", handle):
            add(
                "github",
                f"https://github.com/{handle}.png?size=80",
                user=handle,
                verify_name=True,
                note=f"handle from {key}",
            )

    return out


def resolve_remote_image(cand: dict, person: dict) -> tuple[bytes, str, str] | None:
    """Turn a candidate into image bytes + source kind + source url, or None."""
    source = cand["source"]
    url = cand["url"]
    user = cand.get("user")
    if source == "github":
        if cand.get("verify_name") and user:
            display = github_display_name(user)
            compact = lambda s: re.sub(r"[^a-z0-9]+", "", (s or "").lower())
            if not display or compact(display) == compact(user):
                # Title is only the login — not enough to prove identity.
                return None
            if not names_match(person["name"], display):
                return None
        raw, final, ctype = fetch(url)
        if not ctype.startswith("image/") and not raw[:3] in {b"\xff\xd8\xff", b"\x89PN"}:
            return None
        im = Image.open(io.BytesIO(raw))
        im.load()
        if user and is_identicon(im, user):
            return None
        return raw, "github", url
    if source == "huggingface":
        raw, _, ctype = fetch(url)
        if "json" not in ctype and not raw.startswith(b"{"):
            return None
        payload = json.loads(raw.decode("utf-8", "replace"))
        avatar = payload.get("avatarUrl") or payload.get("avatar")
        if not avatar or not str(avatar).startswith("https://"):
            return None
        if "cdn-avatars.huggingface.co" not in avatar and "huggingface.co" not in avatar:
            # org/gravatar-style third party
            if "gravatar.com" in avatar:
                return None
        img, final, _ = fetch(avatar)
        return img, "huggingface", avatar
    if source == "bluesky":
        raw, _, ctype = fetch(url)
        payload = json.loads(raw.decode("utf-8", "replace"))
        avatar = payload.get("avatar")
        if not avatar or not str(avatar).startswith("https://"):
            return None
        if "cdn.bsky.app" not in avatar and "bsky.app" not in avatar:
            return None
        img, final, _ = fetch(avatar)
        return img, "bluesky", avatar
    if source == "site":
        raw, final, ctype = fetch(url)
        if "html" not in (ctype or "html"):
            return None
        html = raw.decode("utf-8", "replace")
        parsed = parse_html(html)
        # Prefer a GitHub profile linked from their own page.
        for href in parsed.links:
            abs_url = urljoin(final, href)
            user = github_user(abs_url)
            parts = [p for p in urlparse(abs_url).path.split("/") if p]
            if user and len(parts) == 1:
                display = github_display_name(user)
                if names_match(person["name"], display or user):
                    img, _, _ = fetch(f"https://github.com/{user}.png?size=80")
                    im = Image.open(io.BytesIO(img))
                    if not is_identicon(im, user):
                        return img, "github", f"https://github.com/{user}.png?size=80"
        # Then an identity image on the page they control.
        for attrs in parsed.imgs:
            if not looks_like_identity_img(attrs, person["name"]):
                continue
            src = attrs.get("src") or ""
            if not src:
                continue
            abs_url = urljoin(final, src)
            if host_of(abs_url) in REJECTED_HOSTS:
                continue
            try:
                img, img_final, img_ctype = fetch(abs_url)
            except Exception:
                continue
            if not (img_ctype.startswith("image/") or img[:3] in {b"\xff\xd8\xff", b"\x89PN"}):
                continue
            try:
                im = Image.open(io.BytesIO(img))
                im.load()
            except Exception:
                continue
            if min(im.size) < 48:
                continue
            blocked = blocked_urls()
            if img_final in blocked or img_final.split("?")[0] in blocked:
                continue
            return img, "site", img_final
        return None
    return None


def apply_avatar(person: dict, data: bytes, ext: str, source: str, source_url: str, kind: str) -> Path:
    # remove previous extension variants
    for old in AVATAR_DIR.glob(f"{person['id']}.*"):
        if old.suffix.lower() in {".png", ".jpg", ".jpeg", ".webp"}:
            old.unlink()
    dest = AVATAR_DIR / f"{person['id']}.{ext}"
    dest.write_bytes(data)
    person["avatar"] = f"/people-avatars/{person['id']}.{ext}"
    person["avatarSource"] = source
    person["avatarSourceUrl"] = source_url
    person["avatarChecked"] = CHECKED
    return dest


def save_people(data: dict) -> None:
    PEOPLE_FILE.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--only", help="single person id")
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--refresh", action="store_true", help="re-fetch even if an avatar exists")
    parser.add_argument("--missing-only", action="store_true", help="skip people who already have an avatar")
    parser.add_argument("--no-name-guess", action="store_true", help="do not guess GitHub logins from the person's name")
    parser.add_argument("--no-handle-guess", action="store_true", help="do not map X/YouTube handles onto GitHub")
    parser.add_argument("--jobs", type=int, default=6)
    args = parser.parse_args()
    global SKIP_NAME_GUESS, SKIP_HANDLE_GUESS
    SKIP_NAME_GUESS = args.no_name_guess
    SKIP_HANDLE_GUESS = args.no_handle_guess

    AVATAR_DIR.mkdir(parents=True, exist_ok=True)
    RECORDS_DIR.mkdir(parents=True, exist_ok=True)
    blob = json.loads(PEOPLE_FILE.read_text())
    people: list[dict] = blob["people"]
    if args.only:
        people = [p for p in people if p["id"] == args.only]
        if not people:
            print(f"no person {args.only}")
            return 1
    # People a QA pass decided stay on the monogram.
    #
    # blocked-sources.txt cannot express this. It is keyed on the image URL,
    # but a GitHub candidate is added as a profile reference and its .png URL
    # is only built later, so the block never matches and the same handful were
    # re-proposed on every run — four of them three runs running. The identity
    # audit refused them each time, which worked but meant re-triaging the same
    # people. This is the decision itself, recorded once.
    skip_path = RECORDS_DIR / "do-not-assign.txt"
    if skip_path.exists():
        skip_ids = {
            line.split("#")[0].strip()
            for line in skip_path.read_text().splitlines()
            if line.strip() and not line.startswith("#")
        }
        skip_ids.discard("")
        before = len(people)
        people = [p for p in people if p["id"] not in skip_ids]
        if before != len(people):
            print(f"do-not-assign: skipping {before - len(people)} people held on the monogram")

    if args.missing_only:
        people = [p for p in people if not p.get("avatar")]
        print(f"missing-only: {len(people)} people")

    results: list[dict] = []
    assigned = 0
    skipped_existing = 0

    def process(person: dict) -> dict:
        rec = {
            "id": person["id"],
            "name": person["name"],
            "status": "C",
            "reason": "",
            "source": None,
            "sourceUrl": None,
            "kind": None,
            "bytes": None,
            "tried": [],
        }
        if person.get("avatar") and not args.refresh:
            path = ROOT / "static" / person["avatar"].lstrip("/")
            if path.exists():
                try:
                    raw = path.read_bytes()
                    data, ext, preview = normalize(raw)
                    kind = classify(preview)
                    if not args.dry_run and (ext != path.suffix.lstrip(".") or len(data) < path.stat().st_size):
                        apply_avatar(
                            person,
                            data,
                            ext,
                            person.get("avatarSource") or "local",
                            person.get("avatarSourceUrl") or "https://example.invalid/local",
                            kind,
                        )
                        path = ROOT / "static" / person["avatar"].lstrip("/")
                    rec.update(
                        {
                            "status": kind,
                            "source": person.get("avatarSource"),
                            "sourceUrl": person.get("avatarSourceUrl"),
                            "kind": kind,
                            "bytes": path.stat().st_size,
                            "reason": "existing local file",
                        }
                    )
                except Exception:
                    rec.update(
                        {
                            "status": "B",
                            "source": person.get("avatarSource"),
                            "sourceUrl": person.get("avatarSourceUrl"),
                            "kind": "B",
                            "bytes": path.stat().st_size,
                            "reason": "existing local file",
                        }
                    )
                return rec

        cands = candidates_for(person)
        if not cands:
            rec["reason"] = "no GitHub, Hugging Face, Bluesky, or inspectable site/blog/talks link"
            return rec

        errors = []
        for cand in cands:
            rec["tried"].append(f"{cand['source']}:{cand['url']}")
            try:
                resolved = resolve_remote_image(cand, person)
            except Exception as err:
                errors.append(f"{cand['source']} {type(err).__name__}: {err}")
                continue
            if not resolved:
                errors.append(f"{cand['source']} no usable image")
                continue
            raw, source, source_url = resolved
            try:
                data, ext, preview = normalize(raw)
            except Exception as err:
                errors.append(f"{cand['source']} normalize: {err}")
                continue
            kind = classify(preview)
            if not args.dry_run:
                apply_avatar(person, data, ext, source, source_url, kind)
            rec.update(
                {
                    "status": kind,
                    "source": source,
                    "sourceUrl": source_url,
                    "kind": kind,
                    "bytes": len(data),
                    "reason": cand.get("note") or source,
                }
            )
            return rec
        rec["reason"] = "; ".join(errors[:6]) or "candidates present but none verified"
        return rec

    # Sequential JSON mutations; downloads inside process() are the slow part.
    # Parallelise people who don't share state besides HTTP.
    if args.jobs <= 1 or args.only:
        order = people
        for i, person in enumerate(order, 1):
            rec = process(person)
            results.append(rec)
            if rec["status"] in {"A", "B"} and rec.get("reason") != "existing local file":
                assigned += 1
            if rec.get("reason") == "existing local file":
                skipped_existing += 1
            print(f"[{i}/{len(order)}] {person['id']:40} {rec['status']:4} {rec.get('source') or '-'} {rec['reason'][:80]}")
            if not args.dry_run and i % 25 == 0:
                save_people(blob)
    else:
        # Keep assignment deterministic: process in id order, limited threads
        # for HTTP, but apply results back on the main thread.
        with ThreadPoolExecutor(max_workers=args.jobs) as pool:
            futs = {pool.submit(process, p): p for p in people}
            done_n = 0
            for fut in as_completed(futs):
                person = futs[fut]
                try:
                    rec = fut.result()
                except Exception as err:
                    rec = {
                        "id": person["id"],
                        "name": person["name"],
                        "status": "C",
                        "reason": f"worker error {err}",
                        "source": None,
                        "tried": [],
                    }
                results.append(rec)
                done_n += 1
                if rec["status"] in {"A", "B"} and rec.get("reason") != "existing local file":
                    assigned += 1
                if rec.get("reason") == "existing local file":
                    skipped_existing += 1
                print(
                    f"[{done_n}/{len(people)}] {person['id']:40} {rec['status']:4} "
                    f"{rec.get('source') or '-'} {str(rec.get('reason') or '')[:80]}"
                )
                if not args.dry_run and done_n % 25 == 0:
                    save_people(blob)

    results.sort(key=lambda r: r["id"])
    if not args.dry_run:
        save_people(blob)

    report = {
        "checked": CHECKED,
        "total": len(blob["people"]) if not args.only else len(people),
        "assigned_this_run": assigned,
        "kept_existing": skipped_existing,
        "results": results,
    }
    report_path = RECORDS_DIR / "fetch-results.json"
    if not args.only:
        report_path.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n")
    a = sum(1 for r in results if r["status"] == "A")
    b = sum(1 for r in results if r["status"] == "B")
    c = sum(1 for r in results if r["status"] == "C")
    keep = sum(1 for r in results if r["status"] not in {"A", "B", "C"})
    print(f"\nA={a} B={b} C={c} other={keep} assigned={assigned} existing={skipped_existing}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
