# Matrice de tests — Développement et UX

Utiliser cette matrice après chaque itération. Les critères UX s'évaluent avec des participants ; les tests automatisés ne prouvent pas à eux seuls l'efficacité auprès de seniors.

| Test | Précondition | Action | Résultat attendu | Priorité |
|---|---|---|---|---|
| T01 | Desktop sans casque | Lancer scène | Vue assise, aucune erreur console | P0 |
| T02 | S1 | Cliquer bouton d'aide | Indicateur d'agent, pas d'activation de commande | P0 |
| T03 | S1 | Demander antibrouillards | Commande cible s'éclaire et est expliquée | P0 |
| T04 | S1 | Survoler commande seulement | Aucun changement d'état physique | P0 |
| T05 | S1 | Cliquer antibrouillards | Commande active, halo éteint, journal complet | P0 |
| T06 | S1 | Interrompre avant clic | Halo et voix cessent ; état annulé | P0 |
| T07 | S1 | Demander une commande inexistante | Clarification, aucune commande activée | P0 |
| T08 | S2 | Vélo masqué | L'agent ne prétend pas voir un vélo non détecté | P0 |
| T09 | S2 | Vélo détectable + intention tourner | LED droite vigilance, raison « conflit de trajectoire » | P0 |
| T10 | S2 | Choisir attendre | Cycliste passe ; LED s'éteint ; action dans journal | P0 |
| T11 | S2 | Choisir continuer trop tôt | LED urgente et pause avant choc ; pas de conduite automatique | P0 |
| T12 | S2 | Demander pourquoi | Explication liée à la manœuvre | P1 |
| T13 | S2 | Changer seulement le niveau de LED | Direction conservée, pattern/largeur différent | P0 |
| T14 | Tout scénario | Reset puis rejouer | États neutralisés ; séquence reproductible | P0 |
| T15 | Tout scénario | Clic répété/rapide | Pas de double activation ni de minuteur fantôme | P0 |
| T16 | XR compatible | Pointer puis valider | Même actions qu'à la souris | P0 |
| T17 | Sans casque XR | Démarrer en desktop | Toutes les interactions principales restent accessibles | P0 |
| T18 | Sans micro | Simuler commande | Le scénario complet reste accessible | P0 |
| T19 | Sans contrôleur haptique | Déclencher haptique | Statut « non supporté », pas « vibration exécutée » | P2 |
| T20 | Mode discret vs explicatif | Rejouer scène même seed | Trajectoires/risques identiques ; signaux différents | P1 |
| T21 | S3 | Refuser détour | Itinéraire initial conservé | P1 |
| T22 | S6 | Effacer préférence | Profil revient au défaut | P2 |
| T23 | Concurrence risques | Deux alertes | Une alerte principale priorisée | P1 |
| T24 | Audit du contenu | Toutes les pages | Aucun âge erroné, aucun terme infantilisant | P0 |
| T25 | Export | Cliquer export journal | Fichier JSON complet sans nom, voix, donnée sensible | P1 |
| T26 | UX senior | Demander d'expliquer LED sans indice | Localisation ET signification correctement restituées | Étude |
| T27 | UX senior | Chercher la commande avec/sans guidage | Temps, erreurs, autonomie et commentaires documentés | Étude |
| T28 | UX senior | Tester mode explicatif/discret | Compréhension, stress, contrôle et confiance réaliste comparés | Étude |

## Fiche d'observation UX à dupliquer

- ID participant **anonyme** : `P__` · Condition : `A/B` · Matériel : `desktop / casque` · Assistant : `discret/standard/explicatif`.
- Qu'avez-vous compris du signal ? Où fallait-il regarder ? Pourquoi ?
- Qu'avez-vous pensé que l'IA pouvait faire à votre place ?
- À quel moment avez-vous eu envie de demander plus d'informations, ou au contraire moins ?
- Auriez-vous préféré un bouton, la voix, un signal haptique, ou une combinaison ?
- Quelles limites du système avez-vous retenues ?
- Mesures et observations : temps de localisation, précision, erreurs, demandes de répétition, abandon, gêne visuelle, sentiment de maîtrise.
- Conclusion : hypothèse conservée / modifiée / abandonnée + preuve observée.
