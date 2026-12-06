# Anforderungen

Was die Bingo-App können muss. Geklärt mit Sebastian am 03.12.2026 (Protokoll: `docs/entscheidungen.md`, 03.12.2026). Änderungen nur mit Sebastians Zustimmung und einem Eintrag in `docs/entscheidungen.md`.

**Lesehinweise:** Jede Anforderung hat eine ID (z. B. `BRT-01`), die nie still neu gedeutet wird. Prioritäten:
- **Muss:** fertig bis 19.02.2027 (zwei Wochen vor dem Skiurlaub am 05.03.2027).
- **Soll:** bis 19.02.2027, wenn Zeit bleibt.
- **Später:** nach dem Urlaub oder bei Zeit; als Issue mit Label `vorgemerkt`.

Einzelheiten (Wortlaut, Grenzfälle) klärt `grill-me` je Issue; sie stehen dann im Issue, nicht hier.

## Anmeldung (ANM)

| ID | Anforderung | Priorität |
|---|---|---|
| ANM-01 | Anmeldung ohne Passwort über einen Code oder Link per Mail (Code für die App auf dem Home-Bildschirm, Link für den Browser). | Muss |
| ANM-02 | Beim ersten Anmelden gibt man einen Anzeigenamen ein, den die Mitspieler sehen; er ist später änderbar. Die Mail-Adresse sieht nur die Person selbst. | Muss |

## Brett anlegen (BRT)

| ID | Anforderung | Priorität |
|---|---|---|
| BRT-01 | Ein Ersteller legt ein Spiel mit Titel und einem Brett der Größe 3×3, 4×4, 5×5, 6×6 oder 7×7 an und trägt je Feld eine Aufgabe ein. | Muss |
| BRT-02 | Bei ungeraden Größen kann der Ersteller ein Freifeld in der Mitte zuschalten (von Anfang an erledigt); standardmäßig aus. | Muss |
| BRT-03 | Jeder Mitspieler bekommt die Aufgaben in eigener, zufälliger Anordnung; der Ersteller kann das abschalten, dann gilt seine Anordnung für alle. | Muss |
| BRT-04 | Der Nachweis wird je Feld eingestellt: keiner oder einer oder mehrere aus Foto, Video und Bestätigung durch einen Mitspieler; sind mehrere gewählt, genügt einer davon. Das Brett hat eine Voreinstellung, die für neue Felder gilt. | Muss |
| BRT-05 | Bis zum Start ist alles änderbar. Danach darf der Ersteller nur noch den Text einer Aufgabe korrigieren, keine Felder tauschen, hinzufügen oder die Größe ändern. Titel und Enddatum bleiben änderbar, solange das Spiel läuft. | Muss |
| BRT-06 | Der Ersteller kann ein optionales Enddatum festlegen. | Muss |
| BRT-07 | Ein Brett lässt sich als Vorlage für ein neues Spiel kopieren. | Soll |

## Einladen (EIN)

| ID | Anforderung | Priorität |
|---|---|---|
| EIN-01 | Jedes Spiel hat einen Einladungslink zum Teilen (z. B. per Messenger). Wer ihn öffnet, sich anmeldet und „Beitreten“ tippt, ist Mitspieler; in der App geht es auch mit einem Code. Beitreten geht bis zum Spielende. | Muss |
| EIN-02 | Der Ersteller kann Mitspieler entfernen und den Einladungslink erneuern; der alte Link geht dann nicht mehr. Entfernte kann er wieder zulassen. Mitspieler außer dem Ersteller können selbst austreten. | Muss |

## Spielen (SPL)

