# TMT v0.14.5 Beta — PROD

Correctif frontend sur le schéma PROD v0.14 déjà migré. Aucune migration SQL nécessaire.

- Base graphique et fonctionnelle : R5.7.1.
- Configuration : projet Supabase PROD repris du frontend 0.13.14.
- Préservation des identifiants de stockage locaux : sessions, file d'estimations, contexte, langue. Ne pas effacer le stockage du navigateur. Les anciennes écritures SQL ne sont plus autorisées après la bascule.
- Moteur Edge existant conservé. Aucune clé privée, donnée utilisateur ou migration SQL dans ce package public.
- Déploiement GitHub Pages depuis la branche et le répertoire actuellement configurés.
- Recette finale sur appareils réels requise.
- Retour arrière : suivre G06 ; restaurer la compatibilité SQL et le frontend 0.13.14 coordonnés.

- Limite : la démo dynamique conserve son fonctionnement serveur actuel. La matrice locale pour les démos issues de tournois nécessite une évolution dédiée du protocole moteur/RPC, non incluse.

- Administration Démos : tournoi et nom sur la première ligne, notre équipe et équipe adverse sur la seconde ; section distincte des liens actifs avec compteur, liens désactivés repliables. Traductions FR/EN/DE/IT/ES ajoutées. Cache technique : 0.14.5-beta-prod-ui4.

- 0.14.2 : ajustements interface smartphone, archive des liens et écran de lien indisponible. Aucune refonte de la démo locale. Recette sur Safari iOS et plein écran requise.

- 0.14.3 : lisibilité des matrices, centrage capitaine, marges de cartes, stabilité des scénarios, plein écran et en-tête mobile, actions de démo à droite. Aucun changement SQL ou moteur.

- 0.14.4 : C11 — marge basse des commandes de langue et de signalement harmonisée avec l’en-tête, composant commun, sans modification SQL ni moteur.

- 0.14.5 : C12 — axe commun de l’en-tête PC ; C13 — bloc de configuration de ronde aligné sur la navigation, matrice inchangée ; D04 — Démos en troisième position (ordre clavier inclus). Aucun changement SQL, moteur ou données.

- Révision ui2 : S49 — alignement des identités sur les deux axes des matrices smartphone Résumé et Appariement, marge commune réservant l’étoile de capitaine, orientation adverse conservée, taille uniforme des fourchettes adaptée si nécessaire à la largeur des cellules. Version affichée 0.14.5 Beta inchangée. Aucun SQL, moteur ou changement de données. Recette réelle en attente.

- ui4 : S49 validé visuellement par utilisateur sur les aperçus ; axes alignés sur le début du blason, étoile indépendante ; largeur mobile réduite selon aperçu. Recette sur appareil réel et déploiement restent à confirmer. Aucun SQL, moteur ou stockage modifié.
