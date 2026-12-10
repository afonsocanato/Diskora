const $ = (selector) => document.querySelector(selector);
const elements = {
  choose: $('#chooseButton'), analysisDropdown: $('#analysisDropdown'), chooseFolder: $('#chooseFolderOption'), chooseDisk: $('#chooseDiskOption'), emptyChoose: $('#emptyChooseButton'), fullDisk: $('#fullDiskButton'), emptyFullDisk: $('#emptyFullDiskButton'), cancel: $('#cancelButton'),
  location: $('#location'), empty: $('#emptyState'), dashboard: $('#dashboard'), overlay: $('#overlay'),
  progress: $('#progressText'), tree: $('#tree'), map: $('#treemap'),
  total: $('#totalSize'), files: $('#fileCount'), access: $('#accessCount'), status: $('#statusText'),
  permissionModal: $('#permissionModal'), permissionTitle: $('#permissionTitle'), permissionIntro: $('#permissionIntro'), permissionSteps: $('#permissionSteps'),
  openPermissions: $('#openPermissions'), dismissPermissions: $('#dismissPermissions')
};
let root = null;
let selectedId = null;
let expandedIds = new Set();
let lastScanPath = null;
const colors = ['#5b6ee8', '#9a71ed', '#d36fae', '#e47b5a', '#58aeb7', '#7199e4', '#77946e'];
const bytes = new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 1 });
document.body.classList.add(`platform-${window.diskora.platform}`);

function formatSize(size) {
  if (!size) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB']; let i = Math.min(Math.floor(Math.log(size) / Math.log(1024)), units.length - 1);
  return `${bytes.format(size / Math.pow(1024, i))} ${units[i]}`;
}
function formatNumber(value) { return new Intl.NumberFormat('pt-PT').format(value); }
function flat(node) {
  const output = [], pending = [{ node, depth: 0 }];
  while (pending.length) {
    const current = pending.pop(); output.push(current);
    if (expandedIds.has(current.node.id)) {
      for (let i = current.node.children.length - 1; i >= 0; i--) pending.push({ node: current.node.children[i], depth: current.depth + 1 });
    }
  }
  return output;
}
function find(node, id) {
  const pending = [node];
  while (pending.length) {
    const current = pending.pop(); if (current.id === id) return current;
    for (let i = current.children.length - 1; i >= 0; i--) pending.push(current.children[i]);
  }
  return null;
}