| ID | Anforderung | Priorität |
|---|---|---|
| SPL-01 | Der Ersteller startet das Spiel und spielt selbst mit. | Muss |
| SPL-02 | Jeder Mitspieler hat sein eigenes Brett und hakt Felder für sich ab, mit dem Nachweis, den das Feld verlangt. Einen Haken ohne Nachweis kann man zurücknehmen, solange das Spiel läuft. Mitspieler sehen die Bretter der anderen, nur lesend. | Muss |
| SPL-03 | Eine volle Reihe (waagerecht, senkrecht oder diagonal) ist ein Bingo. Wer zuerst ein Bingo hat, hat gewonnen; das sehen alle Mitspieler. Danach wird weitergespielt. | Muss |
| SPL-04 | Eine Rangliste zeigt alle Mitspieler: zuerst nach Anzahl Bingos, bei Gleichstand nach Anzahl erledigter Felder, dann danach, wer den Stand früher erreicht hat. | Muss |
| SPL-05 | Das Spiel endet am Enddatum oder wenn der Ersteller es beendet. Danach lässt sich nichts mehr abhaken, bestätigen oder hochladen, und die Rangliste ist endgültig. | Muss |
| SPL-06 | Bei 6×6 und 7×7 zeigen die Felder ein Stichwort; ein Tipp zeigt die ganze Aufgabe. | Muss |

## Nachweise (NAW)

| ID | Anforderung | Priorität |
|---|---|---|
| NAW-01 | Foto als Nachweis: Das Feld ist erledigt, sobald das Foto hochgeladen ist. | Muss |
| NAW-02 | Video als Nachweis, höchstens 30 Sekunden: Das Feld ist erledigt, sobald das Video hochgeladen ist. | Muss |
| NAW-03 | Fotos und Videos werden vor dem Hochladen auf dem Handy verkleinert. | Muss |
| NAW-04 | Bestätigung als Nachweis: Das Feld wartet auf Bestätigung, bis irgendein anderer Mitspieler bestätigt. Lehnt er ab, ist das Feld wieder offen und kann erneut angefragt werden. | Muss |
| NAW-05 | Ein Verlauf zeigt, wer welches Feld erledigt hat, mit Foto oder Video. Ihn sehen nur die Mitspieler dieses Spiels. | Muss |
| NAW-06 | Fotos und Videos werden 30 Tage nach Spielende gelöscht. Bis dahin kann jeder Mitspieler sie herunterladen. | Muss |

## Ohne Netz und Benachrichtigungen (OFF)

| ID | Anforderung | Priorität |
|---|---|---|
| OFF-01 | Ohne Netz lassen sich Fotos und Videos aufnehmen; sie werden auf dem Handy zwischengespeichert und automatisch hochgeladen, sobald wieder Netz da ist. | Muss |
| OFF-02 | Beim Öffnen zeigt die App offene Bestätigungsanfragen und neue Bingos. | Muss |
| OFF-03 | Benachrichtigungen aufs Handy bei einer Bestätigungsanfrage und bei einem Bingo (nur wenn die App auf dem Home-Bildschirm liegt). | Soll |

## Allgemein (NFA)

| ID | Anforderung | Priorität |
|---|---|---|
| NFA-01 | Web-App, die sich auf dem iPhone als Symbol auf den Home-Bildschirm legen lässt und dann ohne Adressleiste öffnet. Maßstab ist Safari auf dem iPhone; Android soll auch gehen. | Muss |
| NFA-02 | Der Betrieb ist kostenlos, bis auf die eigene Internet-Adresse (ca. 5–7 € im Jahr). Im Urlaubsmonat darf bei Bedarf eine bezahlte Stufe gebucht werden (rund 25 $). | Muss |
| NFA-03 | Daten und Beweise liegen auf Servern in der EU. | Muss |
| NFA-04 | Texte in der App auf Deutsch. | Muss |
| NFA-05 | Die App trägt das Erscheinungsbild des SC Piste & Prosecco und heißt „Pisten-Bingo“. Einzelheiten: `docs/gestaltung.md`. | Muss |

## Später (vorgemerkt)

| ID | Anforderung | Priorität |
|---|---|---|
| LTR-01 | Gemeinsames Brett: Die Gruppe spielt zusammen, ein Feld zählt, sobald es einer geschafft hat. | Später |
| LTR-02 | Teams spielen je ein gemeinsames Brett gegeneinander. | Später |
| LTR-03 | Der Ersteller wählt die Gewinnregel (z. B. erste Reihe, volles Brett). | Später |
| LTR-04 | Mitspieler können einen Foto- oder Video-Beweis anfechten; der Ersteller entscheidet. | Später |
| LTR-05 | Native iOS-App. | Später |

