/**
 * One offer, read the same way everywhere on the Opportunities pages
 * (discovery round, 2026-10-30; one row type since the whole-site round,
 * 2026-11-11): the name, linking to our page with every source; what you get
 * in the record's words; its cost, a payment card where the record says, and
 * "Limits apply"; then Who · Where · When as short tokens; and a chevron.
 * Opening the row (a native <details>, so it works and is in the HTML
 * without JavaScript) gives who qualifies, how to get it, the account, where
 * and when in full, the limits, each with its source and the day we checked
 * it, the official page, and where to go next: the tool guide that lists the
 * offer, our page on it, and its maker's page.
 *
 * A closed row clamps what you get to two lines and never hides a limit by
 * it: "Limits apply" is on the row whenever the record states an age, a
 * country exclusion, an invitation, a fixed list of schools or a
 * one-group-only rule (plugins/lib/opportunity-offers.js limitKinds).
 */
import {useRef, type MouseEvent, type ReactNode} from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';
import Translate, {translate} from '@docusaurus/Translate';
import useBaseUrl from '@docusaurus/useBaseUrl';
import CostLabel from '@site/src/components/CostLabel';
import EntryName from '@site/src/components/EntryName';
import Icon from '@site/src/components/Icon';
import {isRecommendationCandidate} from '@site/plugins/lib/navigator-need';
import {isGeneralTool} from '@site/plugins/lib/opportunity-audiences';
import {addDays, daysUntil, formatDay, recordedDateText, relativeDayWords} from '@site/plugins/lib/window-dates';
import {glyphForShelf} from '@site/src/lib/entryGlyph';
import {dayIsPast, dayWordText} from '@site/src/lib/dayWords';
import {
  HOW_WE_CHOOSE,
  accountWords,
  audienceWords,
  closesOnItsDay,
  deadlineDay,
  fitFor,
  hostOf,
  statusWords,
  dayKind,
  type DateMeans,
  type DayKind,
  type Fact,
  type Offer,
  type OfferAccess,
  type Start,
  type WhereToken,
  unstatedReason,
} from './model';
import {foldRegion, regionExcludesQuery, resolveCountry} from '@site/plugins/lib/access-countries';
import styles from './styles.module.css';

/** A product's logo, decorative (its name is beside it). Where we have none,
 * the offer's shelf icon (src/lib/entryGlyph.ts), as on the maps, so names
 * stay aligned and nothing fakes a logo; a quiet blank plate only for an
 * offer whose shelf is unknown. */
export function OfferLogo({src, size = 32, shelf = null}: {src?: string; size?: number; shelf?: string | null}): ReactNode {
  const url = useBaseUrl(src ?? '/');
  if (src) {
    return <img className={styles.logo} src={url} alt="" width={size} height={size} loading="lazy" decoding="async" />;
  }
  const glyph = glyphForShelf(shelf);
  return (
    <span
      // In a one-line row (20-24px) the logos around it stand bare, so the
      // icon does too; a card's larger plate keeps the wash.
      className={`${styles.plate} ${glyph ? styles.plateGlyph : ''} ${glyph && size <= 24 ? styles.plateBare : ''}`}
      style={{width: size, height: size}}
      data-plate-glyph={glyph ?? undefined}
      aria-hidden="true"
    />
  );
}

/** The word before a dated row's day, from its kind (model.ts dayKind):
 * the same word in the closed row, the receipt and the Landscape's tiles
 * (src/lib/dayWords.ts). */
export function DayWord({kind, passed}: {kind: DayKind; passed: boolean}): ReactNode {
  return dayWordText(kind, passed);
}

/** "Deadline 3 Nov 2026 — closes in 4 days", on the reader's clock after
 * mount; a cohort's day in its own word ("Apply by 4 Dec 2026 — closes in 3
 * weeks", "Starts 12 Jan 2027 — in 2 months"); the status words when there
 * is no date. A deadline its evidence dates Anywhere on Earth (`aoe`) is
 * counted to the day after its date and says so, as /closing-soon does. */
