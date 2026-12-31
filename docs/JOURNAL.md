# Journal des versions

Ce que l'on fait à chaque version, et pourquoi. La version est celle de `package.json`,
visible sur `/api/version` du site. Le journal est repris tel quel dans le wiki du dépôt
(dossier `wiki/`, synchronisé à chaque fusion sur `main`).

---

<a name="v0.11.3"></a>
## 0.11.3 — 31 décembre 2026

**La bibliothèque qui porte les connexions de jeu est mise à jour, pour corriger deux failles publiées.**

Corrigé
- **`ws`** passe de 8.23.2 à 8.23.4. Deux avis de sécurité de gravité haute (GHSA-8862-65x6-997w et GHSA-25qv-j4h4-x525) décrivent comment des messages préparés exprès peuvent occuper le serveur au point de le bloquer. Cette bibliothèque arrive avec Socket.io, elle est donc utilisée par le site. Aucune règle de jeu ni aucun écran ne change.

---

<a name="v0.11.2"></a>
## 0.11.2 — 28 décembre 2026

**Changer d'adresse à chaque demande ne permet plus de contourner les limites du site.**

Corrigé
- **Limites par adresse** (création de profil, passkeys, pages, connexions de jeu) : en IPv6, un abonné reçoit des milliards d'adresses, et chacune avait son propre compteur. Il suffisait d'en changer à chaque demande pour créer autant de profils qu'on voulait : 40 sur 40 à l'essai, pour une limite de dix par heure. Les compteurs portent maintenant sur les 64 premiers bits, qui désignent l'abonné. Rien ne change en IPv4.
- **Installation derrière un proxy local** (`TRUST_PROXY=1`, ce qui n'est pas le cas du site) : l'adresse retenue était la première de `X-Forwarded-For`, que le visiteur écrit lui-même. C'est maintenant la dernière, celle qu'ajoute le proxy.

Ajouté
- **Des attaques connues, rejouées à chaque version** contre le vrai serveur : adresses changées ou inventées, connexion de jeu ouverte depuis un autre site, requête glissée dans une autre, en-têtes falsifiés, corps piégés. Les autres familles d'attaques courantes (SAML, GraphQL, JWT, modèles de page, XML) ne s'appliquent pas : le site n'utilise rien de tout cela.

---

<a name="v0.11.1"></a>
## 0.11.1 — 26 décembre 2026

**Tarot à cinq : le nom du joueur en haut à droite n'est plus couvert par les boutons.**

Corrigé
- **Tarot à cinq**, sur téléphone couché, tablette et ordinateur : les boutons du coin (thème, menu) mordaient sur l'étiquette du siège en haut à droite. Les deux sièges du haut se rapprochent du milieu, à égale distance.
- **Un test échouait au hasard**, environ une fois sur quarante, et pouvait bloquer une mise à jour sans raison. Il remplaçait l'état d'une table pendant qu'un coup forcé attendait encore son tour, et ce coup se jouait dans l'état remplacé. Le jeu lui-même n'a jamais eu ce défaut : seul un test change l'état d'une table par en dessous.

---

<a name="v0.11.0"></a>
## 0.11.0 — 26 décembre 2026

**Au tarot, on peut annoncer et réussir un chelem ; les misères arrivent en variante, à cocher.**

Ajouté
- **Chelem** (faire tous les plis), selon le règlement de la Fédération : +400 points annoncé et réussi, +200 réussi sans annonce, −200 annoncé et manqué ; si c'est la défense qui fait tous les plis, chaque défenseur reçoit 200 points. Ces primes ne sont pas multipliées par le contrat.
  - L'annonce donne l'entame au preneur, quel que soit le donneur.
  - Au dernier pli d'un chelem, l'Excuse remporte le pli ; le Petit mené à l'avant-dernier pli compte alors comme au bout.
  - Son écart posé, le preneur choisit « Commencer » ou « Annoncer le chelem ». La question se pose à chaque donne : ne la poser qu'aux belles mains les trahirait aux autres joueurs. L'annonce demande confirmation, un appui par mégarde coûterait 200 points.
  - Un succès « Chelem », et la mention sur la feuille de marque. Les bots savent l'annoncer, avec une main presque imperdable, et gardent alors l'Excuse pour la fin.
- **Misères, en variante** : avant sa première carte, une misère d'atout (ni atout, ni Excuse) ou de têtes (ni figure, ni bout) rapporte 10 points de chacun des autres joueurs, quel que soit le camp. Elles ne sont pas au règlement de la Fédération et les usages diffèrent d'une table à l'autre : il faut donc cocher « Avec les misères » avant de jouer seul ou d'ouvrir une table entre amis. Les parties en ligne ne les appliquent jamais, et les invités d'une table sont prévenus avant le lancement.

Corrigé
- **Bilan sur téléphone** : la boîte s'ouvre sur son titre, au lieu de défiler d'office jusqu'au bouton du bas.

---

<a name="v0.10.0"></a>
## 0.10.0 — 26 décembre 2026

**On peut revoir les plis d'une donne, et rejouer la donne qu'on vient de finir.**

Ajouté
- **Onglet « Plis » dans le bilan** (tarot et belote) : tous les plis de la donne, dans l'ordre, avec la carte de chacun et le vainqueur encadré. Au tarot, l'écart du preneur, ou le chien resté fermé, est retourné à la fin.
- **« Dernier pli » dans le menu**, pendant la donne. Le dernier seulement : à une vraie table, on ne retourne pas les plis déjà ramassés. Le serveur n'envoie d'ailleurs les autres qu'une fois la donne finie.
- **« Rejouer la donne »**, dans les trois jeux : les mêmes cartes, le même donneur, autant de fois qu'on veut. Le bilan compare les points de la première fois et ceux de cette fois. Le menu permet d'arrêter en route.
  - Une donne rejouée ne compte pas : ni à la marque, ni dans les statistiques, ni pour les succès. On connaît déjà les cartes.
  - Elle n'est proposée qu'à une personne seule face aux bots : à plusieurs, l'un l'imposerait aux autres. Les bots, eux, ne se souviennent de rien.

Corrigé
- **Page rechargée pendant le bilan** : le siège était repris, mais le bilan ne revenait pas, et avec lui le bouton « Donne suivante ». Il est maintenant renvoyé à qui revient.
- **Tarot** : le bilan écrivait « 60.5 points » ; il écrit « 60,5 points ».
- **8 Américain** : sur téléphone, un prénom long faisait déborder le bilan de quelques pixels.

---

<a name="v0.9.6"></a>
## 0.9.6 — 26 décembre 2026

**En mode jour, le bilan et toutes les boîtes de dialogue redeviennent faciles à lire.**

Corrigé
- **Boîtes de dialogue en mode jour** (bilan, menu, règles, feuille de marque, réactions) : elles prenaient le vert moyen du tapis avec le texte sombre et l'or foncé prévus pour un panneau crème. Le contraste tombait à 3,0 pour le texte, 1,7 pour les en-têtes et 3 à 3,6 pour les points, quand 4,5 est le minimum pour lire sans effort. Une boîte garde désormais la palette de nuit, vert sombre et texte craie, quel que soit le thème.
- **Points sur l'étiquette de chaque joueur et jeton du donneur**, en mode jour : l'or passe à une teinte plus foncée (contraste de 2,9 à plus de 6).
- **Bouton Menu sur ordinateur**, en mode jour : ses traits noirs sur fond noir ne se voyaient presque pas.
- **Belote** : le bandeau écrivait « Nous marquent 100 points d'annonces » ; il écrit « Nous : +100 d'annonces ».

Vérifié
- Le panneau d'annonces de la belote, aux quatre formats d'écran et dans les deux thèmes, jusqu'à deux annonces longues : il ne couvre ni le pli ni la main, et rien n'est coupé. Il n'a pas eu besoin de correction.
- Un test mesure ces contrastes à chaque pull request, pour qu'un changement de couleur ne les fasse pas retomber.

---

<a name="v0.9.5"></a>
## 0.9.5 — 14 décembre 2026

**La dernière copie vulnérable de `ws`, celle des outils d'essai, est remplacée : le contrôle OpenSSF Scorecard ne signale plus de faille.**

Corrigé
- **`engine.io-client` 6.6.7 → 6.6.9, donc `ws` 8.21.3 → 8.23.2** (GHSA-37g9-w4hg-h9qr, gravité haute). La 0.9.4 avait corrigé la copie de `ws` utilisée par le serveur, mais `socket.io-client`, la bibliothèque des tests, tirait par `engine.io-client` une `ws` figée en 8.21, que Scorecard continuait de signaler (alerte 35 du contrôle de code). La nouvelle `engine.io-client` accepte `ws ^8.23.0` : les deux copies de `ws` propres au serveur disparaissent aussi, il n'en reste qu'une, à jour.
- Seul le fichier de verrouillage change : `package.json` garde les mêmes plages, sans changement majeur de la bibliothèque d'essai. L'image publiée n'embarquait pas la copie vulnérable (`npm ci --omit=dev`) ; `npm audit`, dépendances de développement comprises, passe à zéro faille.

Documentation
- Bilan de sécurité : la ligne sur les alertes des dépendances de développement est retirée, ces alertes n'existent plus.

---

<a name="v0.9.4"></a>
## 0.9.4 — 3 décembre 2026

**Trois failles de déni de service dans la pile WebSocket (`ws`, `engine.io`, `socket.io-adapter`) sont corrigées.**

Corrigé
- **`ws` 8.21 → 8.23.1** (GHSA-37g9-w4hg-h9qr, gravité haute) : un client qui envoie beaucoup de pings sans lire les réponses pouvait faire grossir la mémoire du serveur, les « pong » automatiques s'accumulant sans limite.
- **`engine.io` 6.6.11 → 6.6.13** (GHSA-v775-f652-7rv6, gravité haute) : une erreur survenue pendant la mise à niveau d'une connexion en WebSocket n'était pas gérée, ce qui permettait de faire tomber la connexion de transport.
- **`socket.io-adapter` 2.5.8 → 2.5.9**, qui dépendait de la `ws` vulnérable.
- Seul le fichier de verrouillage change : `package.json` garde les mêmes plages. L'audit des dépendances de production (`npm audit`) passe à zéro faille ; il échouait sur toutes les pull requests, y compris celles de Dependabot (`@types/node`, groupe d'actions), dont les tests passaient.

