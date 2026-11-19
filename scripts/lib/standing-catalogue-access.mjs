// The SWAYAM record represents its standing learning catalogue, not a single
// semester. Keep the access distinctions without pinning expired intake dates.
export function swayamCatalogueAccessProblems(source) {
  const checks = [
    [/(?:catalogue|catalog)[\s\S]{0,100}(?:scheduled course intake|course-specific|not one semester intake)/i,
      'must distinguish the standing learning catalogue from a scheduled course intake'],
    [/(?:available internationally|anyone, anywhere|free to learn worldwide)/i,
      'must preserve international access to online learning'],
    [/course-specific[\s\S]{0,140}(?:enrollment|enrolment)[\s\S]{0,140}(?:exam|examination)/i,
      'must make enrollment and certificate-exam dates course-specific'],
    [/(?:certificate exams require|optional certificate requires)[\s\S]{0,100}(?:attendance at a designated centre|in-person proctored exam)/i,
      'must retain the separate certificate examination attendance requirement'],
  ];
  const problems = checks.filter(([pattern]) => !pattern.test(source)).map(([, message]) => message);
  if (/^access_countries:\s*\[India\]\s*$/m.test(source)) {
    problems.push('must not restrict the internationally available learning catalogue to India');
  }
  return problems;
}
