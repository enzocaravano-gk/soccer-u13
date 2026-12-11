# SOCCER U13

Gioco di calcio a 9 vista dall'alto, con la grafica del **Kenney Sports Pack** (CC0).

## Come avviarlo
Apri `index.html` in Chrome/Safari/Firefox, oppure da questa cartella:

    python3 -m http.server 8613

e vai su http://localhost:8613

## Cosa c'è
- **Squadra U13**: 13 giocatori (9 titolari + 4 in panchina). Nome, numero, ruolo, aspetto e 6 abilità
  (Velocità, Tiro, Passaggio, Dribbling, Difesa, Parata). Ogni giocatore ha 60 punti da distribuire.
- **Formazione**: moduli 3-3-2, 3-2-3, 2-4-2, 4-3-1; cambi liberi a ogni intervallo (l'energia conta).
- **Partita**: 4 tempi da 2 minuti (modificabile), cambio campo dopo il 2° tempo, rimesse, corner, rinvii, rigori.
- **Torneo**: 8 squadre, 2 gironi da 4, semifinali incrociate (1ª A–2ª B, 1ª B–2ª A) e finale.
  Pareggio in semifinale/finale = calci di rigore. Dopo ogni partita guadagni punti allenamento.
- Salvataggio automatico nel browser.

## Comandi
| Tasto | Azione |
|---|---|
| Frecce / WASD | Muovi |
| Shift | Scatto |
| X / J | Passaggio (senza palla: cambia giocatore) |
| C / L | Lancio lungo / cross |
| Spazio / K | Tiro, tieni premuto per caricare (senza palla: scivolata) |
| Esc / P | Pausa |
| M | Audio on/off |
