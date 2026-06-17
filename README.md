# Portfolio | Ir Frumence

Portfolio personnel d'**Ir Frumence** — Administrateur Réseaux & Développeur Full Stack (Kolwezi, RDC).

## Structure du projet

```
portfolio/
├── index.html          # Version web principale
├── css/
├── js/
│   ├── config.js       # Configuration (fallback hors ligne)
│   ├── loader.js       # Charge le contenu depuis l'API
│   └── script.js
├── images/
├── admin/              # Espace administrateur (dashboard + édition)
├── server/             # Backend Node.js (API + base de données)
├── portfolio-apk/      # Application Android (WebView)
├── portfolio_flutter/  # Application Flutter (WebView)
├── lance-serveur.bat   # Démarre le serveur + admin
├── sync-assets.js      # Sync (Node.js)
└── sync-assets.ps1     # Sync (PowerShell)
```

## Configuration (un seul fichier)

**Modifiez uniquement `js/config.js`** :

1. **Formspree** : créez un formulaire sur [formspree.io](https://formspree.io), récupérez l'ID et remplacez `YOUR_FORM_ID`
2. **Liens projets** : mettez à jour les URLs `demo` et `repo` pour chaque projet

## Espace administrateur

**Lancez le serveur** pour accéder à l'admin et aux mises à jour en direct :

- Double-cliquez sur `lance-serveur.bat` (utilise Node.js si installé, sinon Python)

Ou manuellement :
```bash
cd server
# Avec Node.js :
npm install && npm start

# Ou avec Python (aucune installation) :
python server.py
```

- **Site** : http://localhost:3000
- **Admin** : http://localhost:3000/admin
- **Mot de passe initial** : si `ADMIN_DEFAULT_PASSWORD` n'est pas défini dans `server/.env`, le serveur génère un mot de passe temporaire au premier démarrage et l'affiche dans la console.

Dans l'admin vous pouvez :
- Voir le **tableau de bord** (visiteurs, statistiques)
- **Modifier le contenu** (texte, projets, compétences, contact) — les changements s'appliquent immédiatement sur le site et les apps
- Changer le mot de passe

Pour que les **apps mobiles** reçoivent les mises à jour en direct :
1. Déployez le serveur (Railway, Render, VPS...)
2. Dans `portfolio_flutter/lib/config.dart` : `portfolioUrl = 'https://ir-frumence.com'`
3. Dans `portfolio-apk` : définissez `PORTFOLIO_URL` dans `MainActivity.java`

## Lancer le site (sans serveur)

Double-cliquez sur `lance-portfolio.bat` ou ouvrez `index.html` dans un navigateur. Pour un serveur statique :

```bash
# Avec Python
python -m http.server 8000

# Avec Node.js (npx)
npx serve .
```

## Applications mobiles

### Android (portfolio-apk)

```bash
cd portfolio-apk
./gradlew assembleDebug
```

APK généré : `app/build/outputs/apk/debug/app-debug.apk`

### Flutter (portfolio_flutter)

```bash
cd portfolio_flutter
flutter pub get
flutter build apk
```

## Synchroniser les assets

Après modification des fichiers web à la racine :

```powershell
.\sync-assets.ps1
```

ou avec Node.js :

```bash
node sync-assets.js
```

**Images requises** dans `images/` : `profil1.jpg`, `ecom.png`, `img2.JPG`, `infra.PNG`, `background2.jpg`

## Technologies

- HTML5, CSS3, JavaScript
- Font Awesome 6, Google Fonts (Space Grotesk)
- Formspree (formulaire de contact)
- Android WebView / Flutter WebView
- OpenAI Responses API (chatbot, optionnel)

## Chatbot OpenAI

Le chatbot peut utiliser l'API OpenAI pour produire des réponses plus naturelles tout en restant guidé par les données du portfolio et la FAQ locale.

Configuration :

1. créez `server/.env` à partir de `server/.env.example`
2. renseignez `OPENAI_API_KEY`
3. optionnellement, changez `OPENAI_MODEL` si vous voulez un autre modèle
4. redémarrez le serveur

Exemple :

```env
OPENAI_API_KEY=your_openai_api_key_here
OPENAI_MODEL=gpt-5.4-mini
OPENAI_TIMEOUT_MS=20000
```

Si la clé API est absente ou si l'appel OpenAI échoue, le chatbot retombe automatiquement sur la FAQ locale.

## Contact

- **Email** : rogerfrumence@gmail.com
- **Téléphone** : +243 847649171
- **LinkedIn** : [Roger Frumence](https://www.linkedin.com/in/roger-frumence-37ba39387)
- **WhatsApp** : [+243 847649171](https://wa.me/243847649171)
