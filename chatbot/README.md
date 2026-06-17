# Chatbot du Portfolio

Ce dossier contient l'interface du chatbot servie par le serveur principal du portfolio.

## Source de verite

Le chatbot actif du site est unifie autour de:

- `server/index.js` pour les routes `/chatbot`, `/api/chat` et `/api/faq/*`
- `server/data/faq.json` pour la FAQ active
- `server/data/db.json` pour l'historique local des messages

Le dossier `chatbot/` reste utile pour:

- `index.html` : interface du chatbot
- `server.js` : point d'entree de compatibilite qui lance le vrai serveur
- la documentation locale

## Demarrage recommande

```bash
cd server
npm install
npm start
```

Ensuite, ouvre:

- `http://localhost:3000/chatbot`
- ou la page principale du portfolio

## Modifier les reponses

Pour modifier le chatbot utilise par le site:

1. edite `server/data/faq.json`
2. redemarre le serveur si necessaire

## Ancienne piste PostgreSQL

Les fichiers suivants sont conserves comme piste technique ancienne ou future:

- `db-config.js`
- `database.sql`
- les documents de migration PostgreSQL

Ils ne sont plus la source active du chatbot embarque dans le portfolio.
