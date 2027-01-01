import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';

const pr = process.env.GITHUB_EVENT_PATH && JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH)).pull_request;
const repo = process.env.GITHUB_REPOSITORY || 'Jabbslad/tern-render-lab';
const head = pr?.head.sha || 'demo';
const root = `https://github.com/${repo}`;
const assets = `https://raw.githubusercontent.com/${repo}/${pr?.base.sha || 'main'}/assets`;
const marker = '<!-- tern:render-lab -->';
const states = [
  ['blocked', 'failure', 'One required check failed'],
  ['incomplete', 'action_required', 'Snyk report missing'],
  ['passed', 'success', 'Required checks passed'],
];

function image(name, alt, icon = false) {
  assert(existsSync(`assets/${name}.png`), `Missing ${name}`);
  const size = icon ? ' width="32" height="32"' : '';
  return `<img src="${assets}/${name}.png" alt="${alt}" align="absmiddle"${size}>`;
}

function summary(state) {
  const passed = state === 'passed';
  const missing = state === 'incomplete';
  const advisory = passed ? 'Cleared' : 'pixel-kit · DEMO-184';
  const rows = [
    ['security', 'Snyk', missing ? 'Missing' : passed ? 'Passed' : 'Failed', missing ? 'Not received' : advisory, 'Required', missing ? '—' : '18s'],
    ['packages', 'Trivy', passed ? 'Passed' : 'Advisory', advisory, 'Advisory', '12s'],
    ['lint', 'ESLint', 'Warning', '1 unused import', 'Advisory', '4s'],
    ['tern', 'Tern AI', 'Question', 'Image orientation?', 'Advisory', '23s'],
    ['analysis', 'CodeQL', 'Passed', 'Status only', 'Required', '42s'],
    ['tests', 'Unit tests', 'Passed', '118 passed', 'Required', '8s'],
  ];
  const title = states.find(([key]) => key === state)[2];
  const text = passed ? 'Both reports cleared `pixel-kit@2.4.1`. One lint warning and one question remain.'
    : missing ? 'Trivy flagged `pixel-kit`. Snyk has not reported on this revision. A previous pass does not count.'
    : 'Update `pixel-kit` from **2.4.0 → 2.4.1**, refresh the lockfile and rerun Snyk and Trivy.';
  return `${image('banner-' + state, title)}

**${title}.** ${text}

| Source | Result | Report | Policy | Time |
| :--- | :--- | :--- | :--- | ---: |
${rows.map(([icon, name, result, report, policy, time]) =>
    `| ${image(icon, '', true)} **${name}** | ${image(result.toLowerCase(), result)} | ${report} | ${policy} | ${time} |`).join('\n')}

<details>
<summary>Evidence and coverage · ${missing ? 5 : 6}/6 sources</summary>

${missing ? 'No matching Snyk report. Trivy remains a standalone advisory.' : passed ? 'Both follow-up reports omit the earlier advisory.' : 'Snyk and Trivy share the same advisory, package, version and lockfile. That is one finding, not two. The required failure still stands.'}
CodeQL provided a conclusion only. [View the sample file](${root}/blob/${head}/preview.js#L1).

</details>

_Synthetic Tern results · No scanner or model called by Tern · [${head.slice(0, 7)}](${root}/commit/${head})_`;
}

function api(path, method = 'GET', data) {
  const args = ['api', `repos/${repo}/${path}`, '-X', method];
  if (data) args.push('--input', '-');
  return JSON.parse(execFileSync('gh', args, { input: JSON.stringify(data), encoding: 'utf8' }));
}

function publish() {
  const runs = api(`commits/${head}/check-runs?filter=all`).check_runs;
  const links = states.map(([state, conclusion, title]) => {
    const name = `Tern demo / ${state}`;
    const prior = runs.find(r => r.name === name && r.app?.slug === 'github-actions');
    const output = { title, summary: summary(state) };
    // GitHub appends annotations on update. Do not duplicate one on reruns.
    if (state === 'blocked' && !prior?.output.annotations_count) {
      output.annotations = [{ path: 'preview.js', start_line: 1, end_line: 1, annotation_level: 'warning',
        title: 'ESLint · unused import (demo)', message: 'formatSize is imported but never used. Remove the first line.' }];
    }
    const check = api(prior ? `check-runs/${prior.id}` : 'check-runs', prior ? 'PATCH' : 'POST', {
      name, ...(!prior && { head_sha: head }), status: 'completed', conclusion, output,
    });
    return `[${state}](${root}/pull/${pr.number}/checks?check_run_id=${check.id})`;
  });
  const body = `${marker}\n### Tern · Rendering lab\n\nCompare check runs: ${links.join(' · ')}\n\n${summary('blocked')}`;
  const thread = `issues/${pr.number}/comments`;
  const prior = api(thread).find(c => c.user.login === 'github-actions[bot]' && c.body.startsWith(marker));
  const comment = api(prior ? `issues/comments/${prior.id}` : thread, prior ? 'PATCH' : 'POST', { body });
  console.log(comment.html_url, ...links);
}

