// Section 5 AI Explanation & Journal Summary Layer
// Strictly explains deterministic plain-code results; never alters math or invents data.
const AiExplainer = (() => {
  function explainEvaluation(evalObj, rules, inputs) {
    if (!evalObj) return "Run an evaluation first to generate an explanation.";

    const failed = rules.filter(r => !r.pass);
    const lines = [];

    if (evalObj.verdict === 'VALID') {
      lines.push(`VALID SETUP (${evalObj.direction} EURUSD): Every deterministic rule passed at ${inputs.signalTimeUtc} UTC.`);
      lines.push(`• Execution Plan: Enter at ${evalObj.entry} after the closed 15M confirmation inside the ${evalObj.zone} 4H zone.`);
      lines.push(`• Risk & Target: Place your stop at ${evalObj.stop} and target ${evalObj.target}. With a $${inputs.balance} balance, size your position at ${evalObj.lots} lots to stay strictly within your 0.5% risk cap.`);
    } else {
      lines.push(`SETUP BLOCKED (${evalObj.direction} EURUSD): Do not take this trade. ${failed.length} rule(s) failed:`);
      failed.forEach(f => {
        lines.push(`• ${f.name.replace(/^\d+\.\s*/, '')}: ${f.detail}`);
      });

      const missingRule = failed.find(f => f.name.startsWith('1.'));
      if (missingRule) {
        lines.push(`• Action Needed: ${missingRule.detail} Provide complete, closed-candle data before re-checking.`);
      } else {
        lines.push(`• Discipline Note: Protecting your prop account means waiting for all rules to align—no overrides allowed.`);
      }
    }

    return lines.join('\n');
  }

  function summarizeJournal(journal) {
    if (!journal || journal.length === 0) {
      return "Your Trade Journal is currently empty. Log your checked setups to build a 4-week discipline and performance review.";
    }

    const total = journal.length;
    const validCount = journal.filter(j => j.verdict === 'VALID').length;
    const invalidTaken = journal.filter(j => j.verdict === 'NOT VALID' && (j.result === 'WIN' || j.result === 'LOSS')).length;
    const wins = journal.filter(j => j.result === 'WIN').length;
    const losses = journal.filter(j => j.result === 'LOSS').length;
    const closed = wins + losses;
    const winRate = closed > 0 ? ((wins / closed) * 100).toFixed(1) : '0.0';

    let summary = `Journal Coach Summary (${total} Setups Logged):\n`;
    summary += `• Rule Discipline: ${validCount} of ${total} logged setups met all strategy rules.`;
    if (invalidTaken > 0) {
      summary += ` Warning: You executed ${invalidTaken} trade(s) marked NOT VALID—eliminate rule breaks first.`;
    } else {
      summary += ` Strong discipline—zero rule-breaking trades executed.`;
    }
    summary += `\n• Closed Outcomes: ${wins} Wins / ${losses} Losses (${winRate}% win rate across ${closed} closed trades).`;

    return summary;
  }

  return { explainEvaluation, summarizeJournal };
})();
