let filter = 'all',
  report = null,
  lastText = '';
const $ = (id) => document.getElementById(id);
function element(tag, text, className) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (className) el.className = className;
  return el;
}
function field(label, value) {
  const p = element('p');
  p.append(element('strong', label + ' '), document.createTextNode(value));
  return p;
}
function render() {
  if (!report) return;
  $('updated').textContent =
    '報告更新：' + new Date(report.generatedAt).toLocaleString('zh-TW') + ' · 本機檔案紀錄';
  for (const status of ['all', 'red', 'yellow', 'green'])
    $(status + '-count').textContent = report.issues.filter(
      (i) => status === 'all' || i.status === status,
    ).length;
  $('issues').replaceChildren();
  for (const issue of report.issues.filter((i) => filter === 'all' || i.status === filter)) {
    const card = element('article', null, issue.status);
    card.dataset.issue = issue.id;
    card.append(
      element('span', issue.statusLabel, 'badge'),
      element('h2', issue.id + ' · ' + issue.title),
      field('重現', issue.reproduce),
      field('修正', issue.resolution || '尚未完成'),
      field('下一步', issue.status === 'green' ? '保留此測試；修改相關程式後再驗證。' : issue.next),
    );
    const details = element('details'),
      list = element('ul');
    details.append(element('summary', '程式位置與驗證證據'));
    for (const location of issue.locations) {
      const li = element('li', location.file + ':' + (location.line ?? '錨點待更新'), 'location');
      list.append(li);
    }
    details.append(list);
    if (issue.evidence) {
      details.append(
        field('上次通過', new Date(issue.evidence.verifiedAt).toLocaleString('zh-TW')),
        field('紀錄', issue.evidence.runId),
      );
      for (const test of issue.evidence.tests) {
        const p = element('p'),
          link = element('a', test.id + ' · 查看測試紀錄');
        link.href = '../' + test.log;
        p.append(link);
        details.append(p);
      }
      if (issue.status !== 'green')
        details.append(field('注意', '這是先前版本的通過紀錄，目前仍需重新處理或驗證。'));
    } else details.append(field('驗證', '尚無完整通過紀錄。'));
    card.append(details);
    $('issues').append(card);
  }
  if (!$('issues').childElementCount)
    $('issues').append(element('p', '這個狀態目前沒有項目。', 'empty'));
}
for (const button of document.querySelectorAll('[data-status]'))
  button.addEventListener('click', () => {
    filter = button.dataset.status;
    for (const b of document.querySelectorAll('[data-status]'))
      b.setAttribute('aria-pressed', String(b === button));
    render();
  });
async function refresh() {
  try {
    const response = await fetch('report.json', { cache: 'no-store' });
    if (!response.ok) throw Error('尚無報告，請先執行 npm run debug:status');
    const text = await response.text();
    if (text !== lastText) {
      report = JSON.parse(text);
      lastText = text;
      render();
    }
    $('error').textContent = '';
  } catch (error) {
    $('error').textContent = error.message;
  }
}
await refresh();
setInterval(refresh, 10000);