const path = 'options.js';
const examples = [
  ['delayMs', 800, 'Native annotation', 'A zero delay becomes 800 ms. Use ?? to keep immediate playback.'],
  ['opacity', 1, 'Priority badge', `${image('priority', 'P2')} **A transparent preview becomes fully opaque.** Use \`??\` to preserve \`0\`.`],
  ['padding', 12, 'Structured', `${image('amber', '')} **Minor** · Layout\n\n**Setting padding to zero still adds 12 px.** Keep the default for missing values.`,
    'Why this happens', '`||` treats `0` as missing. `??` falls back only for `null` or `undefined`.'],
  ['showCaption', true, 'Tern compact', `${image('bug', 'Tern: Bug')} **Captions turn back on when explicitly disabled.**`],
  ['maxRetries', 3, 'Tern with evidence', `${image('bug', 'Tern: Bug')} **Setting retries to zero still allows three retries.**`,
    'Evidence · 2 signals · 1 fix', `**Example test** — \`maxRetries: 0\` returns \`3\`, expected \`0\`.\n\n**Source** — the fallback treats zero as absent. Keep the default of three for omitted values.\n\n_Synthetic evidence, not a live scanner report._`],
];

function inlineExample([key, value, label, message, summary, evidence], i) {
  const line = `    ${key}: input.${key} || ${value},`;
  const replacement = line.replace('||', '??');
  const suggestion = i >= 2 ? `\n\n\`\`\`suggestion\n${replacement}\n\`\`\`` : '';
  const more = summary ? `\n\n<details>\n<summary>${summary}</summary>\n\n${evidence}\n\n</details>` : '';
  return { line, label, body: message + suggestion + more };
}

function publishInline() {
  const name = 'Tern demo / inline styles';
  const file = api(`contents/${path}?ref=${head}`);
  // Treat the PR file as data only. Comment on exact fixture lines, never on a changed suggestion.
  const lines = Buffer.from(file.content, 'base64').toString().split('\n');
  const [native, ...threads] = examples.map(inlineExample).map(({ line, body }) => ({
    path, line: lines.indexOf(line) + 1, side: 'RIGHT', body,
  }));
  const prior = api(`commits/${head}/check-runs`).check_runs.find(r => r.name === name && r.app?.slug === 'github-actions');
  if (!prior) {
    const annotations = native.line ? [{ path, start_line: native.line, end_line: native.line,
      annotation_level: 'warning', title: 'Delay ignores zero', message: native.body }] : [];
    api('check-runs', 'POST', { name, head_sha: head, status: 'completed', conclusion: 'neutral',
      output: { title: 'Inline style comparison', summary: `[Compare A–E in Files changed](${root}/pull/${pr.number}/files)`, annotations } });
  }
  const endpoint = `pulls/${pr.number}`;
  const posted = api(`${endpoint}/comments?per_page=100`);
  const comments = [];
  for (const thread of threads) {
    if (!thread.line) continue;
    const existing = posted.find(c => c.user.login === 'github-actions[bot]' && !c.in_reply_to_id &&
      c.path === thread.path && c.line === thread.line && c.body.startsWith(`<img src="https://raw.githubusercontent.com/${repo}/`));
    if (!existing) comments.push(thread);
    else if (existing.body !== thread.body) api(`pulls/comments/${existing.id}`, 'PATCH', { body: thread.body });
  }
  if (comments.length) api(`${endpoint}/reviews`, 'POST', { commit_id: head, event: 'COMMENT',
    body: 'Synthetic examples · Compare the inline styles in **Files changed**. No fixes were applied.', comments });
}

if (pr && process.env.GITHUB_ACTIONS === 'true') {
  if (pr.head.ref === 'inline-demo') publishInline();
  else publish();
} else if (process.argv.includes('--fixture')) {
  console.log('export function previewOptions(input = {}) {\n  return {');
  examples.map(inlineExample).forEach(({ label, line }, i) => {
    console.log(`    // ${'ABCDE'[i]} · ${label}\n${line}`);
    if (i < examples.length - 1) console.log();
  });
  console.log('  };\n}');
} else {
  const samples = examples.map(inlineExample);
  assert(samples.slice(1).every(s => s.body.includes('align="absmiddle"')));
  assert.equal(samples.filter(s => s.body.includes('```suggestion')).length, 3);
  assert.equal(samples.filter(s => s.body.includes('<details>')).length, 2);
  assert(samples.every(s => s.body.split('\n')[0].replace(/<img[^>]*>/g, '').length < 100));
  console.log(samples.map(s => s.body).join('\n\n'));
  for (const [key] of states) {
    const md = summary(key);
    assert.equal(md.split('\n').filter(line => line.startsWith('| <img')).length, 6);
    assert.equal(md.includes('/missing.png'), key === 'incomplete');
    assert.equal(md.includes('/failed.png'), key === 'blocked');
    console.log(md);
  }
}