## Glossar

| Begriff | Bedeutung | Im Code |
|---|---|---|
| Spiel | Ein Bingo mit Brett, Mitspielern, Start und Ende. | `game` |
| Brett | Die Felder eines Spiels in fester Größe. | `board` |
| Eigenes Brett | Die Aufgaben eines Spiels in der Anordnung eines Mitspielers, mit seinen Haken; entsteht beim Start oder beim Beitritt danach. | `board_cells` |
| Feld | Eine Zelle des Bretts mit einer Aufgabe. | `cell` |
| Aufgabe | Der Text eines Felds, z. B. „Kopfstand mit Skiern“. | `task` |
| Stichwort | Kurzform einer Aufgabe, die bei 6×6 und 7×7 auf dem Feld steht (SPL-06). | `keyword` |
| Ersteller | Wer das Spiel angelegt hat; spielt mit. | `creator` |
| Mitspieler | Jede Person im Spiel, der Ersteller eingeschlossen. | `player` |
| Nachweis | Was ein Feld zum Abhaken verlangt: keiner, Foto, Video, Bestätigung. | `proof_type` |
| Starten | Der Ersteller beendet die Vorbereitung; danach hat jeder sein eigenes Brett. | `start_game` |
| Abhaken | Ein Feld auf dem eigenen Brett als erledigt markieren, mit Zeitpunkt (der Haken). | `check_cell`, `checked_at` |
| Haken zurücknehmen | „Doch nicht erledigt“: Das Feld ist wieder offen. | `uncheck_cell` |
| Beweis | Ein hochgeladenes Foto oder Video. | `evidence` |
| Bestätigung | Ein anderer Mitspieler bestätigt, dass ein Feld erledigt ist. | `confirmation` |
| Bingo | Eine volle Reihe, waagerecht, senkrecht oder diagonal. | `bingo` |
| Freifeld | Feld in der Mitte, das von Anfang an erledigt ist. | `free_cell` |
| Eigene Anordnung | Jeder Mitspieler bekommt die Aufgaben in eigener Reihenfolge (BRT-03). | `shuffle_per_player` |
| Voreinstellung (Nachweis) | Nachweise, die neue Felder bekommen (BRT-04). | `default_proof_types` |
| Enddatum | Tag, an dem das Spiel um 23:59 Uhr deutscher Zeit endet. | `ends_on` |
| Zustand | In Vorbereitung, Läuft, Beendet. | `status` (`preparation`, `running`, `ended`) |
| Verlauf | Liste der erledigten Felder aller Mitspieler, mit Beweisen. | `feed` |
| Einladungslink | Link, über den man einem Spiel beitritt. | `invite_link` |
| Einladungscode | 6 Zeichen, mit denen man in der App einem Spiel beitritt; gehört zum Einladungslink. | `invite_code` (Tabelle `game_invites`) |
| Einladungsseite | Seite, die Link oder Code zuerst zeigen; erst „Beitreten“ macht zum Mitspieler. | `InvitePage` |
| Beitreten | Mitspieler werden über Link oder Code. | `join` (`join_game`) |
| Entfernen | Der Ersteller nimmt jemanden aus dem Spiel; die Person steht danach unter „Entfernt“ und kann nicht von selbst wieder beitreten. | `remove` (`remove_player`, Tabelle `removed_players`) |
| Wieder zulassen | Der Ersteller hebt das Entfernen auf; danach kann die Person neu beitreten. | `readmit` (`readmit_player`) |
| Austreten | Ein Mitspieler außer dem Ersteller verlässt das Spiel selbst. | `leave` (`leave_game`) |
| Link erneuern | Neuer Einladungslink und -code; die alten gelten nicht mehr. | `renew_invite` |
| Rangliste | Reihenfolge der Mitspieler nach SPL-04. | `leaderboard` |
| Konto | Wer sich mit einer Mail-Adresse angemeldet hat; dazu gehört der Anzeigename. | `profile` |
| Anzeigename | Name, unter dem die Mitspieler jemanden sehen. | `display_name` |
