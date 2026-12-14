# Notre jardin secret

Un carnet privé pour les couples. Il réunit les souvenirs, les photos, les escapades sur un globe et les envies à partager. Les deux personnes peuvent écrire leur version d’un même souvenir et préparer une sélection de photos pour la famille.

## Démarrer en local

Installez Node.js 24 ou une version ultérieure, puis exécutez ces commandes à la racine du dépôt.

```bash
npm run build
npm run dev
```

L’aperçu écoute sur `127.0.0.1:8787`. Connectez-vous avec le [profil de test Alice](http://127.0.0.1:8787/signin-with-chatgpt?local=alice) pour créer un carnet. Pour essayer l’invitation, utilisez `sam@example.test` et ouvrez le [profil de test Sam](http://127.0.0.1:8787/signin-with-chatgpt?local=sam) dans une autre session de navigateur. Les comptes d’essai et les données de `.local/` restent sur votre machine.

```bash
npm test
```

## Structure

- `dist/` contient l’interface React, le thème et le globe.
- `server/` contient l’API du carnet et ses tests.
- `drizzle/` contient les migrations SQLite/D1.
- `worker/` contient le point d’entrée pour l’hébergement.

## Hébergement

Pour un déploiement via Sites, copiez `.openai/hosting.example.json` vers `.openai/hosting.json` et renseignez votre propre identifiant de projet. Le Worker utilise `DB` pour les souvenirs et les accès et `BUCKET` pour les photos. L’hébergeur doit authentifier les visiteurs et fournir des en-têtes d’identité fiables au Worker. Gardez le site en accès privé et autorisez les comptes invités.

Le bouton **Masquer** affiche un écran discret dans l’onglet courant. Utilisez **Se déconnecter** pour fermer la session.

Les crédits photo et carte figurent dans l’application. Les licences des ressources distribuées se trouvent dans `dist/assets/` et `dist/vendor/`.
