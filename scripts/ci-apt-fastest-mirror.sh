#!/usr/bin/env bash
# Puts a faster Ubuntu mirror first in the runner's apt mirror list when the
# image's own mirror is slow, before `playwright install-deps webkit`
# downloads about 125 MB of WebKit's system libraries. deploy.yml and e2e.yml
# run it in the browser shards, as the step "Choose the fastest apt mirror"
# (continue-on-error: it only ever speeds things up).
#
# Why. GitHub's Ubuntu runners run on Azure or on AWS, and the image puts its
# own cloud's mirror first, at priority:1: azure.archive.ubuntu.com or
# us-east-2.ec2.archive.ubuntu.com. archive.ubuntu.com and security.ubuntu.com
# follow; both are Canonical's own pool (actions/runner-images,
# images/ubuntu/scripts/build/configure-apt-sources.sh). apt tries the lowest
# priority first (apt-transport-mirror(1)).
#
# On 2026-11-18 the AWS mirror served package files at about 125 kB/s. Four
# shard jobs hit the 15-minute fence on "Install WebKit's system libraries"
# and two deploys were skipped, while runners on the Azure mirror fetched the
# same 125 MB in 8-12 s. On 2026-10-22 it was the Azure mirror that trickled.
# apt moves to the next mirror only on an error, never on slowness, so a
# trickling mirror holds the whole install.
#
# So this times one real package file from each candidate mirror, in
# parallel and for at most PROBE_SECONDS each. A probe counts only when it
# got HTTP 200 and either the whole file or a transfer cut short by the time
# limit, so a mirror that drops the connection does not look fast. The
# image's own first mirror keeps its place unless it measured under FLOOR and
# another mirror was at least twice as fast. That way a healthy runner stays
# on its own cloud's mirror. It installs nothing; install-deps still runs
# unchanged.
#
# Rehearse locally:
#   MIRRORS_FILE=/tmp/m.txt SOURCES=/tmp/s.sources SUDO= bash scripts/ci-apt-fastest-mirror.sh
set -euo pipefail

MIRRORS_FILE=${MIRRORS_FILE:-/etc/apt/apt-mirrors.txt}
SOURCES=${SOURCES:-/etc/apt/sources.list /etc/apt/sources.list.d}
PROBE_SECONDS=${PROBE_SECONDS:-6}
FLOOR=${FLOOR:-5000000} # bytes/s: the image's mirror is left alone at or above this
SUDO=${SUDO-sudo -n}
# A file WebKit's install downloads anyway. It is in noble's release pocket,
# so every mirror has the same bytes.
PROBE=pool/universe/f/fonts-ipafont/fonts-ipafont-gothic_00303-21ubuntu1_all.deb
PROBE_BYTES=3513360

if [ ! -s "$MIRRORS_FILE" ]; then
  echo "apt mirrors: $MIRRORS_FILE is missing or empty on this runner; apt stays as configured."
  exit 0
fi
# shellcheck disable=SC2086 # SOURCES is a list of paths
if ! grep -rqsF "mirror+file:$MIRRORS_FILE" $SOURCES; then
  echo "apt mirrors: apt does not read $MIRRORS_FILE here; nothing to reorder."
  exit 0
fi

# The image's entries, in its order, each with any tags other than priority.
# Comments, blank lines, CRLF endings and a last line with no newline are all
# handled.
urls=() tags=() own=() security=()
while IFS= read -r line || [ -n "$line" ]; do
  line=${line%$'\r'}
  case "$line" in '' | '#'* | [[:space:]]*) continue ;; esac
  url=${line%%[[:space:]]*}
  extra=$(printf '%s\n' "${line#"$url"}" | tr ' \t' '\n\n' | grep -v -e '^$' -e '^priority:' | paste -sd '\t' - || true)
  url="${url%/}/"
  case "$url" in
    *security.ubuntu.com*) security+=("$url${extra:+$'\t'$extra}") ;;
    *) urls+=("$url"); tags+=("$extra"); own+=(1) ;;
  esac
done < "$MIRRORS_FILE"
if [ "${#urls[@]}" -eq 0 ]; then
  echo "apt mirrors: no ordinary mirror in $MIRRORS_FILE; apt stays as configured."
  exit 0
fi

