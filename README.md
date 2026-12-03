# TMT v0.14.6 Beta — PROD (D21r2 — R01)

Publication PROD après migration D03 : 10/10 contrôles de conservation OK, résultat transmis le 03/12/2026. Aucun SQL supplémentaire nécessaire pour cette publication.

- Base graphique et fonctionnelle : R5.7.1.
- Configuration active : projet Supabase PROD uniquement. Les mentions PREPROD ci-dessous décrivent l’historique des révisions.
- Préservation des identifiants de stockage locaux : sessions, file d'estimations, contexte, langue. Ne pas effacer le stockage du navigateur. Les anciennes écritures SQL ne sont plus autorisées après la bascule.
- Moteur Edge existant conservé. Aucune clé privée, donnée utilisateur ou migration SQL dans ce package public.
- Déploiement GitHub Pages depuis la branche et le répertoire actuellement configurés.
- Recette finale sur appareils réels requise.
- Retour arrière : suivre G06 ; restaurer la compatibilité SQL et le frontend 0.13.14 coordonnés.

- Limite : la démo dynamique conserve son fonctionnement serveur actuel. La matrice locale pour les démos issues de tournois nécessite une évolution dédiée du protocole moteur/RPC, non incluse.

- Administration Démos : tournoi et nom sur la première ligne, notre équipe et équipe adverse sur la seconde ; section distincte des liens actifs avec compteur, liens désactivés repliables. Traductions FR/EN/DE/IT/ES ajoutées. Cache technique : 0.14.5-beta-prod-ui4 (historique).

- 0.14.2 : ajustements interface smartphone, archive des liens et écran de lien indisponible. Aucune refonte de la démo locale. Recette sur Safari iOS et plein écran requise.

- 0.14.3 : lisibilité des matrices, centrage capitaine, marges de cartes, stabilité des scénarios, plein écran et en-tête mobile, actions de démo à droite. Aucun changement SQL ou moteur.

- 0.14.4 : C11 — marge basse des commandes de langue et de signalement harmonisée avec l’en-tête, composant commun, sans modification SQL ni moteur.

- 0.14.5 : C12 — axe commun de l’en-tête PC ; C13 — bloc de configuration de ronde aligné sur la navigation, matrice inchangée ; D04 — Démos en troisième position (ordre clavier inclus). Aucun changement SQL, moteur ou données.

- Révision ui2 : S49 — alignement des identités sur les deux axes des matrices smartphone Résumé et Appariement, marge commune réservant l’étoile de capitaine, orientation adverse conservée, taille uniforme des fourchettes adaptée si nécessaire à la largeur des cellules. Version affichée 0.14.5 Beta inchangée. Aucun SQL, moteur ou changement de données. Recette réelle en attente.

- ui4 : S49 validé visuellement par utilisateur sur les aperçus ; axes alignés sur le début du blason, étoile indépendante ; largeur mobile réduite selon aperçu. Recette sur appareil réel et déploiement restent à confirmer. Aucun SQL, moteur ou stockage modifié.

## 0.14.6 Beta PREPROD D1
Reconstruction depuis 0.14.5 ui5. Configuration Supabase PREPROD uniquement. Requiert D02 PREPROD. D01–D06 : identité, renommage, capitaine explicite, onglets conservés, génération serveur. Pas de moteur local, pas de changement de stockage ni de migration dans le ZIP. Importateur inchangé. Recette intégrée nécessaire.

## D2 — correction visuelle D02
La plume de renommage réutilise le composant et les styles des tournois, sans fond ni bordure. Aucun changement de RPC, SQL ou données. Cache 0.14.6-beta-preprod-d2.

## D3 — libellé de l’équipe représentée
Dans le formulaire et les fiches de démonstration, « Notre équipe » devient « Équipe représentée » (traduction existante dans les cinq langues). Aucun changement SQL ou données. Cache 0.14.6-beta-preprod-d3.

## D4 — disposition des fiches de démonstration
Plume en haut à droite de chaque fiche, boutons Ouvrir / Copier / Désactiver sur une ligne inférieure, alignés à droite avec retour à la ligne si nécessaire. Libellé Équipe représentée conservé. Aucun changement de RPC ni de SQL. Cache 0.14.6-beta-preprod-d4.

## D5 — capitaine choisi explicitement
Aucune présélection, même si le capitaine du tournoi est connu. Une sélection manuelle est requise avant la création ; après succès, le champ redevient vide. Le changement de tournoi ou d’équipe réinitialise le choix. Les couleurs des sélecteurs ne changent pas. Les choix graphiques D3/D4 sont conservés. Aucun SQL, RPC ou changement des données existantes. Cache 0.14.6-beta-preprod-d8.

