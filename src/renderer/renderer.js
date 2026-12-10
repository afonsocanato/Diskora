const $ = (selector) => document.querySelector(selector);
const elements = {
  choose: $('#chooseButton'), emptyChoose: $('#emptyChooseButton'), fullDisk: $('#fullDiskButton'), emptyFullDisk: $('#emptyFullDiskButton'), cancel: $('#cancelButton'),
  location: $('#location'), empty: $('#emptyState'), dashboard: $('#dashboard'), overlay: $('#overlay'),
  progress: $('#progressText'), tree: $('#tree'), map: $('#treemap'), details: $('#details'),
  total: $('#totalSize'), files: $('#fileCount'), access: $('#accessCount'), itemCount: $('#itemCount'), status: $('#statusText'), mapCaption: $('#mapCaption'),
  permissionModal: $('#permissionModal'), permissionTitle: $('#permissionTitle'), permissionIntro: $('#permissionIntro'), permissionSteps: $('#permissionSteps'),
  openPermissions: $('#openPermissions'), dismissPermissions: $('#dismissPermissions')
};
let root = null;
let selectedId = null;
let expandedIds = new Set();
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
async function scan(folder) {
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
  elements.access.textContent = formatNumber(inaccessible); elements.itemCount.textContent = `${formatNumber(root.children.length)} itens no topo`;
  elements.status.textContent = 'Análise concluída'; renderTree(); renderMap(); renderDetails();
}
function select(id) { selectedId = id; renderTree(); renderMap(); renderDetails(); }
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
    name.innerHTML = `<span class="node-name"><span class="${node.directory ? 'folder' : 'file'}">${node.directory ? '■' : '·'}</span>${escapeHtml(node.name)}</span>`;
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
  const candidates = context.children.filter(node => node.size > 0).slice(0, 14); elements.map.replaceChildren(...candidates.map((node, index) => {
    const button = document.createElement('button'); button.className = `tile ${node.id === selectedId ? 'active' : ''}`;
    const share = context.size ? node.size / context.size : 0;
    const columns = Math.min(12, Math.max(2, Math.round(Math.sqrt(share) * 12)));
    const rows = Math.min(4, Math.max(1, Math.ceil(share * 5)));
    button.style.gridColumn = `span ${columns}`;
    button.style.gridRow = `span ${rows}`;
    button.style.setProperty('--tile', colors[index % colors.length]);
    button.innerHTML = `<span>${escapeHtml(node.name)}</span><small>${formatSize(node.size)}</small>`; button.onclick = () => select(node.id); return button;
  }));
  elements.mapCaption.textContent = candidates.length
    ? `${candidates.length} maiores itens em ${context.name} · clique num bloco para explorar.`
    : 'Não existem itens com espaço contabilizável nesta localização.';
}
function renderDetails() {
  const node = find(root, selectedId); if (!node) return;
  const percent = root.size ? (node.size / root.size * 100).toFixed(1).replace('.', ',') : '0';
  elements.details.innerHTML = `<p class="eyebrow">DETALHES DO ITEM</p><h3>${escapeHtml(node.name)}</h3><div class="details-grid"><b>Espaço</b><span>${formatSize(node.size)} · ${percent}%</span><b>Tipo</b><span>${node.directory ? 'Pasta' : 'Ficheiro'}</span><b>Itens</b><span>${formatNumber(node.files)} ficheiro${node.files === 1 ? '' : 's'}</span><b>Caminho</b><span title="${escapeHtml(node.path)}">${escapeHtml(node.path)}</span></div>`;
}
function escapeHtml(text) { const span = document.createElement('span'); span.textContent = text; return span.innerHTML; }

elements.choose.onclick = chooseAndScan; elements.emptyChoose.onclick = chooseAndScan;
elements.fullDisk.onclick = scanFullDisk; elements.emptyFullDisk.onclick = scanFullDisk;
elements.cancel.onclick = () => { window.diskora.cancelScan(); elements.progress.textContent = 'A cancelar…'; };
elements.dismissPermissions.onclick = () => elements.permissionModal.classList.add('hidden');
elements.openPermissions.onclick = () => window.diskora.openPermissions();
window.diskora.onProgress((count) => { elements.progress.textContent = `${formatNumber(count)} itens lidos`; });