export function WhenText({access, means, today, aoe = false}: {access: OfferAccess; means?: DateMeans; today: string | null; aoe?: boolean}): ReactNode {
  const day = deadlineDay(access);
  if (day) {
    const anywhereOnEarth = aoe && closesOnItsDay(access);
    const left = today ? daysUntil(today, anywhereOnEarth ? addDays(day, 1) : day) : null;
    const kind = dayKind(access.status, means);
    const closing = kind === 'closes' || kind === 'apply-by';
    return (
      <span className={clsx(closing && left !== null && left >= 0 && left <= 14 && styles.soon)} data-deadline={day} data-day-kind={kind}>
        {kind === 'closes' ? (
          <Translate id="oppNav.when.deadline">Deadline</Translate>
        ) : (
          <DayWord kind={kind} passed={false} />
        )}{' '}
        <time dateTime={day}>{recordedDateText(day)}</time>
        {anywhereOnEarth ? (
          <>
            {' · '}
            <Translate id="oppNav.when.anywhereOnEarth">Anywhere on Earth time</Translate>
          </>
        ) : null}
        {left !== null && left >= 0 ? (
          <strong>
            {' — '}
            {closing ? (
              left === 0 ? (
                <Translate id="oppNav.deadline.closesToday">closes today</Translate>
              ) : (
                <Translate id="oppNav.deadline.closesIn" values={{when: relativeDayWords(left)}}>
                  {'closes {when}'}
                </Translate>
              )
            ) : (
              relativeDayWords(left)
            )}
          </strong>
        ) : null}
        {left !== null && left < 0 ? (
          <>
            {' — '}
            <Translate id="oppNav.deadline.passed">passed</Translate>
          </>
        ) : null}
      </span>
    );
  }
  const words = statusWords(access.status);
  return words ? <span className={clsx(access.status === 'check' && styles.unclear)}>{words}</span> : null;
}

/* ------------------------------------------------------------ the cells */

/** Who · Where · When over a wide list, once (each cell also carries its
 * label for a screen reader, so these are for the eye). */
export function ColumnHeads(): ReactNode {
  return (
    <div className={styles.headsBox} aria-hidden="true">
      <div className={styles.colHeads}>
        <span>
          <Translate id="oppNav.cell.who">Who</Translate>
        </span>
        <span>
          <Translate id="oppNav.cell.where">Where</Translate>
        </span>
        <span>
          <Translate id="oppNav.cell.when">When</Translate>
        </span>
      </div>
    </div>
  );
}


/** "Students · Educators", "No status needed" (a recorded `anyone`: no
 * status gate, never a claim about place or age), or "Not stated" — a
 * missing audience is never "anyone" (the owner's ruling, 2026-10-31). */
export function whoToken(access: Pick<OfferAccess, 'audience'>, hasSentence = false): {words: string; stated: boolean} {
  if (access.audience.length === 0) {
    // No group is recorded, but the record has the provider's sentence on who
    // qualifies, which the open row prints: "Not stated" over it read as two
    // answers (review 2026-11-19, Google Summer of Code). Still no group, and
    // never "anyone".
    if (hasSentence) return {words: translate({id: 'oppNav.cell.whoDetails', message: 'See details'}), stated: false};
    return {words: translate({id: 'oppNav.cell.whoUnstated', message: 'Not stated'}), stated: false};
  }
  if (access.audience.length === 1 && access.audience[0] === 'anyone') {
    return {words: translate({id: 'oppNav.who.anyone', message: 'No status needed'}), stated: true};
  }
  const list = audienceWords(access.audience.filter((value) => value !== 'anyone'));
  const words = list.charAt(0).toUpperCase() + list.slice(1);
  return {words, stated: true};
}

/** The Where token in words: "Kenya only", "12 countries", "Worldwide",
 * "Worldwide, with limits", "Japan", "No country list", "See terms". */
export function whereWords(where: WhereToken): string {
  switch (where.kind) {
    case 'one':
      return translate({id: 'oppNav.cell.whereOne', message: '{country} only'}, {country: where.country});
    case 'some':
      return translate({id: 'oppNav.cell.whereSome', message: '{count} countries'}, {count: where.count});
    case 'worldwide':
      return where.limits
        ? translate({id: 'oppNav.cell.whereWorldLimits', message: 'Worldwide, with limits'})
        : translate({id: 'oppNav.cell.whereWorld', message: 'Worldwide'});
    case 'named':
      return where.countries.join(', ');
    case 'no-list':
      return translate({id: 'oppNav.cell.whereNoList', message: 'No country list'});
    default:
      return translate({id: 'oppNav.cell.whereTerms', message: 'See terms'});
  }
}

/** The When token: a date when the record has one, else the status words.
 * The countdown is the reader's clock, after mount; before it, a day already
 * before the catalogue's last update reads as passed, with its year, rather
 * than "Closes 25 Oct" (review 2). An Anywhere-on-Earth deadline (`aoe`)
 * runs to the day after its date, as on /closing-soon. */
