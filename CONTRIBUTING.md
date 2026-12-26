# Contribuer

Merci. Le projet est fait pour qu'ajouter un jeu soit un exercice cadré : un objet qui
respecte un contrat, des tests qui le prouvent, douze phrases. Le reste vient du socle.

## Avant tout

```bash
npm ci --ignore-scripts
git config core.hooksPath .githooks
npm run verify
```

Une pull request doit passer `npm run verify` (typage strict, tests, construction du
client, audit, hygiène) et les contrôles de la CI. La fusion se fait en « squash ».
Les commits portent une adresse `@users.noreply.github.com`.

## Ajouter un jeu

1. Copier `packages/games/huit-americain` (ou `tarot`, pour un jeu à plis avec enchères)
   vers `packages/games/<mon-jeu>` ; renommer le paquet (`@jdc/<mon-jeu>`) et le déclarer
   dans `packages/server/package.json` (le `Dockerfile` copie `packages/games` en entier).
2. Écrire `src/rules.ts` : l'état `S`, les coups `M`, la vue `V`, et l'objet
   `GameDefinition<S, M, V>`. Le contrat est documenté ligne par ligne dans
   `packages/core/src/contract.ts`. Trois règles sont non négociables :
   - les règles sont **pures** : `applyMove` renvoie un nouvel état, sans réseau, sans
     horloge, sans autre aléa que le `Rng` reçu ;
   - `view(state, seat)` ne contient **que** ce que le siège a le droit de voir, et rien
     d'interne (pas d'identifiants, pas de pioche, pas de mains adverses) ;
   - `determinize(state, seat, rng)` tire un monde possible **compatible avec la vue**.
   Un coup = un choix : si une décision porte sur plusieurs cartes (un écart), la découper
   en autant de coups ; c'est ce qui garde `legalMoves` énumérable et le bot capable de
   raisonner. L'état et les coups doivent être **copiables tels quels** (objets simples,
   tableaux, nombres, chaînes : ni fonctions ni classes à méthodes) : les bots calculent dans
   un fil à part, qui en reçoit une copie. Si le jeu a sa propre stratégie de bot, la brancher par `botMove` (facultatif),
   qui reçoit le niveau de la table : au niveau « facile », c'est à elle de jouer moins bien ;
   sinon le MCTS générique joue avec `rolloutMove`. Pour `determinize`, `repartir` (socle)
   distribue les cartes inconnues en respectant les renonces observées. `roundSummary` peut renvoyer un `label`
   (« Garde — {0} », les `{n}` deviennent des noms) : c'est la ligne de la feuille de marque,
   que le socle tient pour tous les jeux. Dans un jeu par équipes, ou dès qu'une égalité en
   tête est possible, renvoyer tous les vainqueurs par `matchWinners` (les trois jeux le
   font) : chacun compte la partie gagnée.
   Le jeu suit la règle officielle ; un usage qui s'en écarte se déclare dans `variants` (textes sous
   `games.<mon-jeu>.variants.<code>`), éteint par défaut et jamais appliqué en ligne.
   Si le jeu redonne en cours de manche (tout le monde passe), renvoyer vrai dans `isFreshDeal` :
   « Rejouer la donne » en a besoin. Un jeu de levées garde ses plis dans `tricks` et ne les met
   dans la vue qu'une fois la donne finie, sauf le dernier.
3. Enregistrer le jeu dans `packages/server/src/games.ts`.
4. Écrire les tests, en copiant la structure de `test/rules.test.ts` :
   - création de manche, coups légaux (clés uniques), coups illégaux refusés, fin de manche
     et de partie, scores ;
   - **la vue ne fuit rien** : une carte d'une main adverse n'apparaît jamais dans la vue
     d'un autre siège ;
   - **determinize** conserve la main du siège, les tailles et le multi-ensemble de cartes ;
   - des parties entières avec `rolloutMove` se terminent (pas de manche infinie) ;
   - le bot MCTS trouve un coup gagnant évident.
5. Ajouter les textes : `packages/client/public/i18n/fr.json` (nom, présentation, règles
   paragraphe par paragraphe sous `games.<mon-jeu>.rules`, douze phrases, succès), une page
   `packages/client/public/jeu/<mon-jeu>/index.html` et son script. Le script n'écrit que
   le rendu de la table et du bilan : il appelle `demarrerSalle` (`salle.ts`), qui fournit
   tout le parcours (identité, modes, file, table privée, niveau, nombre de joueurs, règles,
   menu, réactions, fin de manche, reprise). Les mots propres au jeu (« donne » plutôt que
   « manche ») se posent sous `games.<mon-jeu>.ui`.
6. Mettre à jour `README.md`, la page « À propos » (liste des règles), le raccourci dans
   `manifest.webmanifest`, la liste des succès de `profil.ts` et les tests du serveur. La
   nouvelle page doit porter `viewport-fit=cover` et une description : tout ce qui est fixé
   en haut ou en bas respecte `env(safe-area-inset-*)`, sans quoi l'iPhone en application
   glisse le contenu sous la barre d'état.
6 bis. Regarder la table à **393 px de large** avant de proposer : c'est là que le centre
   (enchères, consignes, pli) se dispute la place avec les sièges et la main.
7. Monter la version d'un geste : `node scripts/version.mjs x.y.z` (package.json,
   package-lock.json, `sw.js` et l'empreinte `?v=` des scripts et des styles dans les pages —
   c'est elle qui sort un navigateur resté sur d'anciens fichiers). Puis écrire l'entrée du
   journal, avec son ancre `<a name="vX.Y.Z"></a>` au-dessus du titre : la page « À propos »
   du site pointe dessus. À la fusion, `etiquette.yml` pose l'étiquette `vX.Y.Z` sur le commit
   de fusion et publie une release GitHub avec cette entrée pour texte ; `release.yml`
   publie l'image portant ce numéro. Rien à faire à la main.

## Ce qu'on ne fait pas

- Pas de messagerie libre entre joueurs, pas de pseudo affiché sans assainissement.
- Pas de dépendance ajoutée sans une bonne raison écrite dans la PR : le projet en a deux.
- Pas de `innerHTML`, pas de script ni de style en ligne, pas de ressource chargée depuis
  un tiers : la CSP et l'hygiène le refusent.
- Pas de collecte nouvelle sans mise à jour de la page « Vos données » et du registre.

## Signaler une faille

Voir [SECURITY.md](SECURITY.md) : signalement privé, pas de ticket public.