async function chooseAndScan() {
  const folder = await window.diskora.pickFolder();
  if (!folder) return;
  await scan(folder);
}
async function scanFullDisk() {
  const rootPath = await window.diskora.systemRoot();
  await scan(rootPath);
}
async function refreshCurrentScan() {
  if (lastScanPath) await scan(lastScanPath);
  else await chooseAndScan();
}
async function scan(folder) {
  lastScanPath = folder;
  elements.overlay.classList.remove('hidden'); elements.cancel.classList.remove('hidden'); elements.progress.textContent = 'A preparar a varredura…';
  elements.location.textContent = folder;
  let result;
  try {
    result = await window.diskora.scanFolder(folder);
  } catch (error) {
    elements.status.textContent = 'Não foi possível analisar esta pasta';
    showScanProblem({ code: 'IPC_FAILED', message: error.message });
    return;
  } finally { elements.overlay.classList.add('hidden'); elements.cancel.classList.add('hidden'); }
  if (result.cancelled) { elements.status.textContent = 'Análise cancelada'; return; }
  if (result.error) { elements.status.textContent = 'Não foi possível analisar esta pasta'; showScanProblem(result.error); return; }
  root = result.root; selectedId = root.id; expandedIds = new Set([root.id]); render(result.inaccessible);
}
function showScanProblem(problem) {
  const needsPermission = problem.code === 'ROOT_UNREADABLE' || problem.code === 'EACCES' || problem.code === 'EPERM';
  elements.permissionTitle.textContent = needsPermission ? 'O Diskora não conseguiu ler esta pasta.' : 'Não foi possível concluir a análise.';
  const mac = window.diskora.platform === 'darwin';
  elements.permissionIntro.textContent = needsPermission && mac
    ? 'Para analisar localizações protegidas do macOS, autorize o Diskora em Acesso total ao disco.'
    : needsPermission
      ? 'A pasta escolhida está protegida pelo sistema. Autorize o Diskora e tente novamente.'
      : `Detalhe técnico: ${problem.message || problem.code}. Tente novamente ou escolha uma pasta diferente.`;
  const steps = needsPermission && mac
    ? ['Abra Definições do Sistema.', 'Vá a Privacidade e Segurança → Acesso total ao disco.', 'Ative o Diskora na lista (ou adicione-o com o botão +).', 'Volte ao Diskora e escolha a pasta novamente.']
    : needsPermission
      ? ['Abra as definições de Privacidade do sistema.', 'Permita que o Diskora aceda a ficheiros e pastas.', 'Volte ao Diskora e escolha a pasta novamente.']
      : ['Feche esta janela.', 'Escolha novamente a pasta.', 'Se persistir, copie o detalhe técnico acima e envie-o ao suporte.'];
  elements.permissionSteps.replaceChildren(...steps.map(text => { const item = document.createElement('li'); item.textContent = text; return item; }));
  elements.openPermissions.classList.toggle('hidden', !(needsPermission && mac));
  elements.permissionModal.classList.remove('hidden');
}
function render(inaccessible) {
  elements.empty.classList.add('hidden'); elements.dashboard.classList.remove('hidden');
  elements.total.textContent = formatSize(root.size); elements.files.textContent = formatNumber(root.files);
  elements.access.textContent = formatNumber(inaccessible);
  elements.status.textContent = 'Análise concluída'; renderTree(); renderMap();
}
function select(id) { selectedId = id; renderTree(); renderMap(); }
function toggleFolder(id) {
  if (expandedIds.has(id)) expandedIds.delete(id); else expandedIds.add(id);
  renderTree();
}
function renderTree() {
  const fragment = document.createDocumentFragment();
  for (const { node, depth } of flat(root)) {
    const row = document.createElement('div'); row.className = `tree-row ${node.id === selectedId ? 'active' : ''}`; row.style.paddingLeft = `${17 + depth * 18}px`;
    const disclosure = node.directory ? (expandedIds.has(node.id) ? '▾' : '▸') : '·';
    const toggle = document.createElement('button'); toggle.className = `tree-toggle ${node.directory ? '' : 'empty'}`; toggle.textContent = disclosure;
    toggle.setAttribute('aria-label', node.directory ? `${expandedIds.has(node.id) ? 'Recolher' : 'Expandir'} ${node.name}` : 'Ficheiro');
    if (node.directory) toggle.onclick = () => toggleFolder(node.id);
    const name = document.createElement('button'); name.className = 'tree-select';
    const icon = node.directory ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7.4A2.4 2.4 0 0 1 5.4 5h4l1.8 2H18.6A2.4 2.4 0 0 1 21 9.4v7.2a2.4 2.4 0 0 1-2.4 2.4H5.4A2.4 2.4 0 0 1 3 16.6Z"/></svg>' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h6l4 4v14H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M13 3v5h5"/></svg>';
    name.innerHTML = `<span class="node-name"><span class="${node.directory ? 'folder' : 'file'} node-icon">${icon}</span>${escapeHtml(node.name)}</span>`;
    name.onclick = () => select(node.id);
    const size = document.createElement('span'); size.className = 'node-size'; size.textContent = formatSize(node.size);
    row.append(toggle, name, size);
    fragment.append(row);
  }
  elements.tree.replaceChildren(fragment);
}
function renderMap() {
  const selected = find(root, selectedId);
  const context = selected?.directory ? selected : root;
  const candidates = context.children.filter(node => node.size > 0).slice(0, 6); elements.map.replaceChildren(...candidates.map((node, index) => {
    const button = document.createElement('button'); button.className = `tile tile-${index} ${node.id === selectedId ? 'active' : ''}`;
    const share = context.size ? node.size / context.size : 0;
    const columns = candidates.length <= 2 ? 6 : Math.min(8, Math.max(4, Math.round(Math.sqrt(share) * 10)));
    const rows = candidates.length <= 2 ? 2 : Math.min(2, Math.max(1, Math.ceil(share * 3)));
    button.style.gridColumn = `span ${columns}`;
    button.style.gridRow = `span ${rows}`;
    const children = node.children.filter(child => child.size > 0).slice(0, 4);
    const childMarkup = children.length
      ? `<div class="tile-children">${children.map(child => `<span class="tile-child" data-node="${escapeHtml(child.id)}"><b>${escapeHtml(child.name)}</b><small>${formatSize(child.size)}</small></span>`).join('')}</div>`
      : '<div class="tile-children empty-tiles"><span class="tile-child"><b>Ficheiros</b><small>Sem subdivisões visíveis</small></span></div>';
    button.innerHTML = `<span class="tile-heading"><b>${escapeHtml(node.name)}</b><small>${formatSize(node.size)} · ${(share * 100).toFixed(1).replace('.', ',')}%</small></span>${childMarkup}`;
    button.onclick = (event) => {
      const childTarget = event.target.closest('[data-node]');
      select(childTarget?.dataset.node || node.id);
    };
    return button;
  }));
}
function escapeHtml(text) { const span = document.createElement('span'); span.textContent = text; return span.innerHTML; }

function toggleAnalysisMenu() {
  const opening = elements.analysisDropdown.classList.contains('hidden');
  elements.analysisDropdown.classList.toggle('hidden', !opening);
  elements.choose.setAttribute('aria-expanded', String(opening));
}
elements.choose.onclick = (event) => { event.stopPropagation(); toggleAnalysisMenu(); };
elements.chooseFolder.onclick = async () => { toggleAnalysisMenu(); await chooseAndScan(); };
elements.chooseDisk.onclick = async () => { toggleAnalysisMenu(); await scanFullDisk(); };
document.addEventListener('click', () => {
  if (!elements.analysisDropdown.classList.contains('hidden')) toggleAnalysisMenu();
});
elements.emptyChoose.onclick = chooseAndScan;
elements.fullDisk.onclick = refreshCurrentScan; elements.emptyFullDisk.onclick = scanFullDisk;
elements.cancel.onclick = () => { window.diskora.cancelScan(); elements.progress.textContent = 'A cancelar…'; };
elements.dismissPermissions.onclick = () => elements.permissionModal.classList.add('hidden');
elements.openPermissions.onclick = () => window.diskora.openPermissions();
window.diskora.onProgress((count) => { elements.progress.textContent = `${formatNumber(count)} itens lidos`; });