Documentation
- Bilan de sécurité : les dépendances de développement (outils d'essai uniquement, absentes de l'image) gardent trois alertes que seul un changement majeur répare ; elles sont listées dans « ce qui reste à faire ».

---

<a name="v0.9.3"></a>
## 0.9.3 — 30 octobre 2026

**Une faille de dénial de service dans `body-parser` (dépendance d'Express) est corrigée, et l'API refuse les corps compressés.**

Corrigé
- **`body-parser` 2.3.0 → 2.4.0** (GHSA-27r3-jxmh-p828, gravité haute) : des octets laissés après un corps de requête compressé pouvaient occuper le serveur. L'audit des dépendances de production (`npm audit`) la signalait sur toutes les pull requests, ce qui bloquait les mises à jour de Dependabot (Node 26.12, groupe d'actions) alors que leurs tests passaient. Seul le fichier de verrouillage change : `package.json` garde les mêmes plages.
- **L'API refuse les corps compressés** (`inflate: false`, réponse 415) : aucun navigateur ne compresse ce qu'il envoie, et la décompression est la porte d'entrée de cette famille d'attaques. La faille aurait été sans objet ici ; la porte est fermée à la source plutôt que de dépendre de la prochaine version.

Documentation
- Bilan de sécurité : la limite de l'API et la conduite à tenir quand une faille publiée après coup fait rougir l'audit.
- Contrôles automatiques : ce que signifie un audit rouge sans changement de code.

---

<a name="v0.9.2"></a>
## 0.9.2 — 22 octobre 2026

**Le pool de bots ne compte plus le délai d'un calcul pendant le chargement de son fil.**

Corrigé
- **Fils de calcul des bots** : le délai d'une demande commençait à courir dès son envoi, donc
  pendant que le fil, tout neuf, chargeait les trois jeux. Sur une machine lente ou chargée,
  ce chargement pouvait dépasser le délai : la demande était abandonnée, le fil remplacé, et le
  bot jouait un coup de secours sans avoir réfléchi. Le fil annonce maintenant qu'il est prêt, et
  le délai ne court qu'à partir de là. Un fil qui ne devient jamais prêt (15 secondes) est
  remplacé, comme un fil qui tombe.
