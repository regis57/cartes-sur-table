# Sécurité : ce qui est vérifié, par qui, à quelle fréquence

| Contrôle | Où | Quand | Verdict |
|---|---|---|---|
| Typage strict, tests (unitaires, intégration, simulation de parties), construction | `npm run verify`, CI | chaque commit, chaque PR | bloquant |
| Attaques connues rejouées contre le vrai serveur : adresses falsifiées, connexion depuis un autre site, requête glissée dans une autre, en-têtes et corps piégés | `attaques.test.ts`, dans `npm run verify` | chaque commit, chaque PR | bloquant |
| Audit des dépendances de production | `npm audit`, CI | chaque PR | bloquant au niveau « élevé » ; une faille publiée après la dernière fusion fait rougir **toutes** les PR, même sans changement de code : on la corrige par `npm audit fix` dans une PR à part (la 0.9.3 en est un exemple), après quoi on met à jour les autres |
| Revue des dépendances (vulnérabilités, licences) | `dependency-review` | chaque PR | bloquant |
| Hygiène du dépôt : secrets, adresses personnelles, inline, tiers, identités de commit | `scripts/hygiene.mjs`, hooks, CI | chaque commit, push, PR | bloquant |
| Secrets dans l'historique | gitleaks | chaque PR, chaque lundi | bloquant |
| Analyse statique | CodeQL (security-extended, code et workflows), Opengrep | chaque PR, chaque lundi | bloquant (ERROR) |
| Audit des workflows | zizmor | chaque PR | bloquant |
| Posture du dépôt | OpenSSF Scorecard | chaque mardi | publié |
| Image : construction, démarrage, absence de gestionnaire de paquets, Trivy | `release.yml` | chaque PR, chaque fusion | bloquant (critique corrigée) |
| Provenance et SBOM de l'image | `release.yml`, attestation GitHub | chaque fusion | vérifiable par `gh attestation verify` |
| OWASP ZAP passif sur l'image | `zap.yml` | chaque PR, chaque lundi | bloquant (moyen ou haut) |
| Contrôle externe du site en ligne (Observatory, DNS, en-têtes, cookies, redirection, version, Socket.io et ses en-têtes) | `securite.yml` → `scripts/securite-check.mjs` | chaque lundi, à la demande | bloquant |
| Trivy sur l'image publiée | `securite.yml` | chaque lundi | bloquant |
| ZAP passif sur le site en ligne | `securite.yml` | chaque lundi | bloquant, sauf « non mesuré » (voir plus bas) |
| Description des pull requests : la signature qu'un outil y colle est retirée. Le script vient toujours de `main`, et ne modifie que le texte | `description-pr.yml` → `scripts/pr-description.mjs` | chaque PR ouverte ou modifiée, à la demande | corrigé |
| Mises à jour | Dependabot (npm, Actions, Docker) | chaque semaine | PR à fusionner |
| Wiki (journal, manifeste) | `wiki.yml` | chaque fusion sur `main` | publié |
| Étiquette `vX.Y.Z` et release GitHub (texte : l'entrée du journal) | `etiquette.yml` | chaque fusion sur `main`, si la version est nouvelle | publié |

Les binaires de scan (Trivy, Opengrep, ZAP) sont pris dans leurs releases officielles,
version et empreinte SHA-256 fixées dans les workflows, jamais par une action tierce.
Les actions GitHub sont épinglées par SHA.

### Quand Cloudflare répond à la place du site

Certains jours, *Bot fight mode* présente son défi (403) aux machines de GitHub. ZAP et le
contrôle externe liraient alors la page de Cloudflare et non la nôtre. L'atelier du lundi
reconnaît ce défi à l'en-tête `cf-mitigated: challenge` et note ces points « non mesuré »,
avec un avertissement, sans échouer. Un 403 sans cet en-tête reste un échec.

Le défi reste actif : il protège le site, et l'offre gratuite ne permet pas d'en dispenser
une machine précise par une règle. L'image, elle, est visitée par ZAP à chaque PR qui touche
au site et chaque lundi, sans passer par Cloudflare. Si « non mesuré » revient plusieurs
semaines de suite, lancer `node scripts/securite-check.mjs` depuis un ordinateur de la maison.

## Réglages Cloudflare attendus

Marche à suivre et points à vérifier dans le [manifeste](MANIFESTE-SECURITE.md) § 8,
valeurs des règles dans [DEPLOIEMENT.md](DEPLOIEMENT.md) § 2 ; tests externes (Observatory,
Blacklight, SSL Labs, DNSViz…) dans le manifeste § 9. Le contrôle externe
vérifie ceux qui se voient de l'extérieur : HTTPS forcé, en-têtes intacts (pas de Rocket
Loader ni de beacon), aucun cookie, SPF `-all`, MX nul, DMARC `reject`.

## Ce que le serveur ne peut pas faire

Envoyer un email, écrire ailleurs que dans `/data`, charger une ressource tierce,
exécuter un script d'installation de dépendance, être joint directement depuis Internet.

## Mise à jour des navigateurs déjà ouverts

Un correctif n'est utile que s'il arrive. Les pages passent toujours par le réseau et
demandent leurs scripts et leurs styles avec l'empreinte de la version (`?v=x.y.z`), que
`node scripts/version.mjs` pose partout et qu'un test vérifie : un navigateur servi par
d'anciens fichiers reçoit la nouvelle version au premier chargement, sans dépendre du code
qu'il exécute déjà. C'est la même exigence que pour une correction de sécurité côté
serveur : pas de délai qui dépende du poste du joueur.