export function WhenCell({access, means, today, passedAtBuild = false, aoe = false}: {access: OfferAccess; means?: DateMeans; today: string | null; passedAtBuild?: boolean; aoe?: boolean}): ReactNode {
  const day = deadlineDay(access);
  if (day) {
    const last = aoe && closesOnItsDay(access) ? addDays(day, 1) : day;
    const left = today ? daysUntil(today, last) : null;
    const kind = dayKind(access.status, means);
    const closing = kind === 'closes' || kind === 'apply-by';
    const passed = dayIsPast(last, today, passedAtBuild);
    return (
      <span className={clsx(styles.cellWhen, left !== null && left >= 0 && left <= 14 && closing && styles.soon)} data-deadline={day} data-day-kind={kind}>
        <span className={styles.cellMain}>
          <DayWord kind={kind} passed={passed} />{' '}
          <time dateTime={day}>{formatDay(day, {year: passed})}</time>
        </span>
        {left !== null && left >= 0 ? (
          <span className={styles.cellSub}>
            {left === 0 ? (
              <Translate id="oppNav.cell.today">today</Translate>
            ) : (
              relativeDayWords(left)
            )}
            {last !== day ? (
              <>
                {' · '}
                <Translate id="oppNav.when.anywhereOnEarth">Anywhere on Earth time</Translate>
              </>
            ) : null}
          </span>
        ) : null}
      </span>
    );
  }
  const words = statusWords(access.status);
  return words ? <span className={clsx(styles.cellWhen, access.status === 'check' && styles.unclear)}>{words}</span> : null;
}

/** Who · Where · When: three aligned columns on a wide list, one meta line
 * on a phone (the same elements; CSS decides). The full sentences are the
 * open row's. With a country chosen, Where says how the row stands. */
export function MetaCells({offer, today, region = '', start = false}: {offer: Offer; today: string | null; region?: string; start?: boolean}): ReactNode {
  // The eligibility sentence the open row prints under "Who qualifies"
  // (Receipt: `who`, unless it is the page's how-to-get-it line).
  const who = whoToken(offer.access, Boolean(offer.who?.text && offer.whoFrom !== 'access'));
  const country = resolveCountry(region) ?? '';
  const fit = country ? fitFor(offer, country) : null;
  // The marks say the country in the reader's own words ("Russia", "中国");
  // the field's line says which country they resolved to.
  const words = country ? region.trim() : '';
  return (
    <div className={styles.cells}>
      <span className={clsx(styles.cell, !who.stated && styles.unrecorded)} data-who="">
        <span className={styles.cellLabel}>
          <Translate id="oppNav.cell.who">Who</Translate>
        </span>
        {who.words}
      </span>
      <span className={styles.cell} data-where="" title={offer.access.region || undefined}>
        <span className={styles.cellLabel}>
          <Translate id="oppNav.cell.where">Where</Translate>
        </span>
        <span className={styles.cellMain}>{whereWords(offer.where)}</span>
        {fit === 'names' ? (
          <span className={clsx(styles.cellSub, styles.named)} data-country-mark="named">
            <Icon name="check" size={16} className={styles.namedIcon} />
            <Translate id="oppNav.result.namesRegion" values={{region: words}}>
              {'Lists {region}'}
            </Translate>
          </span>
        ) : fit === 'unstated' && start ? (
          // A suggested start the country does not rule out stays a start;
          // it says, in place, what its record does say about places and
          // that its page has the last word (review 2: "No country limit
          // stated" beside GSoC's "non-embargoed countries" for Iran).
          <StartCountryMark offer={offer} words={words} />
        ) : fit === 'other' ? (
          <span className={clsx(styles.cellSub, styles.excluded)} data-country-mark="excluded">
            {regionExcludesQuery(offer.access, foldRegion(country)) ? (
              <Translate id="oppNav.result.excludesRegion" values={{region: words}}>
                {'Not open in {region}'}
              </Translate>
            ) : (
              <Translate id="oppNav.cell.otherPlaces">Other places only</Translate>
            )}
          </span>
        ) : null}
      </span>
      <span className={styles.cell} data-when="">
        <span className={styles.cellLabel}>
          <Translate id="oppNav.cell.when">When</Translate>
        </span>
        <WhenCell access={offer.access} means={offer.dateMeans} today={today} passedAtBuild={offer.datePassed} aoe={offer.aoe === true} />
      </span>
    </div>
  );
}

function StartCountryMark({offer, words}: {offer: Offer; words: string}): ReactNode {
  const reason = unstatedReason(offer);
  return (
    <span className={styles.cellSub} data-country-mark="unstated" data-country-reason={reason}>
      {reason === 'embargo' ? (
        <Translate id="oppNav.cell.startEmbargo">Excludes embargoed countries: check whether yours is one</Translate>
      ) : reason === 'provider-list' ? (
        <Translate id="oppNav.cell.startProviderList">Its supported countries decide: check its page</Translate>
      ) : reason === 'limits' ? (
        <Translate id="oppNav.cell.startLimits" values={{region: words}}>
          {'Does not name {region}: check its terms'}
        </Translate>
      ) : (
        <Translate id="oppNav.cell.startUnstated">No country limit stated: check its page</Translate>
      )}
    </span>
  );
}