### Révision D6 — matrice et accès aux estimations
Correctif desktop (colonne identité, calcul indépendant des pseudonymes et factions, alignement sans dépendre du pointeur principal). Cases vides accessibles au capitaine via la fenêtre de saisie existante, Résumé et Appariement desktop. Pas de modification SQL, des données, du moteur ni du maintien de la matrice mobile.

### Révision D7 — géométrie des cases et polices d’appariement
Option 1 conservée. Bordures des cases vides et contours rouges dessinés en ombre interne sans incidence sur la géométrie. Règles desktop distinctes pour le Résumé et l’Appariement ; taille uniforme des pseudonymes avec compression horizontale individuelle seulement si nécessaire. Recalcul après mise en page de l’Appariement. Clic sur les estimations manquantes conservé. Aucun SQL.

### Révision D8 — restitution des séparateurs et alignements d’appariement
Référence : capture du 1er décembre 2026 à 22h02, archive de passation. Grille des deux couloirs sur toute la largeur utile ; titres et barres centrés au-dessus des défenseurs et attaquants, espacement des textes, mention contre centrée. Règles desktop uniquement. Les séparateurs de pools, cycles et en-tête historiques restent inchangés. Aucun changement de logique ni SQL.

## D9 — Géométrie commune Appariement
Même grille, mêmes cartes 2:3, mêmes polices en normal et en focus sur ordinateur (≥ 1024 × 601). Référence 1440 × 1000 : cartes 94 × 141 px. Le mode focus masque le reste de la page et centre le plateau. Aucun changement SQL ni RPC.

## D10 — Fonds des pools
Conservation du rayon de 10 px sur les quatre coins des fonds rouges et bleus ; extrémité intérieure du dégradé légèrement renforcée pour rendre les arrondis visibles. Aucun changement de géométrie, de logique ou de SQL.

## D11 — Audit de la zone Appariement
Référence fournie par l’utilisateur : 1440 × 1000, six joueurs, Luxembourg / Mercenaires - TUC. Pseudos des cartes remontés de 4 px sur ordinateur. Cartes 94 × 141 px à cette résolution, blasons et codes inchangés relativement à la carte. Répartition des couloirs et des séparateurs rapprochée de la référence, hauteur centrale et centrage ajustés pour les écrans hauts. Taille nominale uniforme des pseudos de la matrice indépendante du plus long pseudo (compression horizontale individuelle). Option 1 et gouttière des étoiles conservées. Pas de modification SQL, RPC ni moteur. Les règles mobile ne changent pas. Une capture WebP ne permet pas de certifier l’identité exacte avec le CSS historique.

## D12 — Hauteur de la matrice Appariement
Sur ordinateur (≥ 1024 × 601), la matrice remplit la hauteur réelle du panneau, déduction faite de son en-tête et des espacements, répartie entre les lignes de joueurs. Même géométrie en normal et focus. Cartes, séparateurs, logique, RPC et SQL inchangés. Tests Chromium : 9 configurations PC dans les deux modes, 1 configuration mobile de non-régression. Débordement technique préexistant de 1 px à 1440 × 1000 non traité.

## D13 — Fonds des pools, export et traduction
- Dégradés D9 rétablis, seuls les angles extérieurs des pools PC sont arrondis.
- Export JSON de tous les signalements enregistrés, réservé à l’administration ; données techniques autorisées, pas de capture binaire.
- Traduction automatique du navigateur désactivée par les attributs standards ; sélecteur interne FR/EN/DE/IT/ES maintenu. Pseudos, équipes, listes et factions non traduits.
- Aucun SQL.

## D14 — Import NewRecruit
- Alias des 16 factions issus du catalogue TMT FR/EN/DE/IT/ES, plus deux variantes françaises constatées dans le fichier utilisateur. Normalisation de la casse, des accents et des apostrophes pour la reconnaissance uniquement. Factions stockées en anglais canonique.
- Coûts en début ou fin de ligne : présentation normalisée en coût initial, sans traduction du contenu. Résumés de catégories reconnus ignorés, jamais comptés deux fois.
- Total manquant : calcul seulement devant un nouvel en-tête reconnu, avertissement soumis à la confirmation d'import existante. Total manquant en fin de fichier et lignes inconnues rejetés.
- Aucun CSS, moteur, SQL, RPC ni stockage modifié. Recette réelle PREPROD requise.

## D15 — Administration des démonstrations
Liste des liens actifs compactée (actions à droite des informations sous le titre sur PC, disposition verticale sur petits écrans). Aucun changement SQL ni fonctionnel.

