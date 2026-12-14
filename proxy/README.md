# Proxy BGG de Dépile (Cloudflare Worker)

L'API XML de BoardGameGeek exige un jeton (`Authorization: Bearer <jeton>`). Ce jeton **ne doit jamais être
dans l'app** : tout ce qui part sur GitHub Pages est public. Ce petit Worker se place entre l'app et BGG :

- il ajoute l'en-tête `Authorization` avec le jeton, gardé comme **secret Worker** ;
- il n'autorise que `GET` sur `/xmlapi2/search`, `/xmlapi2/thing`, `/xmlapi2/collection`, `/xmlapi2/plays`
  (tout le reste → 404) ;
- il n'accepte que les requêtes venant de ton GitHub Pages (en-tête `Origin`, CORS) ;
- il met en cache les réponses réussies de `/thing` **7 jours** (les fiches de jeux changent peu) et de
  `/search` **1 jour** ;
- il limite le débit par IP (60 requêtes/minute vers BGG par défaut, les réponses en cache ne comptent pas) et relaie les `202`, `429` et `Retry-After` de BGG
  tels quels, pour que l'app réessaie proprement.

Il appelle `https://boardgamegeek.com` (sans `www`).

## Prérequis

1. Un compte Cloudflare (l'offre gratuite suffit).
2. Un jeton d'API BGG, obtenu en enregistrant une application auprès de BoardGameGeek (suis la procédure
   indiquée sur la page de l'API XML de BGG ; je n'ai pas pu la vérifier en détail).
   Garde-le pour toi.
3. Node.js installé.

## Déploiement

Depuis ce dossier `proxy/` :

```sh
npm install -g wrangler     # ou: npx wrangler ...
wrangler login
```

Édite `wrangler.toml` et mets l'origine de ton site dans `ALLOWED_ORIGINS`, **sans chemin** :

```toml
ALLOWED_ORIGINS = "https://ton-pseudo.github.io"
```

Pour tester en local en plus, ajoute l'origine du serveur de dev : `"https://ton-pseudo.github.io, http://localhost:5173"`.

Enregistre le jeton comme secret (il te sera demandé, il n'apparaît ni dans le code ni dans l'historique) :

```sh
wrangler secret put BGG_TOKEN
```

Puis déploie :

```sh
wrangler deploy
```

Wrangler affiche l'adresse du Worker, du type `https://depile-bgg-proxy.<ton-sous-domaine>.workers.dev`.

## Brancher l'app

Dans le dépôt GitHub de Dépile : **Settings → Secrets and variables → Actions → Variables**, crée la variable
`BGG_PROXY_URL` avec l'adresse du Worker (sans `/` final). Le prochain déploiement l'utilisera : le bandeau
« Mode démo » disparaît et la recherche interroge BGG pour de vrai.

En local : crée un fichier `.env.local` à la racine du projet avec
`VITE_BGG_PROXY_URL=https://depile-bgg-proxy.<ton-sous-domaine>.workers.dev`.

> Ce n'est pas un secret : l'adresse du proxy est visible dans l'app. C'est pour ça que le proxy filtre les
> origines, les chemins et le débit.

## Vérifier

```sh
curl -i -H "Origin: https://ton-pseudo.github.io" \
  "https://depile-bgg-proxy.<ton-sous-domaine>.workers.dev/xmlapi2/search?query=azul&type=boardgame"
```

- `200` avec du XML : tout va bien.
- `403 Origine non autorisée` : vérifie `ALLOWED_ORIGINS`.
- `500 Jeton BGG non configuré` : relance `wrangler secret put BGG_TOKEN`.
- `401` venant de BGG : le jeton est refusé, vérifie-le sur BGG.

Un second appel identique à `/xmlapi2/thing?id=...` renvoie l'en-tête `X-Depile-Cache: HIT`.

Pour suivre les journaux en direct : `wrangler tail`.

## Limites à connaître

- Le limiteur de débit vit en mémoire de chaque instance du Worker : c'est un garde-fou, pas une garantie
  stricte. Pour une limite globale, Cloudflare propose une liaison « Rate Limiting » qu'on peut brancher à la
  place de `RateLimiter` dans `src/index.ts`.
- Le filtre `Origin` empêche un autre site d'utiliser ton proxy depuis un navigateur, mais pas un script qui
  forge l'en-tête. Le limiteur et la liste blanche de chemins réduisent l'abus possible.
- Le cache est celui du point de présence Cloudflare (`caches.default`) : il n'est pas partagé entre régions.

## Code

- `src/handler.ts` : toute la logique (testée par `src/handler.test.ts`, lancé avec les tests du projet).
- `src/index.ts` : point d'entrée Cloudflare.