/** The cost as recorded, with a student offer split into free and discount
 * where its record says which. */
export function OfferCost({offer}: {offer: Offer}): ReactNode {
  if (offer.cost === 'student' && offer.studentKind) {
    return (
      <CostLabel cost={offer.cost}>
        {offer.studentKind === 'free' ? (
          <Translate id="oppNav.cost.studentFree">Free for students</Translate>
        ) : (
          <Translate id="oppNav.cost.studentDiscount">Student discount</Translate>
        )}
      </CostLabel>
    );
  }
  return <CostLabel cost={offer.cost} />;
}

/** "No card needed" / "Card required", only where the record says so. */
export function CardFact({offer}: {offer: Offer}): ReactNode {
  if (!offer.card) return null;
  return (
    <span className={styles.card} data-card={offer.card}>
      {offer.card === 'not-required' ? (
        <Translate id="oppNav.card.notRequired">No card needed</Translate>
      ) : (
        <Translate id="oppNav.card.required">Card required</Translate>
      )}
    </span>
  );
}

/**
 * Who a row says may apply, as the facts line says it — the Navigator's rule
 * since round 3: the groups when the record names them; "No status needed"
 * for `anyone` (a status gate, not a place or an age, so it never contradicts
 * the region beside it); and when no group is recorded, nothing — the region
 * sentence beside it says who and where ("U.S.-based researchers and
 * educators") — unless there is no region either.
 */
export function WhoWords({access, force = false, general = false}: {access: OfferAccess; force?: boolean; general?: boolean}): ReactNode {
  if (access.audience.length === 0) {
    if (access.region && !force) return null;
    // A general tool has no one to apply: its gap is who can USE it.
    return (
      <span className={styles.unrecorded}>
        {general ? (
          <Translate id="oppNav.result.useUnrecordedShort">Who can use it is not recorded</Translate>
        ) : (
          <Translate id="oppNav.result.eligibilityUnrecordedShort">Who can apply is not recorded</Translate>
        )}
      </span>
    );
  }
  if (access.audience.length === 1 && access.audience[0] === 'anyone') {
    // Beside a region that names a place or a nationality, "no status
    // needed" read as a contradiction (inspect3 review, fix 1): the region
    // speaks alone, as for a row that records no group.
    if (access.region && !force) return null;
    return <Translate id="oppNav.who.anyone">No status needed</Translate>;
  }
  return (
    <Translate id="oppNav.who.for" values={{who: audienceWords(access.audience)}}>
      {'For {who}'}
    </Translate>
  );
}

/** "source, checked 12 Aug 2026" after a fact, when the record has one. */
function Source({fact}: {fact?: Fact | null}): ReactNode {
  if (!fact?.url && !fact?.checked) return null;
  // The space sits outside the inline block, which would swallow it
  // ("available(source").
  return (
    <>
    {' '}
    <span className={styles.source}>
      {'('}
      {fact.url ? (
        <a href={fact.url} target="_blank" rel="noopener noreferrer">
          <Translate id="oppNav.receipt.source">source</Translate>
        </a>
      ) : (
        <Translate id="oppNav.receipt.recorded">recorded</Translate>
      )}
      {fact.checked ? (
        <>
          {', '}
          <Translate id="oppNav.receipt.checked">checked</Translate>{' '}
          <time dateTime={fact.checked}>{recordedDateText(fact.checked)}</time>
        </>
      ) : null}
      {')'}
    </span>
    </>
  );
}

/** The official page, as a link that never hides behind a click. */
export function OfficialLink({offer, button = false, compact = false}: {offer: Offer; button?: boolean; compact?: boolean}): ReactNode {
  if (!offer.official) return null;
  const host = hostOf(offer.official);
  return (
    <a
      className={clsx(styles.official, button && styles.officialButton)}
      href={offer.official}
      target="_blank"
      rel="noopener noreferrer"
      data-official=""
      aria-label={translate(
        {id: 'oppNav.official.aria', message: 'Official page for {name}{host} (opens in a new tab)'},
        {name: offer.title, host: host ? `, ${host}` : ''},
      )}>
      {compact ? (
        <span className={styles.officialShort}>
          <Translate id="oppNav.officialShort">Official</Translate>
        </span>
      ) : (
        <Translate id="oppNav.official">Official page</Translate>
      )}
      <Icon name="external" size={16} className={styles.arrow} />
    </a>
  );
}