## D16 — Dimensionnement des cartes PC
Cible : 14 % de la hauteur utile, ratio 2:3. Mesure des blocs réels de la zone commune normal/focus, limite de largeur et réserve de 2 px ; plancher de hauteur des lignes de matrice (32 px), score 14 px, pseudonyme nominal 12 px. Sous 1000 px de hauteur, compacter les espaces, le dock et le bloc de conseils (défilement des conseils si nécessaire). Largeur centrale historique 1520 px maximum, carte 138 px maximum. Les très petits écrans peuvent défiler plutôt que masquer les contrôles. Smartphone : règles D15 inchangées. Aucun SQL, pas de modification du moteur ou de la logique de saisie.

## D17 — Harmonisation des proportions de l’appariement PC
Référence : capture 1440 × 1000 du 2 décembre. Cartes 2:3, hauteur cible 14 % de la fenêtre utile. Largeur centrale cible 93,33 % (marges minimales 48 px), partage 56/44, hauteur centrale minimale 49,5 % de la fenêtre sur les PC pris en charge. Suppression des plafonds de largeur du plateau et de 138 px des cartes pour les grands écrans. Polices, en-têtes, conseils et progression adaptatifs au-delà de 1000 px de hauteur. Conservation du remplissage vertical de la matrice, du rendu des cartes, des fonds, séparateurs et alignements. Le mode normal et le mode focus utilisent les mêmes dimensions. Les écrans trop petits restent soumis aux contraintes de lisibilité et de largeur. Mobile inchangé (portrait ; invitation à tourner en paysage). Aucun SQL, RPC ni modification du moteur ou de la logique de saisie.
Recette locale Chromium : 24 couples effectif/résolution × 2 modes (48), 12 vérifications de phases à 8 joueurs, 16 relevés mobiles identiques à D16 dont 4 affichages paysage masqués par le message de rotation. Données de démonstration ; recette réelle PREPROD nécessaire.

## D18 — Conservation du défilement dans les estimations du capitaine
Construction hors DOM de la liste des coéquipiers avant remplacement atomique ; conservation de la position et du focus du bouton ouvert, avec révélation minimale de la première estimation si nécessaire. Retour à la ligne sélectionnée après fermeture de la fiche déléguée, y compris après reconstruction à l’enregistrement. Aucune modification du CSS, du moteur, des données ou des RPC.
Recette locale : 12 configurations (4 effectifs × 3 résolutions PC/mobile). Ouverture/fermeture, changement de coéquipier, navigation clavier, retour après annulation et enregistrement local avec étoile validés. Aucun accès Supabase ; validation PREPROD réelle à faire.

## D19 — Candidat mobile portrait, à comparer à la référence originale avant PROD
Correction ciblée : fonds de pools ajustés à la largeur des cartes, angles extérieurs arrondis et intérieurs droits, fondu d’origine intact ; réserve stable du texte conseil de 64 px au lieu de 94 px, contrôles et défilement interne du texte long conservés. La disposition sur une seule rangée introduite en 0.13 est conservée, car elle diffère de la spécification historique 0.12 (4×2 à huit joueurs). Ne pas arbitrer ce point sans validation utilisateur. Référence historique `TMT_012_aere_390x664_portrait.png` identifiée dans l’index de la passation du 30/11 mais image originale indisponible : aucune conformité pixel par pixel ne peut être certifiée.
Recette locale Chromium : 20 couples effectif/résolution portrait (4/5/6/8 × 360×640, 390×620, 390×664, 390×844, 430×932), dimensions homogènes des cartes/emplacements, aucun chevauchement mesuré en focus, matrice au maintien accessible ; 24 relevés de phases à deux hauteurs, dimensions des cartes et positions des pools stables ; 8 relevés PC normal/focus à 1440×1000 et 1920×1080 (4/8 joueurs) identiques à D18. Tests en démonstration locale, pas Safari réel. Les JS ne changent que pour version/cache. Aucun SQL ni moteur modifié.

## D20 — R01
Reconstruction du candidat graphique d'après les 12 captures R01 approuvées, sans remplacement des références. Conseils compacts, taille des cartes mobile adaptative, pools symétriques et identités de la matrice mobile homogènes. Révision locale de l'architecture responsive ciblée ; l'ensemble des CSS historiques n'a pas été refactorisé. Recette PREPROD réelle requise avant PROD. Aucun SQL supplémentaire.

## D21 — Croix de sortie du focus
Centrage vertical sur l’en-tête, sans changement des cartes, matrices, pools ni conseils. Le bouton reste masqué lors du maintien de la matrice mobile. Aucun SQL.

## Publication PROD D21r2
Configuration et clé publique reprises du ZIP de sauvegarde GitHub PROD ui5. Cache distinct 0.14.6-beta-prod-d21r2. Code graphique R01 D21r2 inchangé. Recette réelle PROD requise. Réserve connue : débordement tablette 800 × 1100, non corrigé. Ne pas effacer le stockage local ; vérifier la session PROD si un compte PREPROD était utilisé sur le même domaine.
