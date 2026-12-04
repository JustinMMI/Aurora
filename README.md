# Aurora

Site de la cellule Les Crackathons. Le journal des missions est servi par `missions/rapports.php` et stocké dans MySQL.

## Base de données

1. Créer une base MySQL vide dans WAMP ou dans VistaPanel ByetHost.
2. Importer `database.sql` une fois dans cette base. Le script crée les tables, ajoute les rapports présents dans l’ancien JSON et initialise le hash du code d’accès actuel.
3. Importer `missions/alert-banner.sql` dans la même base. Cette migration ajoute le réglage persistant du bandeau et sélectionne une alerte publique déjà en cours, s’il y en a une.
4. Copier `config.example.php` vers `config.php`, puis remplir l’hôte, le nom de base, l’utilisateur et le mot de passe MySQL. `config.php` est ignoré par Git.
5. Sur ByetHost, créer `config.php` directement dans `htdocs/` avec les identifiants de cette base. Ne jamais committer ce fichier.

Pour le développement local, le `config.php` ignoré du dépôt est déjà configuré pour la base WAMP `aurora`. Ouvrir le site avec WAMP (`http://localhost/Aurora/`) : Live Server ne peut pas exécuter PHP ni joindre l’API.

`database.sql` n’est pas à réimporter après chaque déploiement. Les nouveaux rapports, changements de statut et suppressions sont enregistrés directement par l’API PHP.
# Page découverte NOVA

La page `decouverte/decouverte.html` utilise l’API `decouverte/api.php`. Après avoir déployé le code, importer une fois `decouverte/migration.sql` dans la base Aurora. Les annonces se créent comme brouillons dans le panneau de la page ; la validation des termes interdits est appliquée côté serveur à la publication.