/**
 * "Related tool guide: GitHub Copilot · 25 courses and tutorials", from the
 * tool guides that link this offer (reversed; never inferred).
 *
 * CHANGED 2026-10-31 (terms round): it said "Used with GitHub Copilot — our
 * guide". The relationship in the data is that our guide to the tool links
 * the offer (an authored link, plugins/lib/tool-experience.js `offers`), not
 * that the two are used together: Kaggle Notebooks read "Used with Hugging
 * Face Spaces" because that guide lists it as an alternative for training.
 * The words now say the relationship there is: a related tool guide, and its
 * tutorials. The owner's rule: connect tools, offers and tutorials through
 * their actual relationships.
 */
export function UsedWith({offer, max = 2}: {offer: Offer; max?: number}): ReactNode {
  const tools = offer.tools ?? [];
  if (tools.length === 0) return null;
  return (
    <p className={styles.usedWith} data-used-with="">
      <span className={styles.usedLabel}>
        {tools.length > 1 && max > 1 ? (
          <Translate id="oppNav.usedWith.v2.many">Related tool guides:</Translate>
        ) : (
          <Translate id="oppNav.usedWith.v2">Related tool guide:</Translate>
        )}
      </span>{' '}
      {tools.slice(0, max).map((tool, index) => (
        <span key={tool.href} className={styles.usedTool}>
          {index > 0 ? <span aria-hidden="true">; </span> : null}
          <Link to={tool.href}>{tool.label}</Link>
          <span className={styles.usedMeta}>
            {tool.learning > 0 ? (
              <>
                {' · '}
                <Link to={`${tool.href}#tool-learn`} className={styles.usedLearn}>
                  {tool.learning === 1 ? (
                    <Translate id="oppNav.usedWith.oneLearning">1 course or tutorial</Translate>
                  ) : (
                    <Translate id="oppNav.usedWith.learning" values={{count: tool.learning}}>
                      {'{count} courses and tutorials'}
                    </Translate>
                  )}
                </Link>
              </>
            ) : null}
          </span>
        </span>
      ))}
    </p>
  );
}

/** The open row: what you get, who qualifies, how to get it, the account
 * (and a payment card, where the record says), where, when, limits — each
 * label saying what the record holds. A page's access sentence is how to get
 * it, never "who qualifies" (LFX's "Create an LFX profile and apply…"); a bare
 * account word is the account, not "how to apply". A general tool (a
 * product's own free plan; isGeneralTool) is not a program anyone qualifies
 * for, so its rows say "Who can use it" and "How to start" (terms round,
 * 2026-10-31). */
