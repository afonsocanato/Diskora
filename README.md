# Diskora

Um analisador de espaço em disco para macOS, Windows e Linux, inspirado no TreeSize. Escolha uma pasta e veja imediatamente o que ocupa mais espaço — numa árvore navegável e num mapa proporcional.

<p align="center">
  <img src="src/assets/diskora-logo.png" width="120" alt="Logótipo Diskora" />
</p>

![macOS](https://img.shields.io/badge/macOS-supported-111827?logo=apple) ![Windows](https://img.shields.io/badge/Windows-supported-0078D6?logo=windows) ![Linux](https://img.shields.io/badge/Linux-supported-FCC624?logo=linux&logoColor=black)

## Interface

<p align="center">
  <img src="docs/images/product-preview.png" alt="Diskora a analisar dados de demonstração" width="100%" />
</p>

_Captura da interface com dados fictícios de demonstração._

<p align="center">
  <img src="docs/images/welcome-preview.png" alt="Ecrã inicial do Diskora" width="100%" />
</p>

## Funcionalidades

- Escolha de qualquer pasta a partir do seletor nativo de cada sistema
- Varredura assíncrona, com cancelamento e indicadores de progresso
- Pastas e ficheiros ordenados pelo espaço que consomem
- Contagem de ficheiros, subpastas e itens inacessíveis
- Mapa proporcional para identificar rapidamente os maiores consumidores
- Pré-visualização de caminho completo e percentagem do total

<p align="center">
  <img src="src/assets/diskora-logo.png" width="64" alt="Ícone Diskora" />
  <br />
  <em>Descubra onde está o espaço.</em>
</p>

## Executar

Requer [Node.js](https://nodejs.org/) 20 ou superior.

```bash
git clone https://github.com/SEU-UTILIZADOR/Diskora.git
cd Diskora
npm install
npm start
```

Para criar instaladores para o sistema atual:

```bash
npm run package
```

O fluxo de publicação prepara pacotes `.dmg` (macOS), instaladores NSIS (Windows) e `AppImage`/`.deb` (Linux). As compilações devem ser feitas no respetivo sistema operativo, em CI ou localmente.

## Privacidade

Diskora funciona inteiramente no seu Mac. Não envia metadados, nomes de ficheiros ou qualquer informação para serviços externos. O acesso limita-se à pasta selecionada por si no seletor do sistema.

## Contribuir

Issues e pull requests são bem-vindos. Para alterações de interface, inclua uma captura de ecrã e mantenha o projeto sem dependências externas quando possível.

## Licença

MIT. Consulte [LICENSE](LICENSE).