- **Tests** : deux tests du pool dépendaient de la vitesse de la machine (un calcul « d'au moins
  250 ms » alors que le MCTS s'arrête aussi à son plafond d'itérations ; un délai trop serré pour
  le démarrage d'un fil). Ils s'appuient maintenant sur des fils factices à durée fixe, et un
  test vérifie qu'un fil lent à charger n'est pas remplacé à tort. Douze exécutions en parallèle
  passent, là où trois sur douze échouaient auparavant.

---

<a name="v0.9.1"></a>
## 0.9.1 — 19 octobre 2026

**Trois petits points de la revue : en-têtes de Socket.io, dernier pli visible, annonces de belote de l'équipe qui ne marque pas.**

Corrigé
- **Dernier pli du tarot et de la belote** : à la dernière carte, le bilan s'ouvrait par-dessus
  la table et la dernière levée n'était jamais vue. Le dernier pli reste maintenant au centre
  le temps de le lire (1,6 s ; 0,6 s pour qui a demandé moins de mouvement), puis le bilan
  s'ouvre, à condition que la donne soit toujours finie.
- **En-têtes de sécurité de Socket.io** : le fichier client et l'interrogation longue sont
  servis par Socket.io avant Express, donc sans aucun en-tête de sécurité. Ils portent
  maintenant les mêmes que le reste du site (`nosniff`, CSP, `X-Frame-Options`, politiques
  d'origine, HSTS en HTTPS). Le contrôle externe du lundi vérifie `nosniff` sur ce point
  d'entrée : il échouera tant que le NAS n'a pas cette version.

Changé
- **Belote, annonces** : seule l'équipe qui marque ses annonces montre ses cartes, comme à une
  vraie table. L'autre équipe garde son jeu caché, pour les joueurs comme pour les bots : ses
  cartes n'étaient pas à connaître et ne sont plus communiquées. À égalité parfaite, la table
  lit toujours « Annonces égales : personne ne marque », sans carte. La règle affichée le dit.

Documentation
- Bilan de sécurité : les en-têtes de Socket.io passent de « reste à faire » à « en place ».
- Manifeste de sécurité, § 9 : une ligne pour vérifier ces en-têtes à la main.

---

<a name="v0.9.0"></a>
## 0.9.0 — 19 octobre 2026

**Les bots réfléchissent dans des fils de calcul à part : le site ne ralentit plus quand les tables se multiplient.**

Changé
- **Bots hors du fil principal** : jusqu'ici, chaque coup de bot occupait le serveur pendant
  tout son budget de réflexion (150 ms), et tout le reste attendait : les autres tables, les
  connexions, les pages. Le calcul se fait maintenant dans un petit nombre de `worker_thread`
  (un de moins que les cœurs de la machine, de un à quatre ; réglable par `BOT_WORKERS`,
  `0` pour revenir à l'ancien fonctionnement). La table reste seule maîtresse de la partie :
  elle envoie l'état au fil, reçoit un coup, et ne le joue que si rien n'a bougé entre-temps
  (table fermée, humain revenu à son siège, partie relancée).
- **Mesuré** (essai de charge, quatre cœurs, bots à 100 ms d'écart, 150 ms de réflexion) :
  avec 30 tables actives, une requête `/healthz` attendait **5,3 s** quand les bots calculaient
  dans le fil principal, **2 ms** avec un fil de calcul. Avec 10 tables : 1,1 s contre 2 ms.
- **Jamais de table bloquée** : un fil qui tombe est remplacé, un calcul qui dépasse son
  délai est abandonné, et une réponse absente ou illégale est remplacée par un coup de
  secours. Quand la file s'allonge, chaque bot réfléchit moins longtemps (jamais moins de
  30 ms) : il joue un peu moins bien plutôt que de faire attendre les joueurs.
- **Coût** : environ 30 Mo de mémoire et un fil système par fil de calcul, très en deçà des
  limites du conteneur (512 Mo, 128 processus).

Ajouté
- `BOT_WORKERS` dans la configuration (voir `docs/DEPLOIEMENT.md`).
- La décision d'un bot est maintenant une fonction du socle (`chooseBotMove`), la même dans
  le serveur et dans le fil de calcul. Conséquence pour un jeu : son état doit se copier tel
  quel (données simples, ni fonctions ni objets à méthodes) ; un test du serveur le vérifie pour chaque jeu enregistré.

Documentation
- Le plafond de tables conseillé sur le NAS passe de 10 à 30, par paliers : voir
  `docs/DEPLOIEMENT.md` § 3. La valeur n'a pas été mesurée sur le NAS lui-même.

---

<a name="v0.8.3"></a>
## 0.8.3 — 19 octobre 2026

**Le bilan de la donne tient dans l'écran d'un téléphone debout.**

Corrigé
- **Bilan du tarot sur téléphone** : le tableau (nom, rôle, points de la manche, total) était
  plus large que la boîte et se coupait sur la droite, au point de cacher les totaux. En écran
  étroit, la boîte est un peu plus large, les cellules sont resserrées, le rôle passe sous le
  nom et la colonne « Rôle » disparaît ; les points et le total restent sur une seule ligne.
  Sur les grands écrans, rien ne change.
- **Tarot, « 2 bout(s) »** : le texte du contrat dit maintenant « 1 bout » ou « 2 bouts ».

---

<a name="v0.8.2"></a>
## 0.8.2 — 18 octobre 2026

**Les questions de règles laissées ouvertes par la revue sont tranchées.**

Changé
- **Belote, annonces** : à points égaux, le carré bat la suite (un carré de 100 bat un cent),
  comme le veulent les règles officielles de la Fédération française de belote ; entre deux
  suites, la plus haute carte puis l'atout ; entre deux carrés, le plus haut. Avant, la
  hauteur d'un carré se comparait à celle d'une suite, deux échelles sans rapport : un carré
  de 10 perdait contre n'importe quel cent. La règle affichée le détaille désormais.
- **Belote, coupe** : rien ne change dans le jeu, la Fédération confirme qu'il faut couper
  plus petit (« pisser ») quand on ne peut pas surcouper un adversaire. La règle affichée le
  dit explicitement.
- **Tarot, poignée présentée** : les atouts annoncés (ceux du palier, les plus petits ;
  l'Excuse seulement s'il en manque un) sont montrés à toute la table pendant dix
  secondes, par-dessus le haut du centre ; un toucher les referme. Les bots en tiennent
  compte dans les mondes qu'ils imaginent.
- **Tarot à cinq** : avec les quatre Rois et les quatre Dames, le preneur appelle un Cavalier
  (règlement de la FFT), au lieu d'une de ses propres Dames.
- **8 Américain** : la pioche volontaire, déjà permise, est écrite dans les règles (« on peut
  aussi piocher par choix, même avec une carte jouable »).
- Tarot : le bouton « Annoncer une poignée » tient sur une ligne.

Déploiement
- **Plafond de tables ramené à dix sur le NAS** (`MAX_TABLES=10` dans le `.env`) : les bots
  réfléchissent sur le fil du serveur, et au-delà d'une dizaine de tables actives le DS218+
  ralentissait tout le site. La marche à suivre est dans le guide de déploiement, § 3.

---

<a name="v0.8.1"></a>
## 0.8.1 — 18 octobre 2026

**Une revue complète du code, confrontée aux règles affichées et aux exigences du projet.**

Trois relectures menées en parallèle (règles du tarot, règles de la belote, 8 Américain et
serveur), chacune appuyée sur des milliers de parties simulées comparées à une
implémentation indépendante, puis l'écran regardé dans les quatre formats avec les zones
réservées d'un iPhone simulées. Ce qui suit est ce qui ne tenait pas.

Corrigé — reprise après coupure
- **Après une coupure (réseau qui change, téléphone en veille), la page ne reprenait pas son
  siège** : Socket.io se reconnectait de lui-même, mais personne ne redemandait le siège ;
  la table restait figée et les coups partaient dans le vide. La page redemande désormais
  son siège à chaque connexion, et ne cesse plus de chercher à se reconnecter (elle
  abandonnait au cinquième essai).
- **Revenir avant que le serveur ait vu la coupure faisait perdre le siège** : le serveur ne
  constate la mort d'une connexion qu'au bout d'une minute environ, et refusait la reprise
  entre-temps ; la page, croyant la partie finie, oubliait sa clé. La clé fait foi
  maintenant ; l'ancienne connexion est prévenue (cas d'un second onglet) puis déliée.
- À plusieurs, quand l'un lançait la donne suivante, le bilan restait ouvert chez les
  autres, qui risquaient d'être remplacés pour inactivité en le lisant. Il se referme.

Corrigé — règles
- **Tarot à cinq : le demi-point était mal arrondi** dans une donne sur quatre environ. Il va
  au camp gagnant avant la multiplication : 40,5 pour 41, c'est chuter d'un point (−26 en
  Petite, −52 en Garde), et non −25 ou −51.
- **Tarot : l'Excuse jouée au dernier pli restait à son camp** quand un partenaire remportait
  le pli, contrairement à la règle affichée (« au dernier pli, elle est perdue »). Elle passe
  au camp adverse.
- **Tarot à cinq : on n'entame plus le premier pli dans la couleur du Roi appelé**, sauf avec
  ce Roi (règlement de la FFT). La règle affichée le dit désormais.
- **Égalité en tête en fin de partie : un seul vainqueur était compté** (le siège d'indice le
  plus bas), au tarot comme au 8 Américain. Tous les ex aequo comptent la partie gagnée, et
  le bilan les nomme.
- **Belote : en cas de capot du preneur, les annonces de la défense lui étaient données.**
  Seule l'équipe qui détient la plus forte annonce marque les siennes (règle 7), capot ou
  non. Le capot de la défense, lui, reste un « dedans » : 252 et toutes les annonces.
- Belote : « Belote » ou « Rebelote » dite avec la carte qui ferme le pli n'apparaissait
  jamais dans le bandeau ; elle s'annonce maintenant avec le pli.
- **Le niveau « Facile » jouait exactement comme « Normal »** au tarot et à la belote. Les
  bots y enchérissent et écartent avec bon sens, mais jouent une carte sur deux au hasard.
- Les mondes que les bots imaginent (`determinize`) respectent tout ce qui a été observé, et
  rien d'autre : renonces (une distribution main par main les violait alors qu'un monde
  valide existait), cartes montrées (retourne, annonces, belote, chien, atouts écartés),
  partenaire inconnu à cinq (le preneur seul se devinait). Sans effet sur le jeu actuel,
  où les bots suivent la stratégie du jeu, mais c'est un invariant du contrat.

Corrigé — écran
- **Tarot et 8 Américain : la main du joueur n'occupait que la colonne du milieu.** Elle prend
  toute la largeur : l'écart à vingt-quatre cartes tient enfin dans un téléphone en
  portrait, sans défiler.
- **Tarot, mode jour : « Le chien » et « Votre écart » étaient écrits en blanc sur crème.**
- **Des étiquettes de siège trop longues élargissaient la page**, qui défilait de côté (ou se
  dézoomait sur téléphone) : siège de droite à cinq, sièges de côté en paysage. Elles vont à
  la ligne entre deux informations ; à cinq, les deux sièges du haut se partagent la largeur.
- **Belote : les annonces en images poussaient la main hors de l'écran** pendant les premiers
  plis, sur téléphone et tablette couchée. Elles s'écrivent en toutes lettres (« 10♣ V♣ D♣ »)
  là où la hauteur manque, et se posent à côté du pli sur un téléphone couché.
- **Cibles tactiles sous 44 pixels** : les boutons Réactions et Phrases descendaient à 36 ou
  40 pixels en paysage, les enchères à 40, le retrait d'une passkey à 40. Tous à 44 au
  moins. Sur un téléphone couché, Réactions et Phrases passent dans les coins du bas, et la
  hauteur gagnée rend la page entière visible sans défiler.
- **Téléphone couché : l'encoche est sur le côté**, et le siège de gauche tombait dessous.
  La table et les pages respectent maintenant les zones réservées de gauche et de droite.

Corrigé — serveur et données
- **Les succès d'une manche (« Huit magique », « Capot »…) n'étaient enregistrés que s'ils
  arrivaient à la dernière manche** de la partie. Ils s'inscrivent à la fin de chaque manche.
- **Un profil effacé restait lisible dans les fichiers de la base** (journal, pages
  libérées). Les pages libérées sont remises à zéro et le journal est vidé après chaque
  effacement : « définitivement » veut dire effacé du disque.
- Une table laissée au bilan (onglet oublié) gardait sa place indéfiniment ; elle se ferme
  après quinze minutes sans relance, en prévenant le joueur.
- Une table privée expirée (trente minutes d'attente) laissait ses membres bloqués :
  « Lancer » ne répondait plus, aucune autre partie n'était possible. Ils sont prévenus et
  libérés.
- Le plafond de connexions par adresse se contournait en groupant les demandes dans une
  seule requête ; la place est maintenant prise au moment même du contrôle.
- Un pseudo fait de caractères invisibles (remplissages hangul) passait le filtre ; il
  retombe sur « Joueur ».
- En production sans `PUBLIC_ORIGIN`, les passkeys étaient acceptées en tirant le domaine des
  en-têtes de la requête, contrairement à ce que disaient le bilan et le guide. Elles sont
  refusées (503).

Vérifié
- Quatre formats × trois jeux × trois à quatre moments de la donne (enchères, écart à
  quatre et à cinq, jeu, annonces de belote), avec les zones réservées d'un iPhone simulées
  en portrait comme en paysage : la main du joueur est visible et la page ne défile ni en
  hauteur ni en largeur, partout.

Restent à trancher, signalés et non modifiés : la comparaison d'un carré et d'une suite à
la belote (la règle affichée ne dit rien de l'ordre des carrés), la sous-coupe obligatoire
(conforme au texte affiché « il faut couper »), la poignée du tarot, annoncée mais pas
montrée, et l'appel d'un Cavalier avec quatre Rois et quatre Dames. Côté serveur, les bots
calculent dans le fil principal : quelques dizaines de tables actives suffisent à occuper
un cœur (voir le bilan de sécurité, « Ce qui reste à faire »).

---

<a name="v0.8.0"></a>
## 0.8.0 — 18 octobre 2026

**Le jeu tient dans un écran couché.**

Corrigé
- **Sur une tablette en paysage, il fallait faire défiler la page pour voir ses propres
  cartes**, dans les trois jeux. Deux causes. D'abord une marge : le décalage sous le bandeau
  de statut était une marge haute, qui s'échappe par effondrement et pousse la page entière
  vers le bas — la page faisait quarante-six pixels de trop alors que tout tenait. C'est un
  remplissage désormais. Ensuite la hauteur : les cartes se mesuraient sur la largeur de
  l'écran, or un écran couché est large et bas. Elles se mesurent maintenant aussi en hauteur
  d'écran, les barres et les étiquettes se resserrent, les dos des adversaires rapetissent,
  et sur un téléphone tourné ils s'effacent — le nombre de cartes de chacun est écrit dans
  son étiquette.
- Le contrat ne s'empile plus sur trois lignes : ses morceaux sont séparés par des points
  médians et tiennent sur une ligne dès qu'il y a la place.
- Pendant les enchères, sur un écran très bas, le rappel du contrat au centre et le compteur
  de plis s'effacent : le bandeau de statut et les bulles disent déjà qui a dit quoi.

Changé
- **Belote : la retourne est posée à côté des boutons d'enchère**, là où se prend la
  décision, au lieu d'un panneau séparé plus haut. Plus court, et plus proche d'une vraie
  table.
- Le jeton du donneur se pose sur le coin de l'avatar : il reste visible quand la place
  manque pour écrire le nom.

Vérifié
- Quatre formats × trois jeux × trois moments de la donne, mesurés : la main du joueur est
  visible sans défiler partout, sauf le tarot en portrait pendant l'écart (vingt-quatre
  cartes en main), où la page défile encore un peu.

---

<a name="v0.7.1"></a>
## 0.7.1 — 18 octobre 2026

**Les consignes de travail entrent dans le dépôt.**

Ajouté
- `CLAUDE.md` : comment on travaille ici. Les règles de publication (tout au nom de Régis,
  aucune attribution d'assistant nulle part), le cycle branche → `npm run verify` → pull
  request → fusion automatique en squash, la montée de version et l'empreinte qui livre les
  correctifs, les trois invariants du contrat de jeu, les exigences d'interface (50 ans et
  plus, zones réservées, CSP stricte), la façon de vérifier l'affichage — y compris avec les
  zones réservées d'un iPhone simulées —, ce que le réseau du bac à sable interdit, et la
  liste des documents à tenir à jour dans la même pull request.
- Le README y renvoie.

---

<a name="v0.7.0"></a>
## 0.7.0 — 17 octobre 2026

**La table se lit comme une vraie table.**

Trois idées reprises d'un jeu de belote sur tablette, regardé pour ce qu'il fait de mieux.

Ajouté
- **Les annonces en bulle, au siège de celui qui a parlé** : « Passe », « Petite »,
  « Garde »… Elles restent le temps des enchères, au lieu de se lire dans une ligne de
  texte sous le nom. Le socle les tient (`seatAnnounce`), le tarot et la belote s'en
  servent ; une bulle de réaction et une annonce peuvent coexister, et sur les sièges du
  haut la bulle passe sous l'étiquette pour ne pas sortir de l'écran.
- **Le jeton du donneur** : une pastille « D » à côté du nom, à la place du mot « donne »
  noyé dans la ligne d'infos. Au tarot aussi, qui ne l'indiquait pas du tout.
- **Le bilan de belote en deux colonnes, Nous et Eux**, comme une feuille de marque :
  l'atout posé dans la colonne de celui qui a pris, les points des cartes, la belote, les
  annonces, le total, le verdict (réussie, dedans, capot, égalité) en pastille verte ou
  rouge dans la colonne du preneur, la marque de la donne, et le score cumulé en pastille.
  Les lignes vides (pas de belote, pas d'annonce) ne s'affichent pas.

Corrigé
- Les sièges de gauche et de droite coupaient ce qui dépassait : une bulle y était rognée.
  C'est la main qui est coupée maintenant, pas le siège.

Non repris de ce jeu : le bois verni, le gris clair sur blanc (illisible passé cinquante
ans), les onglets verticaux qui mangent le cinquième de l'écran, et les étiquettes pivotées
qu'on relit de travers.

---

<a name="v0.6.9"></a>
## 0.6.9 — 17 octobre 2026

**Le titre de l'accueil ne passe plus sous le drapeau, sur iPhone.**

Corrigé
- En application sur iPhone, les pages hors jeu commençaient 88 px sous le haut de l'écran,
  sans compter la hauteur réservée par l'appareil : le drapeau, lui, grandit d'autant, et
  recouvrait le titre (« Jeux de cartes » amputé de ses trois premières lettres). Le haut et
  le bas de toutes les pages, ainsi que le lobby de chaque jeu, tiennent maintenant compte
  des zones réservées.

Vérifié
- Les hauteurs ont été mesurées écran par écran **avec les zones réservées d'un iPhone
  simulées** (59 px en haut, 34 px en bas), et non plus seulement sur un navigateur de
  bureau : accueil (titre sous le drapeau), lobby, table (bandeau de statut à 59, bouton
  menu à 69, sous l'îlot dynamique), enchères du tarot deux par ligne.
- Un test refuse désormais une page qui déclarerait l'affichage sous la barre d'état sans
  demander les zones réservées — l'erreur à l'origine de la série.

---

<a name="v0.6.8"></a>
## 0.6.8 — 17 octobre 2026

**La documentation rattrape le code.**

Mis à jour
- **README** : la bêta annoncée dès l'entrée, la feuille de marque dans la salle commune,
  et une section « Monter une version » — `node scripts/version.mjs x.y.z`, à quoi sert
  l'empreinte `?v=`, ce que la fusion pose toute seule (étiquette, release, wiki).
- **Conception** : deux chapitres neufs. « Ce que le socle tient pour tous les jeux »
  (feuille de marque, vainqueurs par équipes, `botMove`, parcours unique) et « Mettre à
  jour un joueur qui n'a rien demandé » — le piège du cache d'application, les trois
  dispositions qui l'évitent, et la règle qui les gouverne : un correctif ne doit jamais
  dépendre du correctif précédent pour être livré.
- **Déploiement** : § 6.3 réécrit (ce que voient les joueurs après une mise à jour, et où
  lire la version qui tourne vraiment) ; nouveau § 8 « Référencement », la seule partie qui
  passe encore par un compte — Search Console et Bing, validation par enregistrement DNS,
  soumission du plan du site.
- **Contrôles de sécurité** : pourquoi la livraison d'un correctif est elle-même une
  exigence de sécurité.
- **Guide de contribution** : `viewport-fit=cover` et zones réservées sur toute page
  nouvelle, et regarder sa table à 393 px avant de la proposer.
- **Wiki** et **page Confidentialité** (le repère de version gardé par le navigateur) au
  même niveau.

---

<a name="v0.6.7"></a>
## 0.6.7 — 17 octobre 2026

**Les enchères tiennent dans l'écran d'un téléphone.**

Corrigé
- Sur un téléphone, le centre de la table n'avait qu'un tiers de la largeur : les six
  contrats du tarot s'empilaient un par ligne et débordaient sur les sièges et la main. Les
  sièges de côté se serrent (ils ne portent qu'un avatar, un score et un dos de cartes) et
  les boutons d'enchère tiennent deux par ligne ; tout est visible sans rien recouvrir. La
  belote (Je passe / Je prends, puis les trois couleurs) et le 8 Américain en profitent.
- Pour mémoire, le chevauchement vu sur une ancienne version — statut sur le contrat, main
  sur les boutons — venait de la grille à hauteur fixe d'avant la 0.6.2 ; l'empreinte de
  version (0.6.6) fait que ces écrans-là ne reviendront pas.

---

<a name="v0.6.6"></a>
## 0.6.6 — 17 octobre 2026

**Le menu reste atteignable sur téléphone, et une version neuve chasse l'ancienne pour de bon.**

Corrigé
- **Dix pages sur treize se glissaient sous la barre d'état de l'iPhone** : elles déclaraient
  l'affichage sous la barre (`black-translucent`) sans demander les zones réservées
  (`viewport-fit=cover`), et `env(safe-area-inset-*)` y valait zéro. Les trois pages de jeu
  l'avaient ; l'accueil, le profil, les règles, non.
- **Le menu de table sur téléphone** : le bouton est plus grand, bien sous l'îlot dynamique,
  et un second bouton « Menu » attend sous la main, à portée de pouce — une main de tarot
  peut dépasser l'écran, aucun des deux ne doit être le seul chemin. Le bouton de thème
  s'efface du jeu sur petit écran ; le mode jour / nuit se règle depuis le menu.
- **La mise à jour atteint enfin les navigateurs restés en arrière.** Les correctifs
  précédents vivaient dans les nouveaux scripts : un navigateur servi par les anciens ne les
  exécutait jamais. Les pages, elles, sont toujours relues sur le réseau : elles demandent
  désormais leurs scripts et leurs styles avec l'empreinte de la version (`?v=x.y.z`). Une
  URL neuve ne peut pas être servie depuis un ancien cache — la nouvelle version arrive donc
  au premier chargement de page, quelle que soit la génération de l'agent de service.
  `node scripts/version.mjs x.y.z` pose le tout, et un test refuse une page qui l'oublierait.

---

<a name="v0.6.5"></a>
## 0.6.5 — 17 octobre 2026

**Tarot : relecture des règles face au règlement officiel.**

Vérifié, et déjà conforme : Garde sans et Garde contre ne montrent pas le chien et ne
donnent lieu à aucun écart ; le chien compte pour le preneur (sans) ou pour la défense
(contre). Un écran « Garde sans » avec le chien ouvert n'était pas le serveur mais un onglet
resté sur les anciens scripts, où le troisième contrat s'appelait encore Garde sans ; la
0.6.4 recharge ces onglets d'eux-mêmes. Un test joue désormais les deux contrats de bout en
bout et vérifie à qui vont les points du chien.

Ajouté
- **Petit sec** : une main dont le seul atout est le Petit, sans l'Excuse, annule la donne ;
  on redonne, le donneur tourne, et la table le dit.
- **Atouts écartés montrés** : quand le preneur, faute d'autre carte, écarte de l'atout, ces
  atouts sont visibles de tous pendant la donne, comme à la table.
- Les règles affichées disent tout cela.

Non retenu, en connaissance de cause : le chelem (annoncé ou non) et les misères, rares et
sources de litiges ; la donne par paquets de trois, sans effet sur le jeu.

---

<a name="v0.6.4"></a>
## 0.6.4 — 16 octobre 2026

**Un client périmé se reconnaît lui-même.**

Corrigé
- La carte d'entame invisible a été revue une fois encore, sur un onglet qui tournait avec
  les scripts d'avant la mise à jour. La 0.6.1 appliquait bien la nouvelle version, mais
  seulement depuis les nouveaux scripts : un onglet encore sur les anciens n'en savait rien.
  Désormais, à l'ouverture, la page demande sa version à l'agent qui la sert et au serveur
  la sienne ; si elles diffèrent, ou si l'agent est trop vieux pour répondre, la page se
  recharge (une fois par version et par onglet), ou prévient la salle si une table est en
  cours. Et par précaution, la minuterie qui efface le dernier pli est annulée dès qu'une
  carte est posée : même périmée, elle ne peut plus rien cacher.

---

<a name="v0.6.3"></a>
## 0.6.3 — 16 octobre 2026

**Version d'essai assumée, et le site lisible par les moteurs de recherche.**

Ajouté
- **Pastille « bêta »** à côté du titre de l'accueil, de chaque jeu et de la version dans
  « À propos », avec une phrase qui dit ce que cela veut dire : tout fonctionne, tout peut
  encore bouger, et où écrire.
- **Référencement** : titres et descriptions réécrits page par page (mots que les gens
  tapent : « belote en ligne gratuite », « tarot à 5 joueurs », « règles du tarot »), lien
  canonique partout, balises Open Graph pour un aperçu propre quand le lien est partagé,
  `robots.txt` (profil, hors-ligne, API exclus) et `sitemap.xml` des dix pages publiques.
  Le profil et la page hors-ligne sont marqués `noindex`. Aucun script, aucun service
  tiers : rien ne change pour la vie privée.

---

<a name="v0.6.2"></a>
## 0.6.2 — 16 octobre 2026

**iPhone en mode application : le menu redevient accessible, rien ne couvre la main.**

Corrigé
- Installé sur l'écran d'accueil d'un iPhone, le site occupe tout l'écran, barre d'état
  comprise : le bandeau de statut et les boutons menu et thème passaient sous l'heure et la
  batterie, le menu devenait inaccessible. Tout ce qui est fixé en haut (drapeau, statut,
  boutons) et en bas respecte maintenant les zones réservées de l'appareil
  (`env(safe-area-inset-*)`).
- La barre « Réactions / Phrases » flottait au-dessus de la main au 8 Américain et la
  cachait sur un petit écran : elle est dans le flux, sous les cartes, dans les trois jeux.
  La grille de table ne s'écrase plus : elle peut dépasser l'écran et la page défiler.
- Le bandeau de statut laisse la place aux deux boutons de droite au lieu de passer dessous.

---

<a name="v0.6.1"></a>
## 0.6.1 — 16 octobre 2026

**Une nouvelle version s'applique toute seule, au premier moment calme.**

Corrigé
- Après la mise à jour du serveur, une page déjà ouverte gardait ses anciens scripts (le
  cache les sert d'abord, et les rafraîchit en fond pour la fois suivante). Un vieux client
  face à un serveur neuf affichait des étiquettes fausses : au tarot, la Pousse apparaissait
  « Garde » et la Garde « Garde sans », alors que les points, eux, étaient justes. Désormais
  la nouvelle version prend la main dès qu'elle est prête ; hors table la page se recharge
  aussitôt, à table un message prévient et la page se recharge à la manche suivante ou au
  retour au lobby — la reprise rend le siège. La vérification de mise à jour se fait aussi à
  chaque retour sur la page.

---

<a name="v0.6.0"></a>
## 0.6.0 — 16 octobre 2026

**La Pousse au tarot, la feuille de marque pour tous les jeux, et une carte qui se cachait.**

Ajouté
- **Étiquettes et releases automatiques** : à chaque fusion sur `main`, si la version de
  `package.json` est nouvelle, `etiquette.yml` pose `vX.Y.Z` sur le commit de fusion et
  publie une release GitHub dont le texte est l'entrée du journal. L'image Docker portant
  ce numéro est publiée par `release.yml` depuis `main`.
- **Tarot : le contrat Pousse**, entre la Petite et la Garde. Il se joue comme la Petite
  (chien montré, écart, multiplicateur ×1) mais la donne vaut **45 points de base au lieu
  de 25** : vingt points de plus, gagnés ou perdus. Les enchères, l'écart, le décompte, le
  bot, les textes des règles et les succès (« Garde sans filet » et « Défense de fer »
  gardent leur sens : Garde sans et au-delà, Garde et au-delà) sont cohérents ; un test
  joue la même donne en Petite et en Pousse et vérifie l'écart de vingt points.
- **La feuille de marque**, dans le menu de table de tous les jeux (« Marque ») : une ligne
  par manche finie avec le mot du jeu (contrat et preneur au tarot, atout et preneur à la
  belote), les points de chacun, et les totaux. Le socle la tient lui-même à partir du
  bilan de chaque manche (`RoundSummary.label`, `SeatView.rounds`) : un nouveau jeu l'a sans
  rien écrire.

Corrigé
- **Tarot et belote : la carte d'entame restait invisible** quand on devait jouer juste
  après un pli. Le dernier pli est montré une seconde et demie puis effacé par une minuterie ;
  celle-ci redessinait le centre à partir de la vue qu'elle avait capturée, déjà périmée, et
  gommait la carte posée entre-temps. Elle relit maintenant la vue du moment.

---

<a name="v0.5.1"></a>
## 0.5.1 — 16 octobre 2026

**Le lien de version pointe sur le journal ; Cloudflare pas à pas dans le manifeste.**

Ajouté
- Manifeste § 8 « Cloudflare : créer un sous-domaine sûr, pas à pas » : le tunnel dédié,
  la route vers le nom du service (jamais une adresse), le proxy obligatoire, les trois
  options qui casseraient la CSP, la protection applicative, le cache, le nom lui-même
  (DNSSEC, CAA, courrier verrouillé), le verrou d'essai, et ce qu'on ne fait jamais. Sans
  aucune valeur secrète : les menus et les points à vérifier seulement.
- Manifeste § 9 « Tester la sécurité du site en ligne » : Observatory (A+, et on y reste),
  securityheaders, SSL Labs, Blacklight, DNSViz, MXToolbox, Lighthouse, `curl`, le flot
  sur `/socket.io/`, et le contrôle externe maison. Résultats à la mise en ligne consignés
  dans le bilan : Observatory A+, Blacklight 0 traceur / 0 cookie tiers.
- README : la configuration renvoie à ces deux chapitres.

Changé
- « À propos » renvoie vers l'entrée de la version dans ce journal, sous une ancre stable
  (`#vX.Y.Z`), plutôt que vers une étiquette du dépôt : l'étiquette n'est pas toujours posée,
  le journal est toujours là. Les titres de toutes les versions portent l'ancre.

---

<a name="v0.5.0"></a>
## 0.5.0 — 16 octobre 2026

**La belote, et la version affichée dans « À propos ».**

Ajouté
- **La belote** (`packages/games/belote`) : la belote classique à quatre, par équipes, la
  retourne et ses deux tours d'enchères, l'atout (Valet 20, 9 14), l'obligation de fournir,
  de couper et de surcouper sauf partenaire maître, belote-rebelote annoncée d'office, les
  annonces (tierce, cinquante, cent, carrés) déclarées d'office et montrées après le
  premier pli, le dix de der, « dedans », l'égalité mise en réserve pour la donne suivante,
  le capot à 252, la partie en 1000 points. Solo, en ligne et entre amis, règles dans la
  page des règles, douze phrases, six succès. Le bot est une heuristique propre au jeu
  (`botMove`) ; la défausse libre et les renonces observées nourrissent le monde que tire
  `determinize` pour la recherche Monte-Carlo si on l'emploie.
- **Les jeux par équipes** : le contrat gagne `matchWinners` (facultatif). Les deux
  partenaires comptent la partie comme gagnée, dans les statistiques comme dans les succès ;
  l'écran de fin nomme les deux. Rien ne change pour les jeux à un vainqueur.
- **La version dans « À propos »** : la page lit `/api/version` et affiche la version en
  cours (et la révision), avec un lien vers l'entrée de cette version dans ce journal, sur
  le dépôt. Chaque titre de version porte pour cela une ancre stable (`#vX.Y.Z`).
- Raccourci « Jouer à la belote » dans l'application installée.

À savoir
- Il n'existe pas de dépôt d'origine pour la belote, contrairement au 8 Américain et au
  tarot : les règles retenues sont celles de la belote classique française ; les points
  discutés d'une table à l'autre (annonces d'office, égalité en réserve, partie en 1000)
  sont écrits noir sur blanc dans la page des règles.

---

<a name="v0.4.2"></a>
## 0.4.2 — 16 octobre 2026

**Sauvegarde et mise à jour du NAS, en tâches planifiées.**

Corrigé
- **La méthode de sauvegarde du guide de déploiement était fausse.** Elle copiait le
  fichier de la base à chaud. Or la base tourne en mode WAL : les écritures récentes vivent
  dans un journal à côté jusqu'au prochain point de contrôle. Reproduit à l'essai avec une
  application en marche : la copie obtenue était **vide**, les trois cents profils étant
  encore tous dans le journal. La seconde option du guide, sauvegarder le dossier du volume
  avec Hyper Backup, avait le même défaut, et sa rotation par défaut aurait conservé des
  profils effacés bien au-delà des sept jours promis.

Ajouté
- `deploiement/synology/jeuxdecartes-sauvegarde.sh` : SQLite produit lui-même une copie
  cohérente (`VACUUM INTO`), jeu en marche ; son intégrité est vérifiée avant qu'on la
  garde ; sept copies tournantes sur le NAS, et la dernière isolée pour la clé USB. Rien ne
  traîne en cas d'échec. Éprouvé contre une base vivante dont tout le contenu était encore
  dans le journal : trois cents profils sur trois cents.
- `deploiement/synology/jeuxdecartes-maj.sh` : la mise à jour sans un clic, qui refuse de
  partir sans `PUBLIC_ORIGIN` (sinon les passkeys seraient refusées sans bruit), attend que
  le jeu soit sain **et** que le tunnel se soit reconnecté, et ne touche jamais Altiplume —
  ni ses conteneurs, ni l'image `cloudflared` que les deux tunnels partagent.
- Guide de déploiement : tâches planifiées pas à pas, copie chiffrée sur clé USB par Hyper
  Backup (tâche distincte de celle d'Altiplume, sept versions, chiffrement côté client, clé
  de chiffrement rangée hors du NAS), restauration, et la limite d'une clé branchée en
  permanence.
- Registre des traitements : les sauvegardes y sont décrites.

À savoir
- DSM refuse d'enregistrer une tâche dont le script est collé en entier (« La connexion a
  échoué ») : la tâche ne contient qu'une ligne, qui appelle le fichier.

---

<a name="v0.4.1"></a>
## 0.4.1 — 16 octobre 2026

**Pages : une page de règles dédiée, soutien, mentions légales.**

Ajouté
- **Page « Les règles »** (`/regles/`) : toutes les règles rassemblées, une ancre par jeu
  (`/regles/#tarot`), un sommaire et un bouton pour jouer. Elle est construite depuis le
  dictionnaire, comme la boîte « Règles du jeu » d'une table : une règle corrigée l'est
  partout, et un jeu ajouté y apparaît sans que personne n'y pense.
- Lien « Les règles » dans le pied de toutes les pages.

Changé
- **À propos** ne récite plus les règles du 8 Américain : il renvoie à la page dédiée,
  jeu par jeu. La page redevient ce qu'elle doit être — comment le site fonctionne, et
  comment ajouter un jeu.
- **Soutenir** : le don passe par Buy Me a Coffee (« offrir une bière »). Il reste sans
  contrepartie : rien à débloquer, aucun avantage, aucun effet sur le profil. Rien n'est
  chargé depuis le service de don avant le clic, et le site ne sait pas qui a donné.
- **Mentions légales** : la nature **non professionnelle** de la publication est énoncée
  explicitement (pas de vente, pas de publicité, pas de recette, dons sans contrepartie),
  avec le régime d'adresse qui en découle. Retrait d'une phrase héritée d'un autre projet,
  hors périmètre.
- Les deux derniers champs « à compléter » signalés à chaque construction sont résolus.

Corrigé
- Un lien s'était glissé au milieu d'une phrase de la page Soutenir, et le pied de la page
  hors ligne avait été oublié, lors de l'ajout automatique des liens d'installation.

---

<a name="v0.4.0"></a>
## 0.4.0 — 16 octobre 2026

**Le tarot, et un parcours unique pour tous les jeux.**

Ajouté
- **Tarot français à 4 et 5 joueurs**, règles du jeu d'origine (regis57/tarot-francais-enligne)
  reprises point par point : enchères en un tour (Petite, Garde, Garde sans, Garde contre),
  tout le monde passe → nouvelle donne ; appel au Roi à cinq, partenaire caché jusqu'à ce
  que la carte tombe ; chien montré puis écart (ni Roi ni bout, atout en dernier recours),
  fait carte par carte ; fournir, couper, surcouper ; Excuse qui ne gagne jamais et reste à
  son camp ; objectifs 56 / 51 / 41 / 36 ; Petit au bout ; poignées 10 / 13 / 15 (8 / 10 / 13
  à cinq) ; répartition ×3 à quatre, ×2 + partenaire ×1 (ou ×4 seul) à cinq ; cinq donnes.
- Le bot du jeu d'origine, porté tel quel pour toutes les décisions (enchère, appel, écart,
  poignée, carte), branché par un nouveau crochet du contrat, `botMove` ; le MCTS générique
  reste la voie par défaut des autres jeux.
- Six succès propres au tarot et douze phrases de table.
- **Salle commune** (`salle.ts`) : le lobby, les modes, la file, la table privée, le niveau
  des bots, le choix du nombre de joueurs, le menu, les réactions, la fin de manche et la
  reprise sont désormais un seul code pour tous les jeux. Le 8 Américain l'utilise aussi.
- « Règles du jeu » depuis le lobby et depuis le menu, pour chaque jeu, en français clair.
- Lien « Tous les jeux » en tête de chaque lobby ; les mots changent avec le jeu (« donne
  suivante » au tarot, « manche suivante » au 8).

Changé
- Le bilan de fin de manche est commun (titre, boutons) et chaque jeu y pose son tableau :
  au tarot, contrat, points contre objectif, bouts, Petit au bout, poignées, valeur, rôle
  et points de chacun, et l'historique de la partie donne par donne.
- Accueil : le tarot passe de « bientôt » à jouable ; la belote reste annoncée.

Vérifié
- 17 tests pour le tarot : 78 cartes et 91 points, donne à 4 et à 5, enchères et redonne,
  chien fermé, écart (y compris le cas où l'atout devient permis), fournir / couper /
  surcouper / monter / Excuse, résolution des plis et retour de l'Excuse, décompte sur des
  cas construits (objectifs, Petit au bout dans les deux sens, poignée non multipliée,
  répartition à 4 et à 5), appel au Roi et Dame avec quatre Rois, poignée annonçable une
  fois, vue sans fuite et clés de coups réversibles, déterminisation respectant les
  renonces, quatre parties complètes à somme nulle, bot qui décide avec la vue seule, et
  trois tests de table (humain et bots, cinq joueurs, refus et reprise). 75 tests en tout.
- Parcours joué dans un navigateur réel à quatre et à cinq, de l'accueil au bilan.

### Mise en ligne — 16 octobre 2026

C'est la version mise en service, sur le NAS, derrière son tunnel dédié. Ce qui a été
fait ce jour-là, en plus du déploiement lui-même :

- **DNSSEC activé** sur le domaine : les réponses DNS sont désormais signées.
- **Émission de certificats restreinte** par des enregistrements CAA, pour les noms exacts
  comme pour le joker : seules les autorités employées par l'intermédiaire réseau peuvent
  délivrer un certificat du domaine.
- **Le sous-domaine déclare n'envoyer ni ne recevoir de courrier** (politique d'envoi,
  absence de serveur de réception, politique de rejet) : on ne peut pas écrire en son nom.
- **Limitation de débit au bord du réseau** sur le chemin temps réel, et **contournement
  du cache** pour tout ce qui est vivant : un flot est arrêté avant d'atteindre la maison.
- **Audit des exemptions** : des règles héritées d'une ancienne configuration dispensaient
  certaines adresses d'une partie des contrôles, sur l'ensemble du compte. Supprimées.
- **Vérification des options d'injection** : aucune option de l'intermédiaire n'ajoute de
  JavaScript aux pages — elles contrediraient la CSP du site.
- Installation de l'application vérifiée sur ordinateur depuis le domaine public.

Les valeurs exactes de cette configuration ne figurent pas dans ce dépôt : elles vivent
chez l'hébergeur et chez l'intermédiaire réseau. La marche à suivre, elle, est publique
dans [DEPLOIEMENT.md](DEPLOIEMENT.md).

---

<a name="v0.3.1"></a>
## 0.3.1 — 16 octobre 2026

**Correction : les valeurs des cartes se lisent toujours à l'endroit.**

Corrigé
- Une carte portait deux index, dont celui du bas pivoté à 180°, comme sur une vraie
  carte tenue en éventail. Sur un écran, la carte ne tourne jamais : **un 6 pivoté se
  lisait « 9 »**. L'index retourné remontait de surcroît à côté de celui du haut, faute
  de placement de grille explicite, et dépassait sous la carte voisine dans la main —
  d'où un mélange d'indices à l'endroit et à l'envers, signalé depuis une tablette.
- Une carte porte désormais **un index unique, en haut à gauche, toujours à l'endroit**,
  agrandi, placé explicitement : c'est la seule zone qu'aucune carte voisine ne recouvre
  dans une main en éventail. Captures d'écran du manifeste refaites en conséquence.

---

<a name="v0.3.0"></a>
## 0.3.0 — 16 octobre 2026

**Application installable, sur ordinateur comme sur téléphone.**

Ajouté
- Le site s'installe comme une application : icône sur le bureau, le menu Démarrer,
  le Dock ou l'écran d'accueil, et ouverture dans sa propre fenêtre, sans barre
  d'adresse. Manifeste complet (icônes 192, 512 et *maskable*, raccourcis vers le jeu
  et le profil, captures d'écran pour la fenêtre d'installation).
- Page « Installer l'application » : marche à suivre pas à pas pour chaque navigateur,
  celui de la personne affiché en premier, les autres dépliables. Bouton d'installation
  en un clic là où le navigateur le permet (Chrome, Edge, Opera, Samsung, Firefox Android).
- **iPhone et iPad** : Apple interdit l'installation automatique, le geste doit venir de
  la personne. Les cinq étapes Safari (bouton Partager, « Sur l'écran d'accueil »,
  « Ajouter ») sont détaillées, avec la raison dite franchement.
- Agent de service : démarrage rapide, accueil affiché même sur réseau capricieux, et
  page « Pas de connexion » honnête — une partie se joue sur le serveur, on ne fait pas
  semblant de jouer hors ligne.
- Bandeau d'installation discret sur l'accueil, écartable d'un clic, affiché uniquement
  quand le navigateur sait vraiment installer.

Sécurité et vie privée
- L'agent de service ne met en cache **que** les fichiers publics du site. Jamais `/api/`,
  jamais `/socket.io/`, jamais une page de profil, jamais une partie.
- CSP complétée par `worker-src 'self'` ; `/sw.js` servi sans cache et avec
  `Service-Worker-Allowed: /`, pour qu'une version corrigée s'applique tout de suite.
- Aucune autorisation d'appareil demandée, aucune donnée supplémentaire collectée.
- Deux tests d'intégration : manifeste complet et conforme, ressources citées réellement
  présentes, en-têtes de l'agent de service, version alignée sur `package.json`.

---

<a name="v0.2.0"></a>
## 0.2.0 — 16 octobre 2026

**Passkeys, mode jour / nuit, lisibilité, documentation.**

Ajouté
- Passkeys (WebAuthn) sans dépendance : ajout, liste, retrait depuis le profil ;
  connexion par passkey sans code de récupération ; sessions révocables (« Déconnecter
  les autres appareils »), purgées après 180 jours sans usage. Avertissement affiché :
  une passkey est liée à une famille d'appareils, le code de récupération reste la clé
  de secours.
- Mode jour / nuit : bouton en haut à droite, préférence du système respectée, choix
  mémorisé dans le navigateur.
- Manifeste de sécurité, bilan des dispositions de sécurité et de durcissement, ce
  journal, wiki synchronisé, guide de déploiement réécrit avec les menus Cloudflare
  d'octobre 2026 et le pas-à-pas Synology.

Changé
- Texte de base agrandi (1,15 rem), boutons de 48 px minimum, cartes plus grandes sur
  tous les écrans, contrastes renforcés : le public a souvent plus de cinquante ans.
- Export JSON du profil : inclut les passkeys (nom, dates ; jamais la clé) et le nombre
  de sessions.
- Pages « Vos données », « Confidentialité » et registre des traitements : traitement
  « 1 bis. Passkeys et sessions ».

Sécurité
- Vérification WebAuthn : origine et domaine attendus (`PUBLIC_ORIGIN`), défi à usage
  unique de cinq minutes, compteur de signatures (détection de clone), algorithmes
  ES256 et RS256 seulement, attestation non demandée (`none`), 30 tentatives par heure
  et par adresse. Sept tests dont un authentificateur simulé.
- Node 26 (LTS) en production et en CI : image `node:26.10-alpine` épinglée par
  empreinte, `.nvmrc`, `@types/node` 26 ; mises à jour d'actions (Dependabot).
- Scorecard : image de base épinglée par empreinte dans le
  `Dockerfile` ; workflow du wiki sans permission au niveau global (`contents: write`
  sur le seul job). Alertes restantes rejetées avec commentaire : revue de code et
  protection de branche (dépôt à un seul mainteneur, protégé par ruleset), ancienneté
  (projet neuf), fuzzing et badge OpenSSF (non prévus), deux faux positifs CodeQL sur la
  limitation des routes passkeys.

---

<a name="v0.1.0"></a>
## 0.1.0 — 15 octobre 2026

**Version initiale : le socle, le 8 Américain, la chaîne de fabrication.**

Ajouté
- Socle commun : contrat `GameDefinition` avec vue par siège obligatoire, tables,
  matchmaking, tables privées à code, reprise après coupure, bot générique SO-ISMCTS,
  profils sans mot de passe ni email, briques de sécurité.
- Jeu 8 Américain complet, avec quatre succès propres et douze phrases de table.
- Serveur Express + Socket.io, un espace de noms par jeu ; SQLite intégré à Node.
- Client TypeScript sans dépendance : tapis vert, drapeau arrondi, douze avatars,
  réactions toutes faites, pages Vos données, Confidentialité, Mentions légales,
  Soutenir, À propos.
- Pipeline : CI (typage, construction, tests, audit, hygiène), gitleaks, CodeQL (code et
  workflows), Opengrep, zizmor, revue des dépendances, image GHCR avec Trivy, SBOM et
  attestation, ZAP passif, contrôle externe hebdomadaire, Scorecard, Dependabot.
- Dépôt protégé : PR obligatoire, squash seulement, contrôles requis, pas de force-push.

Sécurité
- Revue initiale : tables zombies fermées, bots en pause sans humain, espace de noms par
  défaut refusé, socket AFK libéré, création de profils limitée (10 par heure et par IP),
  plafond de tables respecté par les tables privées, images Docker épinglées.