export function Receipt({offer, today, region = ''}: {offer: Offer; today: string | null; region?: string}): ReactNode {
  const general = isGeneralTool(offer);
  const excluded = offer.access.excludedCountries ?? [];
  const account = accountWords(offer.access.account);
  const deadlineWords = offer.whenText?.text ?? (offer.access.deadline && !deadlineDay(offer.access) ? offer.access.deadline : null);
  const eligibility = offer.whoFrom === 'access' ? null : offer.who;
  const getIt = offer.whoFrom === 'access' ? offer.who : null;
  const how = offer.how && offer.how.text !== account ? offer.how : null;
  const country = resolveCountry(region) ?? '';
  const fit = country ? fitFor(offer, country) : null;
  return (
    <dl className={styles.receipt}>
      <div>
        <dt>
          <Translate id="oppNav.receipt.get">You get</Translate>
        </dt>
        <dd>
          {offer.get.text}
          <Source fact={offer.get} />
        </dd>
      </div>
      <div>
        <dt>
          {general ? (
            <Translate id="oppNav.receipt.whoUses">Who can use it</Translate>
          ) : (
            <Translate id="oppNav.receipt.who">Who qualifies</Translate>
          )}
        </dt>
        <dd>
          {offer.access.audience.length > 0 ? (
            <>
              <strong>
                <WhoWords access={offer.access} force />.
              </strong>{' '}
            </>
          ) : null}
          {eligibility ? (
            <>
              {eligibility.text}
              <Source fact={eligibility} />
            </>
          ) : offer.access.audience.length === 0 ? (
            <Translate id="oppNav.receipt.whoUnrecorded">Not recorded: check its official page.</Translate>
          ) : null}
        </dd>
      </div>
      {how || getIt ? (
        <div>
          <dt>
            {general ? (
              <Translate id="oppNav.receipt.howStart">How to start</Translate>
            ) : (
              <Translate id="oppNav.receipt.howGet">How to get it</Translate>
            )}
          </dt>
          <dd>
            {getIt ? (
              <>
                {getIt.text}
                <Source fact={getIt} />{' '}
              </>
            ) : null}
            {how ? (
              <>
                {how.text}
                <Source fact={how} />
              </>
            ) : null}
          </dd>
        </div>
      ) : null}
      <div>
        <dt>
          <Translate id="oppNav.receipt.account">Account</Translate>
        </dt>
        <dd>
          {account ? <>{account}. </> : null}
          <span className={styles.account} data-card-receipt={offer.card ?? 'unstated'}>
            {offer.card === 'not-required' ? (
              <Translate id="oppNav.receipt.cardNo">The record says no payment card is needed.</Translate>
            ) : offer.card === 'required' ? (
              <Translate id="oppNav.receipt.cardYes">The record says a payment card is required.</Translate>
            ) : (
              <Translate id="oppNav.receipt.cardUnstated">Whether a payment card is needed is not stated here.</Translate>
            )}
          </span>
        </dd>
      </div>
      <div>
        <dt>
          <Translate id="oppNav.receipt.where">Where</Translate>
        </dt>
        <dd>
          {offer.access.region || <Translate id="oppNav.receipt.whereUnrecorded">Not recorded.</Translate>}
          {offer.whereText && offer.whereText.text !== offer.access.region ? (
            <>
              {' '}
              {offer.whereText.text}
              <Source fact={offer.whereText} />
            </>
          ) : (
            <Source fact={offer.whereText} />
          )}
          {excluded.length > 0 ? (
            <span className={styles.excludedList}>
              {' '}
              <Translate id="oppNav.receipt.excluded" values={{countries: excluded.join(', ')}}>
                {'Not open to applicants in {countries}.'}
              </Translate>
            </span>
          ) : null}
          {fit ? (
            <span className={styles.receiptCountry} data-receipt-country={fit}>
              {fit === 'names' ? (
                <Translate id="oppNav.receipt.countryNames" values={{country}}>
                  {'{country}: named by this offer.'}
                </Translate>
              ) : fit === 'other' ? (
                <Translate id="oppNav.receipt.countryOther" values={{country}}>
                  {'{country}: not named — this offer names other places only, or excludes it.'}
                </Translate>
              ) : unstatedReason(offer) === 'embargo' ? (
                // Why it is not named, as the row's mark says it
                // (unstatedReason). One sentence for every case read "no
                // country limit is stated here" straight under "Africans
                // aged 18 or over who live in Africa" (review 2026-11-19).
                <Translate id="oppNav.receipt.countryEmbargo" values={{country}}>
                  {'{country}: not named — embargoed countries are excluded; check whether yours is one.'}
                </Translate>
              ) : unstatedReason(offer) === 'provider-list' ? (
                <Translate id="oppNav.receipt.countryProviderList" values={{country}}>
                  {'{country}: not named — the provider’s list of supported countries decides.'}
                </Translate>
              ) : unstatedReason(offer) === 'limits' ? (
                <Translate id="oppNav.receipt.countryLimits" values={{country}}>
                  {'{country}: not named — the Where line above and the offer’s terms decide.'}
                </Translate>
              ) : (
                <Translate id="oppNav.receipt.countryUnstated" values={{country}}>
                  {'{country}: not named — no country limit is stated here.'}
                </Translate>
              )}
            </span>
          ) : null}
        </dd>
      </div>
      <div>
        <dt>
          <Translate id="oppNav.receipt.when">When</Translate>
        </dt>
        <dd>
          <WhenText access={offer.access} means={offer.dateMeans} today={today} aoe={offer.aoe === true} />
          {deadlineWords ? (
            <>
              {'. '}
              {deadlineWords}
              <Source fact={offer.whenText} />
            </>
          ) : null}
        </dd>
      </div>
      {offer.limits ? (
        <div>
          <dt>
            <Translate id="oppNav.receipt.limits">Limits</Translate>
          </dt>
          <dd>
            {offer.limits.text}
            <Source fact={offer.limits} />
          </dd>
        </div>
      ) : null}
    </dl>
  );
}

/** Where to go from an offer: its tool guide and tutorials, our page, its maker. */
export function NextSteps({offer, official = true}: {offer: Offer; official?: boolean}): ReactNode {
  return (
    <div className={styles.next}>
      <UsedWith offer={offer} max={3} />
      {official ? (
        <p className={styles.nextOfficial}>
          <OfficialLink offer={offer} button />
        </p>
      ) : null}
      <p className={styles.nextLinks}>
        <Link to={offer.permalink}>
          <Translate id="oppNav.next.entry">Our page on it, with every source</Translate>
        </Link>
        {offer.maker ? (
          <>
            <span aria-hidden="true"> · </span>
            <Link to={`/made-by/${offer.maker.slug}`}>
              <Translate id="oppNav.next.maker" values={{maker: offer.maker.label}}>
                {'More from {maker}'}
              </Translate>
            </Link>
          </>
        ) : null}
      </p>
    </div>
  );
}

/** The closed row's small facts: the cost as recorded (a student offer
 * split into free and discount where its record says), a payment card where
 * the record says, and "Limits apply" whenever the record states an age, a
 * country exclusion, an invitation, a fixed list of schools or one group
 * only (limitKinds) — so a limit never hides behind a closed row. */
