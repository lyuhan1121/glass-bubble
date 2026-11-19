export function installWaterNetworkUI(city, { focus, overview }) {
  const network = city.waterNetwork;
  if (!network) return { update() {} };
  const details = document.createElement('details');
  details.className = 'hint';
  details.id = 'waterNetworkPanel';
  const summary = document.createElement('summary');
  summary.textContent = '地下鐵道路網 · 9 站／18 個出口';
  details.append(summary);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '-68 -39 148 78');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', '九站相連的淹水鐵道路網');
  svg.style.cssText = 'width:100%;background:#172d32;border-radius:8px;margin:8px 0';
  const make = (tag, attributes) => {
    const e = document.createElementNS(svg.namespaceURI, tag);
    for (const [k, v] of Object.entries(attributes)) e.setAttribute(k, v);
    return e;
  };
  for (const edge of network.edges) {
    const a = network.nodes[edge.a],
      b = network.nodes[edge.b];
    svg.append(
      make('line', { x1: a.x, y1: a.z, x2: b.x, y2: b.z, stroke: '#71bdb9', 'stroke-width': 1.3 }),
    );
  }
  for (const station of network.stations) {
    svg.append(make('circle', { cx: station.x, cy: station.z, r: 2.8, fill: '#dcf2d4' }));
    const label = make('text', {
      x: station.x,
      y: station.z + 1.2,
      'font-size': 3.2,
      'text-anchor': 'middle',
      fill: '#163132',
    });
    label.textContent = station.id + 1;
    svg.append(label);
  }
  details.append(svg);
  const select = document.createElement('select');
  select.id = 'waterStation';
  select.setAttribute('aria-label', '選擇地下鐵道車站');
  for (const s of network.stations) {
    const option = document.createElement('option');
    option.value = s.id;
    option.textContent = `${String(s.id + 1).padStart(2, '0')} · ${s.name}`;
    select.append(option);
  }
  select.value = '4';
  details.append(select);
  const buttons = document.createElement('div');
  buttons.className = 'buttons';
  const visit = document.createElement('button');
  visit.id = 'waterStationView';
  visit.textContent = '查看此站水域';
  visit.onclick = () => focus(network.stations[Number(select.value)]);
  const all = document.createElement('button');
  all.id = 'waterNetworkView';
  all.textContent = '路網剖面總覽';
  all.onclick = overview;
  buttons.append(visit, all);
  details.append(buttons);
  const status = document.createElement('p');
  status.id = 'waterStationStatus';
  details.append(status);
  document.getElementById('ecologyStats').after(details);
  return {
    update(arrays) {
      if (!arrays?.[11]) return;
      const index = Number(select.value) * 9,
        a = arrays[11],
        s = network.stations[Number(select.value)];
      status.textContent = `${s.name} · 可覓食 ${a[index + 3]} · 水中 ${a[index + 4]} · 前往中 ${a[index + 5]} · 卵群 ${a[index + 6]} · 累計進／出 ${a[index + 7]}／${a[index + 8]}`;
    },
  };
}
