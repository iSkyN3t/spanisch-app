# Español – Spanisch lernen (PWA)

Private Lern-App für kastilisches Spanisch (A1 → B2). Läuft als Progressive Web App auf dem iPhone, Daten bleiben lokal auf dem Gerät.

- Plan & Entscheidungen: [docs/plan.md](docs/plan.md)
- Lehrplan: [docs/lehrplan.md](docs/lehrplan.md)

## Entwicklung
```
npm install
npm run dev      # lokaler Server (auch im WLAN erreichbar)
npm run deploy   # bauen und auf GitHub Pages veröffentlichen
npm run validate # Lerninhalte strukturell prüfen
npm run e2e      # alle Lektionen in WebKit (Safari) mit iPhone-Emulation durchspielen
```

Inhalte: `src/content/<niveau>/kapNN.ts`, Regeln in [docs/autoren-leitfaden.md](docs/autoren-leitfaden.md).