export function RowFacts({offer}: {offer: Offer}): ReactNode {
  return (
    <p className={styles.facts} data-row-facts="">
      <OfferCost offer={offer} />
      <CardFact offer={offer} />
      {offer.flags.length > 0 ? (
        <span className={styles.limits} data-limits={offer.flags.join(' ')}>
          <Translate id="oppNav.limits.apply">Limits apply</Translate>
        </span>
      ) : null}
    </p>
  );
}

/** Whether a click landed on something that acts by itself. */
function actsAlone(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest('a, button, summary, input, select, label, details[open] > div') !== null;
}

/**
 * One offer as a row — the one row type of the Opportunities pages
 * (whole-site round, 2026-11-11; it was a full row for a group's first
 * three and a one-line index row for the rest, in A–Z order, the second
 * looking like a link and opening in place). Logo; the name, which links to
 * our page with every source; what you get, two lines; its cost, card and
 * limits; then Who · Where · When as aligned columns (one meta line on a
 * phone), and a chevron at the end. The chevron is a native <details>, so
 * the receipt is in the HTML and opens without JavaScript; with it, a press
 * anywhere else on the row opens it too. `detail` false (the no-script
 * catalogue) draws the closed row only.
 */
export function OfferRow({
  offer,
  today,
  region = '',
  detail = true,
  start,
  beyond = false,
}: {
  offer: Offer;
  today: string | null;
  region?: string;
  detail?: boolean;
  /** A suggested starting point: why it is one, above the name; the name is
   * a heading of the starts' list, and the official page is on the closed
   * row (starting is the next step). */
  start?: Start['reason'];
  /** Past its list's fold ("Show all N"): in the HTML, hidden until asked. */
  beyond?: boolean;
}): ReactNode {
  const fold = useRef<HTMLDetailsElement>(null);
  const toggle = (event: MouseEvent<HTMLDivElement>) => {
    if (!fold.current || actsAlone(event.target)) return;
    if (typeof window !== 'undefined' && String(window.getSelection?.() ?? '') !== '') return;
    fold.current.open = !fold.current.open;
  };
  const general = isGeneralTool(offer);
  const Name = start ? 'h3' : 'div';
  return (
    <li
      className={clsx(styles.row, detail && styles.rowToggles, start && styles.startRow, beyond && styles.beyond)}
      data-offer={offer.id}
      data-start={start ? (start.kind === 'pick' ? 'editors' : 'shelf') : undefined}
      data-beyond={beyond ? '' : undefined}
      data-flags={offer.flags.length > 0 ? offer.flags.join(' ') : undefined}
      data-kind={offer.kind}
      data-status={offer.access.status ?? undefined}
      data-deadline={deadlineDay(offer.access) ?? undefined}>
      {/* The press-anywhere is a pointer convenience over the chevron, which
          is the control a keyboard and a screen reader use. */}
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
      <div className={styles.head} onClick={detail ? toggle : undefined}>
        <OfferLogo src={offer.logo} size={24} shelf={offer.shelf} />
        <div className={styles.rowMain}>
          {start ? <StartReason reason={start} /> : null}
          {/* A div, not a paragraph: the name is a row's title, never an
              underlined link in running text (main p > a). */}
          <Name className={styles.rowName}>
            <Link to={offer.permalink}>
              <EntryName name={offer.title} id={offer.id} contentLanguage={offer.lang} />
            </Link>
          </Name>
          <p className={styles.get}>{offer.get.text}</p>
          <RowFacts offer={offer} />
        </div>
        <MetaCells offer={offer} today={today} region={region} start={Boolean(start)} />
        {start && offer.official ? (
          // After the meta line on a phone, under what you get on a wide list.
          <div className={styles.startOfficial}>
            <OfficialLink offer={offer} button />
          </div>
        ) : null}
      </div>
      {detail ? (
        <details className={styles.fold} data-receipt="" ref={fold}>
          <summary className={styles.toggle}>
            <Icon name="chevron-down" size={20} className={styles.chevron} />
            <span className={styles.srOnly}>
              {general
                ? translate({id: 'oppNav.row.toggleTool', message: 'Who can use it and how to start: {name}'}, {name: offer.title})
                : translate({id: 'oppNav.row.toggle', message: 'Who qualifies and how to get it: {name}'}, {name: offer.title})}
            </span>
          </summary>
          <div className={styles.moreBody}>
            <Receipt offer={offer} today={today} region={region} />
            <NextSteps offer={offer} official={!start} />
          </div>
        </details>
      ) : null}
    </li>
  );
}

