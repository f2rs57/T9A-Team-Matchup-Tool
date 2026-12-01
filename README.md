# TMT v0.14 Beta — PROD

Package frontend cible. Ne publier qu'après migration SQL G06 validée et pendant la fenêtre de bascule.

- Base graphique et fonctionnelle : R5.7.1.
- Configuration : projet Supabase PROD repris du frontend 0.13.14.
- Préservation des identifiants de stockage locaux : sessions, file d'estimations, contexte, langue. Ne pas effacer le stockage du navigateur. Les anciennes écritures SQL ne sont plus autorisées après la bascule.
- Moteur Edge existant conservé. Aucune clé privée, donnée utilisateur ou migration SQL dans ce package public.
- Déploiement GitHub Pages depuis la branche et le répertoire actuellement configurés.
- Recette finale sur appareils réels requise.
- Retour arrière : suivre G06 ; restaurer la compatibilité SQL et le frontend 0.13.14 coordonnés.
