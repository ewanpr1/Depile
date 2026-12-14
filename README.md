# Dépile

Ta ludothèque de jeux de société, dans une PWA 100 % locale : ce que tu possèdes, ce à quoi tu joues, et ce qui
dort au fond de la pile.

- Vite + React + TypeScript strict, React Router, Dexie (IndexedDB), vite-plugin-pwa.
- Les données restent sur l'appareil. Export/import JSON dans **Réglages**.
- BoardGameGeek passe par un proxy (`proxy/`) qui détient le jeton. Sans proxy configuré, l'app tourne en
  **mode démo** avec des données d'exemple.

## Développer

```sh
npm install
npm run dev        # http://localhost:5173
npm test           # Vitest (app + proxy)
npm run lint       # ESLint + Prettier
npm run build      # vérification des types + build de production
npm run icons      # régénère les icônes PWA depuis scripts/gen-icons.mjs
```

Pour utiliser le vrai BGG en local, crée `.env.local` avec `VITE_BGG_PROXY_URL=<adresse du proxy>`.

## Déployer sur GitHub Pages

1. Crée un dépôt GitHub (par exemple `depile`) et pousse ce dossier sur la branche `main`.
2. Dans le dépôt : **Settings → Pages → Build and deployment → Source : GitHub Actions**.
3. Chaque push sur `main` lance `.github/workflows/ci.yml` : lint, tests, build avec le chemin `/<nom-du-dépôt>/`,
   puis déploiement. L'app est servie sur `https://<ton-pseudo>.github.io/<nom-du-dépôt>/`.
4. Quand le proxy BGG est en ligne (voir [proxy/README.md](proxy/README.md)), ajoute la variable
   **Settings → Secrets and variables → Actions → Variables → `BGG_PROXY_URL`** et relance le workflow.

Installer sur le téléphone : ouvre l'adresse dans Safari (iOS) ou Chrome (Android), puis « Sur l'écran
d'accueil » / « Installer l'application ».

## Logo « Powered by BGG »

L'écran **À propos** affiche le logo officiel s'il trouve `public/powered-by-bgg.png`. Récupère ce fichier
dans les ressources de marque fournies par BoardGameGeek et dépose-le à cet endroit ; en attendant, un badge
texte « Powered by BGG » (avec le lien vers boardgamegeek.com) le remplace.

## Organisation

| Dossier          | Contenu                                                              |
| ---------------- | -------------------------------------------------------------------- |
| `src/domain`     | Modèle, stats (fonctions pures, « maintenant » injectable), filtres  |
| `src/db`         | Base Dexie, dépôt, hooks, sauvegarde JSON                            |
| `src/bgg`        | Client BGG (simulé / HTTP), parsing XML et CSV, import, fixtures     |
| `src/config`     | Correspondance catégories/mécaniques BGG → types de l'app (éditable) |
| `src/screens`    | Écrans                                                               |
| `src/components` | Composants partagés, icônes, styles de la charte                     |
| `proxy`          | Cloudflare Worker qui ajoute le jeton BGG                            |
