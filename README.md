# Portfolio | Ir Frumence

Portfolio personnel d'**Ir Frumence** — Administrateur Réseaux & Développeur Full Stack (Kolwezi, RDC).

## Structure du projet

```
portfolio/
├── index.html          # Version web principale
├── css/
├── js/
│   ├── config.js       # ⭐ Configuration (Formspree + liens projets)
│   └── script.js
├── images/
├── portfolio-apk/      # Application Android (WebView)
├── portfolio_flutter/  # Application Flutter (WebView)
├── sync-assets.js      # Sync (Node.js)
└── sync-assets.ps1     # Sync (PowerShell)
```

## Configuration (un seul fichier)

**Modifiez uniquement `js/config.js`** :

1. **Formspree** : créez un formulaire sur [formspree.io](https://formspree.io), récupérez l'ID et remplacez `YOUR_FORM_ID`
2. **Liens projets** : mettez à jour les URLs `demo` et `repo` pour chaque projet

## Lancer le site web

Double-cliquez sur `lance-portfolio.bat` ou ouvrez `index.html` dans un navigateur. Pour un serveur local :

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

## Contact

- **Email** : rogerfrumence@gmail.com
- **Téléphone** : +243 847649171
- **LinkedIn** : [Roger Frumence](https://www.linkedin.com/in/roger-frumence-37ba39387)
- **WhatsApp** : [+243 847649171](https://wa.me/243847649171)