/**
 * "Suggested starting points": up to three offers in one panel, each a
 * compact receipt — why it is here (a Featured row's "Recommended for", or
 * the shelf's own question it answers), what you get, one facts line, the
 * official page and its tool guide.
 *
 * CHANGED 2026-10-31 (terms round): the panel was "Start here" and a
 * Featured row was marked "Editors’ pick". Each of these is recommended for
 * the page's need or group, so the owner's words are "Suggested starting
 * points"; "Featured" names the editorial highlight, and "Recommended for:"
 * the need it was chosen for. The `data-start` values keep their names.
 */
/** Why a row is a starting point: "Featured · Recommended for: … · Reviewed
 * 23 Sep 2026", or the shelf's own question in its words. */
function StartReason({reason}: {reason: Start['reason']}): ReactNode {
  return (
    <p className={styles.startWhy} data-start-reason="">
      {reason.kind === 'pick' ? (
        <>
          <span className={styles.pickMark}>
            <Translate id="oppNav.starts.editorsPick">Featured</Translate>
          </span>
          {' · '}
          <Translate id="oppNav.starts.recommendedFor">Recommended for:</Translate>{' '}
          <span className={styles.startReason}>{reason.text}</span>
          {reason.reviewed ? (
            <span className={styles.reviewed} data-start-reviewed="">
              {' '}
              <Translate id="oppNav.starts.reviewed">Reviewed</Translate>{' '}
              <time dateTime={reason.reviewed}>{recordedDateText(reason.reviewed)}</time>
            </span>
          ) : null}
        </>
      ) : (
        <span className={styles.startReason}>{reason.text}</span>
      )}
    </p>
  );
}

/** "Not suggested for Colombia: X. Its record names other places only, or
 * excludes Colombia." Only a start in the third state is withheld (a start
 * that states no country limit stays, marked); the starts never change
 * silently with a country. */
function Withheld({names, country, inline = false}: {names: readonly string[]; country: string; inline?: boolean}): ReactNode {
  if (names.length === 0 || !country) return null;
  const Tag = inline ? 'span' : 'p';
  return (
    <Tag className={styles.withheld} data-starts-withheld={names.length}>
      {names.length === 1 ? (
        <Translate id="oppNav.starts.withheldOne.v2" values={{names: names[0], country}}>
          {'Not suggested for {country}: {names}. Its record names other places only, or excludes {country}.'}
        </Translate>
      ) : (
        <Translate id="oppNav.starts.withheldMany.v2" values={{names: names.join(', '), country}}>
          {'Not suggested for {country}: {names}. Their records name other places only, or exclude {country}.'}
        </Translate>
      )}
    </Tag>
  );
}

export function StartHere({
  starts,
  today,
  region = '',
  rows = [],
  withheld = [],
  country = '',
}: {
  starts: readonly Start[];
  today: string | null;
  region?: string;
  /** The rows the starts were chosen from, to say why there are none. */
  rows?: readonly Offer[];
  /** Starts the chosen country rules out, by name. */
  withheld?: readonly string[];
  country?: string;
}): ReactNode {
  if (starts.length === 0) {
    if (rows.length === 0 && withheld.length === 0) return null;
    // No start is said plainly, never left as a gap: either something has a
    // current intake that no pick or shelf start fits, or nothing does.
    const someCurrentIntake = rows.some((offer) => isRecommendationCandidate(offer.access));
    return (
      <p className={styles.noStart} data-no-start="">
        {someCurrentIntake ? (
          <Translate id="oppNav.results.noStart">
            Nothing we feature or suggest as a starting point fits here, so we don’t suggest one. Every offer below says
            who it is for.
          </Translate>
        ) : (
          <Translate id="oppNav.results.intakeCheck">
            None of these has a confirmed next round, so we won’t pick one to try first. Check each official page for
            dates.
          </Translate>
        )}{' '}
        <Link to={HOW_WE_CHOOSE}>
          <Translate id="oppNav.starts.how">How we choose</Translate>
        </Link>
        <Withheld names={withheld} country={country} inline />
      </p>
    );
  }
  return (
    <section id="oppnav-starts-section" className={styles.starts} aria-labelledby="oppnav-starts" data-starts="">
      <div className={styles.startsHead}>
        <h2 id="oppnav-starts" className={styles.startsTitle}>
          <Translate id="oppNav.starts.title">Suggested starting points</Translate>
        </h2>
        <Link to={HOW_WE_CHOOSE} className={styles.how}>
          <Translate id="oppNav.starts.how">How we choose</Translate>
        </Link>
      </div>
      <ColumnHeads />
      <ul className={clsx(styles.rows, styles.startRows)} role="list">
        {starts.map(({offer, reason}) => (
          <OfferRow key={offer.id} offer={offer} today={today} region={region} start={reason} />
        ))}
      </ul>
      <Withheld names={withheld} country={country} />
    </section>
  );
}