# Candidates beyond the image's list: both clouds' mirrors and Canonical's.
for extra_mirror in http://azure.archive.ubuntu.com/ubuntu/ http://us-east-2.ec2.archive.ubuntu.com/ubuntu/ https://archive.ubuntu.com/ubuntu/; do
  known=0
  for url in "${urls[@]}"; do [ "$url" = "$extra_mirror" ] && known=1; done
  [ "$known" = 1 ] || { urls+=("$extra_mirror"); tags+=(""); own+=(0); }
done

probes=$(mktemp -d)
trap 'rm -rf "$probes"' EXIT
for i in "${!urls[@]}"; do
  (curl -s -o /dev/null --max-time "$PROBE_SECONDS" \
    -w '%{http_code} %{exitcode} %{size_download} %{speed_download}' \
    "${urls[$i]}$PROBE" > "$probes/$i" 2>/dev/null || true) &
done
wait

speeds=()
echo "apt mirrors, timed on one ${PROBE##*/} download (${PROBE_SECONDS} s at most):"
for i in "${!urls[@]}"; do
  code=000 status=0 size=0 speed=0
  read -r code status size speed < "$probes/$i" 2>/dev/null || true
  if [ "$code" = 200 ] && { { [ "$status" = 0 ] && [ "$size" = "$PROBE_BYTES" ]; } || [ "$status" = 28 ]; }; then
    speeds+=("${speed:-0}")
  else
    speeds+=(0)
  fi
  awk -v s="${speeds[$i]}" -v u="${urls[$i]}" -v c="$code" -v x="$status" \
    'BEGIN {printf "  %8.2f MB/s  %s%s\n", s / 1e6, u, (s > 0 ? "" : "  (not counted: HTTP " c ", curl exit " x ")")}'
done

best=0
for i in "${!urls[@]}"; do
  awk -v a="${speeds[$i]}" -v b="${speeds[$best]}" 'BEGIN {exit !(a > b)}' && best=$i
done
first_speed=${speeds[0]}
if [ "$best" = 0 ] || awk -v b="${speeds[$best]}" -v f="$first_speed" -v floor="$FLOOR" \
  'BEGIN {exit !(b == 0 || f >= floor || b < 2 * f)}'; then
  echo "apt mirrors: keeping the image's order (${urls[0]} first)."
  exit 0
fi
echo "::notice title=apt mirror::${urls[$best]} first: the image's own ${urls[0]} measured under $((FLOOR / 1000000)) MB/s, and this one at least twice as fast."

# The new order: the fastest, then the image's other mirrors in the image's
# order, then the extra candidates that counted, fastest first. Last come the
# security.ubuntu.com entries, as in the image. An extra mirror that no probe
# reached is left out; the image's own entries all stay.
order=("$best")
for i in "${!urls[@]}"; do [ "$i" != "$best" ] && [ "${own[$i]}" = 1 ] && order+=("$i"); done
while read -r _ i; do order+=("$i"); done < <(
  for i in "${!urls[@]}"; do
    [ "$i" != "$best" ] && [ "${own[$i]}" = 0 ] && awk -v s="${speeds[$i]}" 'BEGIN {exit !(s > 0)}' && printf '%s %s\n' "${speeds[$i]}" "$i"
  done | sort -s -k1,1gr
)
{
  n=0
  for i in "${order[@]}"; do
    n=$((n + 1))
    printf '%s\tpriority:%d%s\n' "${urls[$i]}" "$n" "${tags[$i]:+$'\t'${tags[$i]}}"
  done
  for entry in "${security[@]+"${security[@]}"}"; do
    n=$((n + 1))
    url=${entry%%$'\t'*}
    rest=${entry#"$url"}
    printf '%s\tpriority:%d%s\n' "$url" "$n" "$rest"
  done
} > "$probes/apt-mirrors.txt"
# shellcheck disable=SC2086 # SUDO may be "sudo -n" or empty
$SUDO install -m 0644 "$probes/apt-mirrors.txt" "$MIRRORS_FILE.new"
# shellcheck disable=SC2086
$SUDO mv -f "$MIRRORS_FILE.new" "$MIRRORS_FILE"
echo "apt mirrors, in the order apt will now try them:"
sed 's/^/  /' "$MIRRORS_FILE"
